import { describe, expect, it } from 'vitest';
import { buildChart, type Chart } from './chartBuilder';
import { COUNT_IN_BEATS } from './constants';
import { createJudgeState, judgeInput, judgeRelease, judgeTimeouts } from './judge';
import { VERSE_ACTIONS } from './melody';
import { D20_CHORUS_PICKS, D20_OPENER_PICKS, d20Pick, isMoveId, verseActions } from './moves';
import { mulberry32 } from './prng';
import { ballStates } from './simulation';
import { type StageDef, stageDef } from './stages';
import type { BeatAction, BeatEvent, SeatOccupant } from './types';

const SOLO: SeatOccupant[] = ['kavis', 'rookie', 'rookie', 'rookie'];
const chartFor = (stage: StageDef, seats: SeatOccupant[] = SOLO, seed: number | string = 7) =>
  buildChart({ stage, seats, seed });
const rng = () => mulberry32('moves');
const find = (chart: Chart, action: BeatAction, nth = 0): BeatEvent => {
  const event = chart.events.filter((e) => e.action === action)[nth];
  if (!event) throw new Error(`missing ${action}`);
  return event;
};
const pairOf = (chart: Chart, opener: BeatEvent) => {
  const closer = chart.events.find((e) => e.pairId === opener.id);
  if (!closer) throw new Error('missing pair');
  return closer;
};
const steps = (actions: ReturnType<typeof verseActions>, from: number, to: number) =>
  actions.filter((a) => a.beat >= from && a.beat <= to).map((a) => [a.beat, a.action]);

describe('Sip (Cup)', () => {
  const chart = () => chartFor(stageDef(3));

  it('holds X from "Jó" to "jo": judged on the press and on letting go of X', () => {
    const c = chart();
    const sip = find(c, 'sip');
    const release = pairOf(c, sip);
    expect([sip.beat - COUNT_IN_BEATS, release.beat - COUNT_IN_BEATS]).toEqual([2, 3.5]);
    expect(release.action).toBe('sip_release');
    expect([sip.expectedInput, release.expectedInput]).toEqual(['X', 'X']);
    const state = createJudgeState();
    const r = rng();
    expect(judgeInput(c, state, 'X', sip.timeSec, r)[0]).toMatchObject({ judgment: 'perfect' });
    // Pressing again, or letting go of a direction, does not count as the let-go.
    expect(judgeInput(c, state, 'X', release.timeSec, r)).toEqual([]);
    expect(judgeRelease(c, state, 'up', release.timeSec, r)).toEqual([]);
    expect(judgeRelease(c, state, 'X', release.timeSec + 0.06, r)[0]).toMatchObject({
      eventId: release.id,
      judgment: 'good',
    });
  });

  it('misses an early release and a release that never comes', () => {
    const early = chart();
    const state = createJudgeState();
    const r = rng();
    const sip = find(early, 'sip');
    judgeInput(early, state, 'X', sip.timeSec, r);
    const release = pairOf(early, sip);
    expect(judgeRelease(early, state, 'X', release.timeSec - 0.3, r)[0]).toMatchObject({
      eventId: release.id,
      judgment: 'miss',
    });

    const late = chart();
    const lateState = createJudgeState();
    const lateSip = find(late, 'sip');
    judgeInput(late, lateState, 'X', lateSip.timeSec, r);
    const lateRelease = pairOf(late, lateSip);
    expect(judgeRelease(late, lateState, 'X', lateRelease.timeSec + 0.3, r)[0]).toMatchObject({
      eventId: lateRelease.id,
      judgment: 'miss',
    });

    const held = chart();
    const heldState = createJudgeState();
    const heldSip = find(held, 'sip');
    judgeInput(held, heldState, 'X', heldSip.timeSec, r);
    const heldRelease = pairOf(held, heldSip);
    judgeTimeouts(held, heldState, heldRelease.timeSec + 0.3, r);
    expect(heldRelease.judged).toBe('miss');
  });

  it('judges a wrong input on the Sip press like a wrong direction: a miss', () => {
    const c = chart();
    const sip = find(c, 'sip');
    expect(judgeInput(c, createJudgeState(), 'up', sip.timeSec, rng())[0]).toMatchObject({
      eventId: sip.id,
      judgment: 'miss',
    });
  });

  it('announces the move once, a few beats before it first appears', () => {
    const c = chart();
    const cues = c.cues.filter((cue) => cue.type === 'new_move');
    expect(cues).toEqual([{ type: 'new_move', beat: find(c, 'sip').beat - 3, move: 'sip' }]);
  });
});

describe('Freeze (Winter Classic)', () => {
  it('freezes the ball mid-arc on a pass and lands it on the next quick syllable', () => {
    const c = chartFor(stageDef(7));
    const freeze = find(c, 'freeze');
    const thaw = pairOf(c, freeze);
    expect([freeze.beat - COUNT_IN_BEATS, thaw.beat - COUNT_IN_BEATS]).toEqual([4, 5.5]);
    // Freeze rides the pass direction: X is only for collecting colours.
    expect([freeze.expectedInput, thaw.expectedInput]).toEqual(['right', 'right']);
    const state = createJudgeState();
    const r = rng();
    expect(judgeInput(c, state, 'right', freeze.timeSec, r)[0]).toMatchObject({ judgment: 'perfect' });
    expect(judgeInput(c, state, 'right', thaw.timeSec, r)[0]).toMatchObject({ judgment: 'perfect' });

    const before = ballStates(c, freeze.beat - 0.6, SOLO, null);
    const frozen = ballStates(c, freeze.beat + 0.5, SOLO, null);
    const after = ballStates(c, thaw.beat + 0.05, SOLO, null);
    expect(frozen.every((b) => b.frozen && b.z > 0)).toBe(true);
    expect(after.every((b) => !b.frozen)).toBe(true);
    expect(after.map((b) => b.seat)).toEqual(before.map((b) => (b.seat + 1) % 4));
  });
});

describe('Across (Invitational)', () => {
  it('is cued Y and sends every ball two seats over', () => {
    const c = chartFor(stageDef(5));
    const across = find(c, 'across');
    expect(across.expectedInput).toBe('Y');
    const before = ballStates(c, across.beat - 0.6, SOLO, null);
    const mid = ballStates(c, across.beat - 0.25, SOLO, null);
    const after = ballStates(c, across.beat + 0.05, SOLO, null);
    expect(after.map((b) => b.seat)).toEqual(before.map((b) => (b.seat + 2) % 4));
    expect(mid.every((b) => b.z > 0)).toBe(true);
  });
});

describe('Slam (Playoff)', () => {
  it('drops twice on "bo" and "ta!", the second carrying the emphasis multiplier', () => {
    const c = chartFor(stageDef(9), ['mariana', 'rookie', 'rookie', 'rookie']);
    const first = find(c, 'slam', 0);
    const second = find(c, 'slam', 1);
    expect([first.beat - COUNT_IN_BEATS, second.beat - COUNT_IN_BEATS]).toEqual([18, 19]);
    expect([first.isEmphasis, second.isEmphasis]).toEqual([false, true]);
    expect(c.events.some((e) => e.verse === 0 && e.action === 'drop')).toBe(false);
    const multiplier = c.verses[0].perks.emphasisMultiplier;
    expect(multiplier).toBeGreaterThan(1);
    const state = createJudgeState();
    const r = rng();
    expect([first.expectedInput, second.expectedInput]).toEqual(['B', 'B']);
    expect(judgeInput(c, state, 'B', first.timeSec, r)[0]).toMatchObject({ points: 100 });
    expect(judgeInput(c, state, 'B', second.timeSec, r)[0]).toMatchObject({
      points: Math.round(100 * multiplier),
    });
  });
});

describe('face buttons and Reverse', () => {
  it('flips the pass / feint / Freeze directions, Across keeps its button', () => {
    const c = chartFor(stageDef(10));
    const reversed = c.events.filter((e) => e.verse === 1);
    expect(c.verses[1].direction).toBe(-1);
    expect(reversed.find((e) => e.action === 'pass')?.expectedInput).toBe('left');
    const buttons = (action: BeatAction) => [
      ...new Set(reversed.filter((e) => e.action === action).map((e) => e.expectedInput)),
    ];
    expect(buttons('freeze')).toEqual(['left']);
    expect(buttons('thaw')).toEqual(['left']);
    expect(buttons('across')).toEqual(['Y']);
  });
});

describe('verse variants', () => {
  it('tira-bota twice: Up, Down, Up, Down on "Ti-ra, bo-ta!"', () => {
    expect(steps(verseActions([], 'intro', ['tira_bota_twice']), 16, 19)).toEqual([
      [16, 'lift'],
      [17, 'drop'],
      [18, 'lift'],
      [19, 'drop'],
    ]);
  });

  it('double zigue: feints on every eighth before each zá!', () => {
    const actions = verseActions([], 'intro', ['double_zigue']);
    for (const s of [26, 34]) {
      expect(steps(actions, s + 4, s + 6)).toEqual([
        [s + 4, 'feint_fwd'],
        [s + 4.5, 'feint_back'],
        [s + 5, 'feint_fwd'],
        [s + 5.5, 'feint_back'],
        [s + 6, 'pass'],
      ]);
    }
  });

  it('double time: a pass on every eighth of "jo-ga-vam ca-xan"', () => {
    const actions = verseActions([], 'intro', ['double_time']);
    expect(actions).toHaveLength(VERSE_ACTIONS.length + 6);
    expect(steps(actions, 3, 6).map(([beat]) => beat)).toEqual([3, 3.5, 4, 4.5, 5, 5.5, 6]);
  });

  it('trap: marks two of the Deixa ficar rests, which still must not be pressed', () => {
    const actions = verseActions([], 'intro', ['trap']);
    const traps = actions.filter((a) => a.trap);
    expect(traps.map((a) => [a.beat, a.action])).toEqual([
      [21, 'hold'],
      [23, 'hold'],
    ]);
  });

  it('boca fechada keeps the chart and turns on the hummed modifier', () => {
    expect(verseActions([], 'intro', ['boca_fechada'])).toEqual(VERSE_ACTIONS);
    expect(chartFor(stageDef(3)).verses[1].modifier).toBe('boca_fechada');
  });
});

describe('Tavern d20 picks', () => {
  it('is seeded: the same seed picks the same rolls, moves and variants', () => {
    const a = chartFor(stageDef(6), SOLO, 'tavern');
    const b = chartFor(stageDef(6), SOLO, 'tavern');
    const summary = (c: Chart) => c.verses.map((v) => [v.d20Roll, v.d20Pick, v.moves, v.variants, v.bpm]);
    expect(summary(a)).toEqual(summary(b));
    expect(a.events.map((e) => [e.beat, e.action])).toEqual(b.events.map((e) => [e.beat, e.action]));
  });

  it('lays the picked move or variant into the verse', () => {
    for (let seed = 0; seed < 12; seed++) {
      const c = chartFor(stageDef(6), SOLO, seed);
      const [opener, chorus] = c.verses;
      expect(D20_OPENER_PICKS).toContain(opener.d20Pick);
      expect(opener.moves).toEqual([opener.d20Pick]);
      const pick = chorus.d20Pick;
      if (!pick) throw new Error('missing pick');
      expect(pick).toBe(d20Pick(chorus.d20Roll ?? 0, D20_CHORUS_PICKS));
      expect(isMoveId(pick) ? chorus.moves : chorus.variants).toEqual([pick]);
    }
  });

  it('never picks Boca Fechada on a Reverse roll', () => {
    for (let roll = 15; roll <= 20; roll++) expect(d20Pick(roll, D20_CHORUS_PICKS)).not.toBe('boca_fechada');
  });
});

describe('Glitch (Masters)', () => {
  it('only scrambles the cue art: beats, inputs and timing match the unglitched chart', () => {
    const stage = stageDef(4);
    const plain: StageDef = { ...stage, verses: stage.verses.map((v) => ({ ...v, moves: [] })) };
    const glitched = chartFor(stage);
    const clean = chartFor(plain);
    const judging = (c: Chart) =>
      c.events.map((e) => [e.beat, e.timeSec, e.action, e.expectedInput, e.isEmphasis]);
    expect(judging(glitched)).toEqual(judging(clean));
    expect(glitched.events.some((e) => e.glitch)).toBe(true);
    expect(clean.events.some((e) => e.glitch)).toBe(false);
  });
});
