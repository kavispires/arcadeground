import { describe, expect, it } from 'vitest';
import { buildChart } from './chartBuilder';
import {
  canCollect,
  chargeMeter,
  colourBallSeat,
  createColourState,
  pressCollect,
  stageColours,
  updateColours,
} from './colours';
import { COLLECT_FUMBLE_LOCK_BEATS } from './constants';
import {
  advanceMatch,
  collectShowing,
  createMatch,
  currentPerks,
  displayPose,
  drainEvents,
  inputMatch,
  type Match,
} from './match';
import { applyPerk, NO_PERKS } from './perks';
import { stageDef } from './stages';
import type { ActivePerks, GameEvent, SeatOccupant } from './types';

const SOLO: SeatOccupant[] = ['kavis', 'rookie', 'rookie', 'rookie'];
const chartFor = (stageId: number) => buildChart({ stage: stageDef(stageId), seats: SOLO, seed: 7 });
const STEP = 0.05;

/** Fills the meter and steps until the colour ball appears at North; returns its spawn beat. */
function spawn(
  state: ReturnType<typeof createColourState>,
  chart: ReturnType<typeof chartFor>,
  from: number,
) {
  chargeMeter(state, state.threshold, from);
  for (let beat = from; beat < chart.endBeat; beat += STEP) {
    if (updateColours(state, chart, beat, NO_PERKS).some((e) => e.type === 'colour_spawn')) return beat;
  }
  throw new Error('no spawn');
}

/** Steps the colour ball forward until `seat` (after it has left North), returning that beat. */
function stepUntilSeat(
  state: ReturnType<typeof createColourState>,
  chart: ReturnType<typeof chartFor>,
  from: number,
  seat: number,
  perks: ActivePerks = NO_PERKS,
) {
  for (let beat = from; beat < chart.endBeat; beat += STEP) {
    updateColours(state, chart, beat, perks);
    if (state.ball && colourBallSeat(chart, state.ball, beat) === seat) return beat;
  }
  throw new Error(`never reached seat ${seat}`);
}

/** A bot playing every beat; collects colour balls while `collect()` says so. */
function play(match: Match, collect: () => boolean): GameEvent[] {
  const events: GameEvent[] = [];
  const step = (sec: number) => {
    advanceMatch(match, sec);
    if (collect() && match.colours && canCollect(match.colours, match.chart, match.beat, currentPerks(match)))
      inputMatch(match, 'A', sec);
    events.push(...drainEvents(match));
  };
  let last = match.songSec;
  for (const event of match.chart.events) {
    for (let t = last; t < event.timeSec - 0.01; t += 0.05) step(t);
    step(event.timeSec - 0.01);
    if (event.expectedInput) inputMatch(match, event.expectedInput, event.timeSec);
    last = event.timeSec;
  }
  const end = match.chart.tempo.beatToSec(match.chart.endBeat) + 1;
  for (let t = last; t <= end; t += 0.05) step(t);
  step(end);
  return events;
}

describe('colour balls', () => {
  it('picks 3 distinct target colours per stage, the same every time', () => {
    const colours = stageColours(4);
    expect(new Set(colours).size).toBe(3);
    expect(stageColours(4)).toEqual(colours);
    expect(createMatch({ stage: stageDef(4), seats: SOLO, seed: 99 }).colours?.targets).toEqual(colours);
    expect(createMatch({ stage: null, seats: SOLO, seed: 1 }).colours).toBeNull();
  });

  it('chimes when the meter fills and turns the ball in North’s hands into a needed colour', () => {
    const chart = chartFor(1);
    const state = createColourState(chart, 1);
    expect(chargeMeter(state, state.threshold - 1, 5)).toEqual([]);
    expect(chargeMeter(state, 1, 5)).toEqual([{ type: 'colour_meter_full', beat: 5 }]);
    expect(state.pending).toBe(true);
    // Full: no more charging until the ball is gone.
    expect(chargeMeter(state, 500, 5)).toEqual([]);
    const beat = spawn(state, chart, 5);
    expect(state.ball && colourBallSeat(chart, state.ball, beat)).toBe(2);
    expect(state.targets).toContain(state.ball?.colour);
  });

  it('travels with the passes and is collectable only in your hands', () => {
    const chart = chartFor(1);
    const state = createColourState(chart, 1);
    const spawned = spawn(state, chart, 5);
    // Passing right: North → West → South (you) → East → North.
    const west = stepUntilSeat(state, chart, spawned, 3);
    expect(canCollect(state, chart, west, NO_PERKS)).toBe(false);
    expect(pressCollect(state, chart, west, NO_PERKS, { used: 0 })[0]).toMatchObject({
      type: 'collect_fumble',
    });
    state.lockUntil = Number.NEGATIVE_INFINITY;
    const south = stepUntilSeat(state, chart, west, 0);
    expect(canCollect(state, chart, south, NO_PERKS)).toBe(true);
    const events = pressCollect(state, chart, south, NO_PERKS, { used: 0 });
    expect(events).toEqual([
      expect.objectContaining({ type: 'colour_collected', collected: 1, complete: false }),
    ]);
    expect(state.ball).toBeNull();
  });

  it('fades back at North and makes the next one 15% cheaper, down to half', () => {
    const chart = chartFor(1);
    const state = createColourState(chart, 1);
    const base = state.baseThreshold;
    const spawned = spawn(state, chart, 5);
    let lostAt = -1;
    for (let beat = spawned; beat < chart.endBeat && lostAt < 0; beat += STEP) {
      if (updateColours(state, chart, beat, NO_PERKS).some((e) => e.type === 'colour_lost')) lostAt = beat;
    }
    expect(lostAt).toBeGreaterThan(spawned);
    expect(state.ball).toBeNull();
    expect(state.threshold).toBe(Math.round(base * 0.85));
    state.lost = 3;
    stepUntilLost(state, chart, lostAt);
    expect(state.threshold).toBe(Math.round(base * 0.5));
  });

  it('never spawns a ball that could not reach you before the song ends', () => {
    const chart = chartFor(1);
    const state = createColourState(chart, 1);
    chargeMeter(state, state.threshold, 0);
    for (let beat = chart.endBeat - 3; beat < chart.endBeat + 2; beat += STEP)
      expect(updateColours(state, chart, beat, NO_PERKS)).toEqual([]);
    expect(state.pending).toBe(true);
  });

  it('fumbles A with nothing to collect: a 1-beat lock, never a rhythm miss', () => {
    const match = createMatch({ stage: stageDef(1), seats: SOLO, seed: 1 });
    const first = match.chart.events[0];
    advanceMatch(match, first.timeSec);
    drainEvents(match);
    inputMatch(match, 'A', first.timeSec);
    expect(drainEvents(match)).toEqual([
      expect.objectContaining({ type: 'collect_fumble', absorbed: false }),
    ]);
    expect(match.colours?.lockUntil).toBeCloseTo(match.beat + COLLECT_FUMBLE_LOCK_BEATS, 5);
    inputMatch(match, 'A', first.timeSec);
    expect(drainEvents(match)).toEqual([]);
    expect(match.judge.misses).toBe(0);
    expect(first.judged).toBeNull();
    // The locked press doesn't collect either.
    const chart = chartFor(1);
    const state = createColourState(chart, 1);
    const south = stepUntilSeat(state, chart, spawn(state, chart, 5), 0);
    state.lockUntil = south + 0.5;
    expect(pressCollect(state, chart, south, NO_PERKS, { used: 0 })).toEqual([]);
    expect(state.ball).not.toBeNull();
  });

  it('A never plays a Freeze: it rides the pass direction', () => {
    const match = createMatch({ stage: stageDef(7), seats: SOLO, seed: 1 });
    const freeze = match.chart.events.find((e) => e.action === 'freeze');
    if (!freeze) throw new Error('no freeze');
    advanceMatch(match, freeze.timeSec);
    inputMatch(match, 'A', freeze.timeSec);
    expect(freeze.judged).toBeNull();
    inputMatch(match, freeze.expectedInput ?? 'right', freeze.timeSec);
    expect(freeze.judged).toBe('perfect');
    expect(freeze.expectedInput).toBe('right');
  });

  it('South turns to the camera (front cheer) holding up a colour ball it collects, for one beat', () => {
    const match = createMatch({ stage: stageDef(1), seats: SOLO, seed: 1 });
    const events = play(match, () => match.colours?.collected.length === 0);
    const collected = events.find((e) => e.type === 'colour_collected');
    if (collected?.type !== 'colour_collected') throw new Error('nothing collected');
    expect(match.lastCollect).toEqual({ beat: collected.beat, colour: collected.colour });
    expect(collectShowing(match, collected.beat + 0.5)).toBe(collected.colour);
    expect(displayPose(match, 0, collected.beat + 0.5)).toBe('cheer');
    expect(collectShowing(match, collected.beat + 1.2)).toBeNull();
    // A fumble's oops wins over it.
    match.fumble = { beat: collected.beat, recoverBeat: collected.beat + 2, direction: 1, passLike: true };
    expect(displayPose(match, 0, collected.beat + 0.5)).toBe('oops');
  });

  it('Lantern Guide keeps collecting open after the ball leaves your hands (Captain: 2 beats)', () => {
    expect(applyPerk(NO_PERKS, 'drica', false).collectGraceBeats).toBe(1);
    expect(applyPerk(NO_PERKS, 'drica', true).collectGraceBeats).toBe(2);
    const drica = applyPerk(NO_PERKS, 'drica', false);
    const chart = chartFor(1);
    const state = createColourState(chart, 1);
    const south = stepUntilSeat(state, chart, spawn(state, chart, 5), 0, drica);
    const east = stepUntilSeat(state, chart, south, 1, drica);
    expect(state.ball?.leftHandsBeat).toBeCloseTo(east, 5);
    expect(canCollect(state, chart, east + 0.5, NO_PERKS)).toBe(false);
    expect(canCollect(state, chart, east + 0.5, drica)).toBe(true);
    expect(canCollect(state, chart, east + 1.2, drica)).toBe(false);
    expect(pressCollect(state, chart, east + 0.9, drica, { used: 0 })[0]).toMatchObject({
      type: 'colour_collected',
    });
  });

  it('Surge Protector absorbs A fumbles from its shared accidental-tap blocks', () => {
    const match = createMatch({
      stage: stageDef(1),
      seats: ['didigo', 'rookie', 'rookie', 'rookie'],
      seed: 1,
    });
    expect(currentPerks(match).holdBlocks).toBe(2);
    advanceMatch(match, match.chart.events[0].timeSec);
    drainEvents(match);
    inputMatch(match, 'A');
    inputMatch(match, 'A');
    inputMatch(match, 'A');
    expect(drainEvents(match)).toEqual([
      expect.objectContaining({ type: 'collect_fumble', absorbed: true, remaining: 1 }),
      expect.objectContaining({ type: 'collect_fumble', absorbed: true, remaining: 0 }),
      expect.objectContaining({ type: 'collect_fumble', absorbed: false }),
    ]);
    expect(match.judge.holdBlocksUsed).toBe(2);
  });

  it('clears on 3 colours (COMPLETE!), and only then: 2 colours is Try again however accurate', () => {
    const full = createMatch({ stage: stageDef(1), seats: SOLO, seed: 1 });
    const events = play(full, () => true);
    expect(events.filter((e) => e.type === 'colour_collected' && e.complete)).toHaveLength(1);
    expect(full.result).toMatchObject({ cleared: true, grade: 'perfect' });
    expect(full.result?.colours).toHaveLength(3);
    // No colour ball spawns once the goal is complete.
    const done = events.findIndex((e) => e.type === 'colour_collected' && e.complete);
    expect(events.slice(done).some((e) => e.type === 'colour_spawn')).toBe(false);

    const short = createMatch({ stage: stageDef(1), seats: SOLO, seed: 1 });
    play(short, () => (short.colours?.collected.length ?? 0) < 2);
    expect(short.result).toMatchObject({ cleared: false, grade: 'try_again', misses: 0 });
    expect(short.result?.colours).toHaveLength(2);
  });
});

function stepUntilLost(
  state: ReturnType<typeof createColourState>,
  chart: ReturnType<typeof chartFor>,
  from: number,
): void {
  const spawned = spawn(state, chart, from);
  for (let beat = spawned; beat < chart.endBeat; beat += STEP) {
    if (updateColours(state, chart, beat, NO_PERKS).some((e) => e.type === 'colour_lost')) return;
  }
  throw new Error('never lost');
}

describe('collect beats', () => {
  /** Stage 1 played perfectly up to `beat`, with a colour ball spawned on the way. */
  function setup() {
    const match = createMatch({ stage: stageDef(1), seats: SOLO, seed: 7 });
    const colours = match.colours;
    if (!colours) throw new Error('league match');
    colours.pending = true;
    const playTo = (beat: number) => {
      for (const event of match.chart.events) {
        if (event.beat >= beat) break;
        if (event.judged !== null) continue;
        advanceMatch(match, Math.max(match.songSec, event.timeSec - 0.01));
        if (event.expectedInput) inputMatch(match, event.expectedInput, event.timeSec);
      }
      advanceMatch(match, match.chart.tempo.beatToSec(beat));
    };
    playTo(5);
    const ball = colours.ball;
    if (!ball) throw new Error('no spawn');
    const cued = match.chart.events.filter((e) => e.collect);
    drainEvents(match);
    return { match, colours, ball, cued, playTo };
  }

  it('cues your beats with X while the colour ball is in your hands', () => {
    const { match, ball, cued } = setup();
    expect(cued.length).toBeGreaterThan(0);
    for (const e of cued) {
      expect(e.expectedInput).not.toBeNull();
      expect(e.action).not.toBe('hold');
    }
    // From just after it lands at South to the beat that carries it away.
    const first = cued[0];
    const before = match.chart.events[first.id - 1];
    expect(colourBallSeat(match.chart, ball, before.beat)).toBe(0);
    expect(colourBallSeat(match.chart, ball, cued.at(-1)?.beat ?? 0)).not.toBe(0);
  });

  it('A on a collect beat collects and excuses it; the rest revert to their cue', () => {
    const { match, cued, playTo } = setup();
    const target = cued[0];
    playTo(target.beat - 0.02);
    drainEvents(match);
    const { streak, score, misses } = match.judge;
    inputMatch(match, 'A', target.timeSec);
    const events = drainEvents(match);
    expect(events).toEqual([
      expect.objectContaining({ type: 'colour_collected', excusedEventId: target.id }),
    ]);
    expect(target.judged).toBe('excused');
    expect(match.judge).toMatchObject({ streak, score, misses });
    expect(cued.slice(1).every((e) => !e.collect && e.judged === null)).toBe(true);
    // Excused beats are out of the accuracy totals.
    playTo(match.chart.endBeat + 1);
    advanceMatch(match, match.chart.tempo.beatToSec(match.chart.endBeat) + 1);
    expect(match.result?.accuracy).toBe(1);
  });

  it('the original input on a collect beat is judged as usual and the ball moves on', () => {
    const { match, colours, cued } = setup();
    const target = cued.at(-1);
    if (!target?.expectedInput) throw new Error('no cue');
    for (const e of cued) {
      advanceMatch(match, e.timeSec - 0.01);
      inputMatch(match, e.expectedInput ?? 'right', e.timeSec);
    }
    expect(cued.every((e) => e.judged === 'perfect')).toBe(true);
    expect(colours.ball).not.toBeNull();
    expect(colours.collected).toEqual([]);
  });

  it('pressing nothing on a collect beat is a miss', () => {
    const { match, cued, playTo } = setup();
    playTo(cued[0].beat - 0.02);
    expect(match.judge.misses).toBe(0);
    advanceMatch(match, cued[0].timeSec + 0.15);
    expect(cued[0].judged).toBe('miss');
    expect(match.judge.misses).toBe(1);
  });
});
