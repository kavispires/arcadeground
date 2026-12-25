import { describe, expect, it } from 'vitest';
import { buildChart, endlessPlan, extendChart } from './chartBuilder';
import { canCollect } from './colours';
import { COUNT_IN_BEATS, ENDLESS_MAX_BPM, ENDLESS_MIN_BPM, VERSE_BEATS } from './constants';
import { createJudgeState, judgeInput, judgeTimeouts, nextWholeBeat } from './judge';
import {
  advanceMatch,
  bossComposure,
  cheatWin,
  createMatch,
  currentPerks,
  drainEvents,
  inputMatch,
} from './match';
import { applyPerk, NO_PERKS, resolvePerks, softenBpm, streakMultiplier } from './perks';
import { mulberry32 } from './prng';
import {
  canStartMatch,
  chooseStarter,
  emptyRoster,
  makeCaptain,
  recordStage,
  recruit,
  tableSeats,
  toggleActive,
} from './roster';
import { ballStates } from './simulation';
import { STAGES, stageDef } from './stages';
import { TempoMap } from './tempoMap';
import type { BeatEvent, InputDir, SeatOccupant } from './types';

const SOLO: SeatOccupant[] = ['kavis', 'rookie', 'rookie', 'rookie'];
const chartFor = (stageId: number, seats: SeatOccupant[] = SOLO) =>
  buildChart({ stage: stageDef(stageId), seats, seed: 7 });
const rng = () => mulberry32('test');

describe('TempoMap', () => {
  const map = new TempoMap([
    { startBeat: 0, endBeat: 8, startBpm: 120, endBpm: 120 },
    { startBeat: 8, endBeat: 16, startBpm: 120, endBpm: 80 },
    { startBeat: 16, endBeat: 20, startBpm: 150, endBpm: 150 },
  ]);

  it('integrates steps and ramps exactly', () => {
    expect(map.beatToSec(8)).toBeCloseTo(4, 9);
    expect(map.beatToSec(16) - map.beatToSec(8)).toBeCloseTo(((60 * 8) / (80 - 120)) * Math.log(80 / 120), 9);
    expect(map.bpmAt(12)).toBeCloseTo(100, 9);
  });

  it('round-trips beats and seconds within 1e-6', () => {
    for (let beat = -2; beat <= 24; beat += 0.37) {
      expect(map.secToBeat(map.beatToSec(beat))).toBeCloseTo(beat, 6);
      expect(Math.abs(map.secToBeat(map.beatToSec(beat)) - beat)).toBeLessThan(1e-6);
    }
  });
});

describe('chart building', () => {
  it('lays out 36 actions per verse after the count-in and pickup, with zigue-zigue-zá', () => {
    const chart = chartFor(1);
    expect(chart.verses).toHaveLength(2);
    expect(chart.events).toHaveLength(72);
    const verse = chart.events.filter((e) => e.verse === 0);
    expect(verse[0].beat).toBe(COUNT_IN_BEATS);
    const zig = verse.filter((e) => e.beat >= COUNT_IN_BEATS + 30 && e.beat <= COUNT_IN_BEATS + 32);
    expect(zig.map((e) => [e.action, e.expectedInput, e.isEmphasis])).toEqual([
      ['feint_fwd', 'right', false],
      ['feint_back', 'left', false],
      ['pass', 'right', true],
    ]);
    expect(verse.filter((e) => e.action === 'hold').every((e) => e.expectedInput === null)).toBe(true);
    expect(chart.cues.filter((c) => c.type === 'count')).toHaveLength(4);
  });

  it('ramps into the next verse and lands the new tempo by its turnaround', () => {
    const chart = chartFor(1);
    const second = chart.verses[1].startBeat;
    expect(chart.tempo.bpmAt(second - 1)).toBe(112);
    expect(chart.tempo.bpmAt(second - 8)).toBeGreaterThan(92);
    expect(chart.tempo.bpmAt(second - 8)).toBeLessThan(112);
    expect(chart.cues.some((c) => c.type === 'tempo_warning' && c.toBpm === 112)).toBe(true);
  });

  it('flips the table after every zá! on the Semifinal, with a warning before each flip', () => {
    const chart = chartFor(8);
    const verse = chart.events.filter((e) => e.verse === 0 && e.action === 'pass');
    expect(verse.find((e) => e.beat === COUNT_IN_BEATS + 34)?.expectedInput).toBe('left');
    expect(chart.cues.filter((c) => c.type === 'reverse_warning')).toHaveLength(3);
  });

  it('softens tempo extremes toward the opening BPM with Bia (more as Captain)', () => {
    expect(softenBpm(150, 100, 0.1)).toBe(135);
    expect(softenBpm(80, 100, 0.15)).toBe(92);
    expect(softenBpm(105, 100, 0.15)).toBe(100);
    const plain = chartFor(9);
    const bia = chartFor(9, ['bia', 'rookie', 'rookie', 'rookie']);
    expect(plain.verses[1].bpm).toBe(92);
    expect(bia.verses[1].bpm).toBeGreaterThan(92);
    expect(bia.verses[1].bpm).toBeLessThan(148);
  });

  it('rolls a visible d20 for each Tavern round (the opener and the chorus)', () => {
    const chart = chartFor(6);
    expect(chart.verses.every((v) => v.d20Roll !== undefined)).toBe(true);
    expect(chart.cues.filter((c) => c.type === 'd20_roll')).toHaveLength(2);
  });
});

describe('judge', () => {
  const at = (chart: ReturnType<typeof chartFor>, pick: (e: BeatEvent) => boolean) => {
    const event = chart.events.find(pick);
    if (!event) throw new Error('missing event');
    return event;
  };

  it('grades Perfect and Good windows and misses the wrong direction', () => {
    const chart = chartFor(1);
    const state = createJudgeState();
    const r = rng();
    const [a, b, c] = chart.events;
    expect(judgeInput(chart, state, 'right', a.timeSec + 0.04, r)[0]).toMatchObject({ judgment: 'perfect' });
    expect(judgeInput(chart, state, 'right', b.timeSec - 0.08, r)[0]).toMatchObject({ judgment: 'good' });
    expect(judgeInput(chart, state, 'left', c.timeSec, r)[0]).toMatchObject({ judgment: 'miss' });
    expect(state.streak).toBe(0);
  });

  it('ignores stray taps and times out unanswered beats as misses with a fumble', () => {
    const chart = chartFor(1);
    const state = createJudgeState();
    const first = chart.events[0];
    expect(judgeInput(chart, state, 'right', first.timeSec - 0.3, rng())).toEqual([]);
    const out = judgeTimeouts(chart, state, first.timeSec + 0.11, rng());
    expect(out[0]).toMatchObject({ type: 'judged', judgment: 'miss' });
    expect(out[1]).toMatchObject({ type: 'fumble', recoverBeat: first.beat + 1 });
  });

  it('auto-passes an untouched Deixa ficar and misses an accidental tap on it', () => {
    const chart = chartFor(1);
    const hold = at(chart, (e) => e.action === 'hold');
    const quiet = createJudgeState();
    quiet.cursor = hold.id;
    expect(judgeTimeouts(chart, quiet, hold.timeSec + 0.05, rng())).toEqual([]);
    expect(judgeTimeouts(chart, quiet, hold.timeSec + 0.11, rng())[0]).toMatchObject({ judgment: 'perfect' });

    const tapped = chartFor(1);
    const state = createJudgeState();
    state.cursor = hold.id;
    state.streak = 9;
    expect(judgeInput(tapped, state, 'up', hold.timeSec, rng())[0]).toMatchObject({ judgment: 'miss' });
    expect(state.streak).toBe(0);
  });

  it("spends Didigo's blocks on accidental Deixa ficar taps and halves the combo on a miss", () => {
    const chart = chartFor(1, ['didigo', 'rookie', 'rookie', 'rookie']);
    const hold = chart.events.find((e) => e.action === 'hold') as BeatEvent;
    const state = createJudgeState();
    state.cursor = hold.id;
    state.streak = 10;
    const r = rng();
    expect(judgeInput(chart, state, 'down', hold.timeSec, r)).toEqual([
      { type: 'hold_blocked', beat: hold.beat, remaining: 1 },
    ]);
    expect(judgeInput(chart, state, 'down', hold.timeSec, r)[0]).toMatchObject({ type: 'hold_blocked' });
    expect(state.streak).toBe(10);
    expect(judgeInput(chart, state, 'down', hold.timeSec, r)[0]).toMatchObject({ judgment: 'miss' });
    expect(state.streak).toBe(5);
  });

  it("widens Perfect with Flaviane and rescues the first miss with Maris's Frost Cushion", () => {
    const chart = chartFor(1, ['flaviane', 'maris', 'rookie', 'rookie']);
    const state = createJudgeState();
    const [a, b, c] = chart.events;
    const r = rng();
    expect(judgeInput(chart, state, 'right', a.timeSec + 0.065, r)[0]).toMatchObject({ judgment: 'perfect' });
    expect(judgeInput(chart, state, 'left', b.timeSec, r)[0]).toMatchObject({
      judgment: 'good',
      saved: 'frost',
    });
    expect(judgeInput(chart, state, 'left', c.timeSec, r)[0]).toMatchObject({ judgment: 'miss' });
  });
});

describe('perks', () => {
  it('boosts the Captain and gives Rookies nothing', () => {
    const team = resolvePerks(['marcelo', 'flaviane', 'astephanie', 'rookie']);
    expect(team.d20SaveThreshold).toBe(12);
    expect(team.perfectWindowBonusMs).toBe(15);
    expect(team.reverseWarningBeats).toBe(4);
    expect(resolvePerks(['astephanie', 'rookie', 'rookie', 'rookie'])).toMatchObject({
      reverseWarningBeats: 5,
      reverseEdgeTint: true,
    });
    expect(resolvePerks(['rookie', 'rookie', 'rookie', 'rookie'])).toEqual(NO_PERKS);
  });

  it('caps the Overdrive streak and stacks Mariana slams', () => {
    const kavis = applyPerk(NO_PERKS, 'kavis', false);
    expect(streakMultiplier(kavis, 25)).toBeCloseTo(1.3);
    expect(streakMultiplier(kavis, 200)).toBeCloseTo(1.6);
    expect(streakMultiplier(applyPerk(NO_PERKS, 'kavis', true), 200)).toBeCloseTo(1.9);
    expect(resolvePerks(['mariana', 'rookie', 'rookie', 'rookie']).emphasisMultiplier).toBe(2.5);
  });

  it('lets the Wildcard copy a teammate, boosted when Kafladidristemarmaris captains', () => {
    const seats: SeatOccupant[] = ['kafladidristemarmaris', 'maris', 'rookie', 'rookie'];
    expect(resolvePerks(seats, 'maris').missSaves).toBe(2);
    expect(resolvePerks(['bia', 'kafladidristemarmaris', 'maris', 'rookie'], 'maris').missSaves).toBe(1);
    const chart = buildChart({ stage: stageDef(1), seats, seed: 3 });
    expect(chart.verses.every((v) => v.wildcardCopy === 'maris')).toBe(true);
  });
});

describe('roster rules', () => {
  it('starts alone as Captain and auto-seats recruits until the roster passes 4', () => {
    let roster = chooseStarter(emptyRoster(), 'kavis');
    expect(tableSeats(roster)).toEqual(['kavis', 'rookie', 'rookie', 'rookie']);
    for (const id of ['bia', 'drica', 'flaviane'] as const) roster = recruit(roster, id);
    expect(roster.activeSquadIds).toEqual(['kavis', 'bia', 'drica', 'flaviane']);
    roster = recruit(roster, 'didigo');
    expect(roster.activeSquadIds).not.toContain('didigo');
    expect(canStartMatch(roster)).toBe(true);
    roster = toggleActive(roster, 'bia');
    expect(canStartMatch(roster)).toBe(false);
    roster = toggleActive(roster, 'didigo');
    expect(canStartMatch(roster)).toBe(true);
  });

  it('reassigns the Captain when removed and swaps a new Captain into a full table', () => {
    let roster = chooseStarter(emptyRoster(), 'kavis');
    for (const id of ['bia', 'drica', 'flaviane', 'didigo'] as const) roster = recruit(roster, id);
    roster = toggleActive(roster, 'kavis');
    expect(roster.captainId).toBe('bia');
    roster = makeCaptain(roster, 'didigo');
    expect(tableSeats(roster)).toEqual(['didigo', 'bia', 'drica', 'flaviane']);
    roster = makeCaptain(roster, 'kavis');
    expect(tableSeats(roster)).toEqual(['kavis', 'bia', 'drica', 'flaviane']);
  });

  it("recruits the host on a clear, stamps the starter's Home Exhibition once, and unlocks the boss", () => {
    let roster = chooseStarter(emptyRoster(), 'bia');
    expect(recordStage(roster, 1, 'try_again').recruited).toBeNull();
    const home = recordStage(roster, 1, 'ok');
    expect(home).toMatchObject({ recruited: null, homeExhibition: true });
    expect(home.roster.unlockedIds).toEqual(['bia']);
    expect(recordStage(home.roster, 1, 'superb').homeExhibition).toBe(false);
    roster = recordStage(home.roster, 2, 'superb').roster;
    expect(roster.unlockedIds).toEqual(['bia', 'drica']);
    const final = recordStage(roster, 10, 'perfect');
    expect(final).toMatchObject({ recruited: 'kafladidristemarmaris', leagueWon: true });
  });
});

describe('stages', () => {
  it('runs a 10-stage season of two rounds each, ending in a boss match', () => {
    expect(STAGES).toHaveLength(10);
    expect(STAGES.slice(0, 9).map((s) => s.host)).toEqual([
      'bia',
      'drica',
      'flaviane',
      'didigo',
      'kavis',
      'marcelo',
      'maris',
      'astephanie',
      'mariana',
    ]);
    const final = stageDef(10);
    expect(STAGES.every((s) => s.verses.length === 2)).toBe(true);
    expect(final.boss).toBe(true);
    expect(final.verses.some((v) => v.bossFoul)).toBe(true);
  });

  it('keeps Endless tempos in range with a twist every other verse', () => {
    for (let i = 1; i < 20; i++) {
      const plan = endlessPlan(42, i);
      expect(plan.bpm).toBeGreaterThanOrEqual(ENDLESS_MIN_BPM);
      expect(plan.bpm).toBeLessThanOrEqual(ENDLESS_MAX_BPM);
      expect(plan.modifier !== 'normal').toBe(i % 2 === 1);
    }
    const chart = buildChart({ stage: null, seats: SOLO, seed: 42 });
    extendChart(chart, 5);
    expect(chart.verses).toHaveLength(5);
    expect(chart.events[chart.events.length - 1].beat).toBe(COUNT_IN_BEATS + 4 * VERSE_BEATS + 40);
  });
});

describe('match', () => {
  /** Plays every beat it's told to, stepping the clock finely and collecting each colour ball (X). */
  const play = (match: ReturnType<typeof createMatch>, accuracy: (e: BeatEvent) => boolean) => {
    const step = (sec: number) => {
      advanceMatch(match, sec);
      if (match.colours && canCollect(match.colours, match.chart, match.beat, currentPerks(match)))
        inputMatch(match, 'A', sec);
    };
    let last = match.songSec;
    for (const event of match.chart.events) {
      for (let t = last; t < event.timeSec - 0.01; t += 0.05) step(t);
      step(event.timeSec - 0.01);
      if (event.expectedInput && accuracy(event)) inputMatch(match, event.expectedInput as InputDir);
      last = event.timeSec;
    }
    const end = match.chart.tempo.beatToSec(match.chart.endBeat) + 1;
    for (let t = last; t < end; t += 0.05) step(t);
    advanceMatch(match, end);
  };

  it('grades a flawless run Perfect with a gold ribbon', () => {
    const match = createMatch({ stage: stageDef(1), seats: SOLO, seed: 1 });
    play(match, () => true);
    expect(match.result).toMatchObject({ grade: 'perfect', goldRibbon: true, cleared: true });
    expect(drainEvents(match).at(-1)).toMatchObject({ type: 'match_end' });
  });

  it('wins the current League stage with the cheat but refuses in Endless', () => {
    const match = createMatch({ stage: stageDef(10), seats: SOLO, seed: 1 });
    advanceMatch(match, match.chart.events[5].timeSec);
    expect(cheatWin(match)).toBe(true);
    expect(match.result).toMatchObject({ cleared: true, cheated: true, stageId: 10 });
    expect(match.result?.colours).toEqual(match.result?.targetColours);
    expect(match.result?.colours).toHaveLength(3);
    expect(bossComposure(match)).toBe(0);
    expect(cheatWin(createMatch({ stage: null, seats: SOLO, seed: 1 }))).toBe(false);
  });

  it('ends the Endless Circle on the third miss and banks the best survived BPM', () => {
    const match = createMatch({ stage: null, seats: SOLO, seed: 9 });
    let i = 0;
    while (!match.finished && i < 500) {
      const event = match.chart.events[i];
      advanceMatch(match, event.timeSec - 0.01);
      if (event.expectedInput && event.verse < 2) inputMatch(match, event.expectedInput);
      i += 1;
    }
    expect(match.finished).toBe(true);
    expect(match.judge.misses).toBe(3);
    expect(match.bestBpm).toBe(Math.max(match.chart.verses[0].bpm, match.chart.verses[1].bpm));
  });
});

describe('fumble recovery', () => {
  it('scatters the bonked balls and snaps every ball back to its logical seat on the next beat', () => {
    expect(nextWholeBeat(15.5)).toBe(16);
    expect(nextWholeBeat(8)).toBe(9);
    const match = createMatch({ stage: stageDef(1), seats: SOLO, seed: 1 });
    const first = match.chart.events[0];
    advanceMatch(match, first.timeSec + 0.2);
    expect(match.fumble).toMatchObject({ beat: first.beat, recoverBeat: first.beat + 1 });
    const during = ballStates(match.chart, first.beat + 0.5, match.seats, match.fumble);
    expect(during.filter((b) => b.fumbled)).toHaveLength(2);
    const after = ballStates(match.chart, first.beat + 1, match.seats, match.fumble);
    expect(after.map((b) => b.seat)).toEqual([2, 3, 0, 1]);
    expect(after.every((b) => !b.fumbled)).toBe(true);
  });
});
