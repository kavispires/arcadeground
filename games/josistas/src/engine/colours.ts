import type { Chart } from './chartBuilder';
import {
  COLLECT_FUMBLE_LOCK_BEATS,
  COLOUR_LOST_CUT,
  COLOUR_METER_SHARE,
  COLOUR_MIN_HANDS_BEATS,
  COLOUR_THRESHOLD_FLOOR,
  COLOURS_TO_CLEAR,
  GOOD_WINDOW_MS,
  POINTS_PERFECT,
} from './constants';
import { mulberry32 } from './prng';
import { tableMotion } from './simulation';
import type { ActivePerks, BallColour, BeatEvent, GameEvent, SeatIndex } from './types';

/**
 * The League goal: points from correct inputs charge a meter; each time it fills, the ball in North's
 * hands turns into a still-needed colour and travels with the normal passes. Press A while it is in your
 * (South's) hands to collect it; if it gets back to North it fades away. Collect the stage's 3 colours
 * to clear it. The player's beats while it is in their hands become collect beats (cued with A): A
 * collects and excuses the beat, the original input is still judged, nothing at all is a miss. Pure
 * state, driven by the match.
 */
export const BALL_COLOURS: readonly BallColour[] = ['yellow', 'green', 'blue', 'red', 'purple', 'orange'];

/** The colour ball on the table (only one at a time). */
export interface ColourBall {
  /** Which of the four balls (see `ballStates`): its seat is `(ballId + passes) mod 4`. */
  ballId: number;
  colour: BallColour;
  spawnBeat: number;
  /** It has left North at least once (so getting back there loses it). */
  leftNorth: boolean;
  inHands: boolean;
  /** When it last left the player's hands (Lantern Guide keeps collecting open a little longer). */
  leftHandsBeat: number | null;
  /** Ids of the chart events turned into collect beats for this ball. */
  collectIds: number[];
}

export interface ColourState {
  targets: BallColour[];
  collected: BallColour[];
  /** Points charged toward the next colour ball. */
  meter: number;
  baseThreshold: number;
  threshold: number;
  lost: number;
  ball: ColourBall | null;
  /** The meter is full and the colour ball waits for the table to be at rest. */
  pending: boolean;
  /** Collecting is locked until this beat after a collect fumble. */
  lockUntil: number;
  /** How many colour balls have appeared. */
  spawned: number;
}

const mod4 = (n: number) => (((n % 4) + 4) % 4) as SeatIndex;
const NORTH: SeatIndex = 2;

/** The stage's 3 target colours: seeded by the stage alone, so a stage always asks for the same ones. */
export function stageColours(stageId: number): BallColour[] {
  const rng = mulberry32(`colours:${stageId}`);
  const pool = [...BALL_COLOURS];
  const picked: BallColour[] = [];
  while (picked.length < COLOURS_TO_CLEAR) picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return picked;
}

/** The meter's base threshold: a share of the stage's flat points (every beat Perfect, no multipliers). */
export function baseColourThreshold(chart: Chart): number {
  return Math.round(chart.events.length * POINTS_PERFECT * COLOUR_METER_SHARE);
}

export function createColourState(chart: Chart, stageId: number): ColourState {
  const base = baseColourThreshold(chart);
  return {
    targets: stageColours(stageId),
    collected: [],
    meter: 0,
    baseThreshold: base,
    threshold: base,
    lost: 0,
    ball: null,
    pending: false,
    lockUntil: Number.NEGATIVE_INFINITY,
    spawned: 0,
  };
}

export function isComplete(state: ColourState): boolean {
  return state.collected.length >= COLOURS_TO_CLEAR;
}

/** Share of the meter charged (1 while full and waiting, 0 once the stage's colours are complete). */
export function meterFill(state: ColourState): number {
  if (isComplete(state)) return 0;
  return state.pending ? 1 : Math.min(1, state.meter / state.threshold);
}

/** The seat the colour ball sits on at `beat` (logical seat, like `ballStates`). */
export function colourBallSeat(chart: Chart, ball: ColourBall, beat: number): SeatIndex {
  return mod4(ball.ballId + tableMotion(chart, beat).passes);
}

/** Correct inputs charge the meter (with every multiplier already in the awarded points). */
export function chargeMeter(state: ColourState, points: number, beat: number): GameEvent[] {
  if (points <= 0 || state.ball || state.pending || isComplete(state)) return [];
  state.meter += points;
  if (state.meter < state.threshold) return [];
  state.meter = 0;
  state.pending = true;
  return [{ type: 'colour_meter_full', beat }];
}

/** Whether the ball `ballId` lands in the player's hands at least `COLOUR_MIN_HANDS_BEATS` before the end. */
function reachesPlayer(chart: Chart, ballId: number, beat: number): boolean {
  let passes = tableMotion(chart, beat).passes;
  const last = chart.endBeat - COLOUR_MIN_HANDS_BEATS;
  for (const event of chart.events) {
    if (event.beat <= beat) continue;
    if (event.beat > last) break;
    if (event.action === 'pass' || event.action === 'thaw') passes += event.direction;
    else if (event.action === 'across') passes += 2 * event.direction;
    else continue;
    if (mod4(ballId + passes) === 0) return true;
  }
  return false;
}

/**
 * The player's beats while `ball` is (or just was, inside Lantern Guide's grace) in their hands: from
 * just after it lands at South up to the beat that carries it away, plus the grace. Rests and Sips
 * (whose let-go needs the press) keep their cue. The route is fixed by the chart, so this is known as
 * soon as the ball appears and the cue line can show A ahead.
 */
export function collectBeats(chart: Chart, ball: ColourBall): BeatEvent[] {
  let landed: number | null = null;
  let until: number | null = null;
  for (const event of chart.events) {
    if (event.beat <= ball.spawnBeat) continue;
    const seat = colourBallSeat(chart, ball, event.beat);
    if (landed === null) {
      if (seat === 0) landed = event.beat;
      continue;
    }
    if (seat !== 0) {
      until = event.beat + chart.verses[event.verse].perks.collectGraceBeats;
      break;
    }
  }
  if (landed === null) return [];
  const last = until ?? chart.endBeat;
  return chart.events.filter(
    (e) =>
      e.beat > landed &&
      e.beat <= last &&
      e.expectedInput !== null &&
      e.action !== 'hold' &&
      e.action !== 'sip' &&
      e.action !== 'sip_release',
  );
}

/** Collect beats still unjudged go back to their normal cue (the ball was collected or is gone). */
function revertCollectBeats(chart: Chart, ball: ColourBall): void {
  for (const id of ball.collectIds) {
    const event = chart.events[id];
    if (event.judged === null) event.collect = false;
  }
}

/** Steps the colour ball at `beat`: spawns it at North once the table rests, loses it back at North. */
export function updateColours(
  state: ColourState,
  chart: Chart,
  beat: number,
  perks: ActivePerks,
): GameEvent[] {
  const out: GameEvent[] = [];
  const { ball } = state;
  if (ball) {
    const seat = colourBallSeat(chart, ball, beat);
    if (seat === 0) {
      ball.inHands = true;
      ball.leftHandsBeat = null;
    } else if (ball.inHands) {
      ball.inHands = false;
      ball.leftHandsBeat = beat;
    }
    if (seat !== NORTH) ball.leftNorth = true;
    const inGrace = ball.leftHandsBeat !== null && beat <= ball.leftHandsBeat + perks.collectGraceBeats;
    if (seat === NORTH && ball.leftNorth && !inGrace) {
      revertCollectBeats(chart, ball);
      state.ball = null;
      state.lost += 1;
      state.threshold = Math.round(
        state.baseThreshold * Math.max(COLOUR_THRESHOLD_FLOOR, 1 - COLOUR_LOST_CUT * state.lost),
      );
      out.push({ type: 'colour_lost', beat, colour: ball.colour });
    }
    return out;
  }
  if (!state.pending || isComplete(state)) return out;
  const motion = tableMotion(chart, beat);
  // The next appropriate moment: not mid-Across or frozen, and the ball still (nearly) in North's hands.
  if (motion.frozen || motion.across !== 0 || Math.abs(motion.offset) >= 0.5) return out;
  const ballId = mod4(NORTH - motion.passes);
  if (!reachesPlayer(chart, ballId, beat)) return out;
  const needed = state.targets.filter((c) => !state.collected.includes(c));
  const colour = needed[state.spawned % needed.length];
  state.pending = false;
  state.spawned += 1;
  const spawned: ColourBall = {
    ballId,
    colour,
    spawnBeat: beat,
    leftNorth: false,
    inHands: false,
    leftHandsBeat: null,
    collectIds: [],
  };
  for (const event of collectBeats(chart, spawned)) {
    event.collect = true;
    spawned.collectIds.push(event.id);
  }
  state.ball = spawned;
  out.push({ type: 'colour_spawn', beat, colour, ballId });
  return out;
}

const GOOD_SEC = GOOD_WINDOW_MS / 1000;

/** The open collect beat a press at `beat` lands on (inside its Good window), if any. */
function collectBeatAt(chart: Chart, ball: ColourBall, beat: number): BeatEvent | null {
  const sec = chart.tempo.beatToSec(beat);
  for (const id of ball.collectIds) {
    const event = chart.events[id];
    if (event.judged === null && event.collect && Math.abs(event.timeSec - sec) <= GOOD_SEC) return event;
  }
  return null;
}

/**
 * The colour ball is in the player's hands (or just left them, inside Lantern Guide's grace), or the
 * press lands on one of its collect beats (on the beat that carries it away, A is still on time).
 */
export function canCollect(state: ColourState, chart: Chart, beat: number, perks: ActivePerks): boolean {
  const { ball } = state;
  if (!ball) return false;
  if (colourBallSeat(chart, ball, beat) === 0) return true;
  if (ball.leftHandsBeat !== null && beat <= ball.leftHandsBeat + perks.collectGraceBeats) return true;
  return collectBeatAt(chart, ball, beat) !== null;
}

/**
 * A (collect) pressed at `beat`. Never judges a beat: it collects the colour ball in your hands (excusing one
 * collect beat), or fumbles (a 1-beat lock) unless Surge Protector absorbs it from the shared
 * accidental-tap blocks.
 */
export function pressCollect(
  state: ColourState,
  chart: Chart,
  beat: number,
  perks: ActivePerks,
  blocks: { used: number },
): GameEvent[] {
  if (beat < state.lockUntil) return [];
  const { ball } = state;
  if (ball && canCollect(state, chart, beat, perks)) {
    // The press spends the collect beat it lands on, else the next one still open; the rest revert.
    const excused =
      collectBeatAt(chart, ball, beat) ??
      ball.collectIds.map((id) => chart.events[id]).find((e) => e.judged === null && e.collect) ??
      null;
    if (excused) excused.judged = 'excused';
    revertCollectBeats(chart, ball);
    state.ball = null;
    state.collected.push(ball.colour);
    const complete = isComplete(state);
    return [
      {
        type: 'colour_collected',
        beat,
        colour: ball.colour,
        collected: state.collected.length,
        complete,
        excusedEventId: excused?.id ?? null,
      },
    ];
  }
  if (blocks.used < perks.holdBlocks) {
    blocks.used += 1;
    return [{ type: 'collect_fumble', beat, absorbed: true, remaining: perks.holdBlocks - blocks.used }];
  }
  state.lockUntil = beat + COLLECT_FUMBLE_LOCK_BEATS;
  return [{ type: 'collect_fumble', beat, absorbed: false, remaining: 0 }];
}

/** The SKIP cheat: every target colour collected. */
export function grantColours(state: ColourState, chart: Chart): void {
  if (state.ball) revertCollectBeats(chart, state.ball);
  state.collected = [...state.targets];
  state.ball = null;
  state.pending = false;
}
