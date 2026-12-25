import { type Chart, isReleaseAction } from './chartBuilder';
import { GOOD_WINDOW_MS, PERFECT_WINDOW_MS, POINTS_GOOD, POINTS_PERFECT } from './constants';
import { streakMultiplier } from './perks';
import { type Rng, rollD20 } from './prng';
import type { ActivePerks, BeatEvent, GameEvent, Judgment, PlayerInput } from './types';

/** Running tallies of a match's judging (pure data, mutated in place by the judge). */
export interface JudgeState {
  /** First event that may still be unjudged. */
  cursor: number;
  streak: number;
  bestStreak: number;
  score: number;
  perfects: number;
  goods: number;
  misses: number;
  /** Raw misses before any rescue (Endless counts real misses only). */
  frostUsed: number;
  holdBlocksUsed: number;
  /** National Team Hype, 0..1. */
  hype: number;
}

export function createJudgeState(): JudgeState {
  return {
    cursor: 0,
    streak: 0,
    bestStreak: 0,
    score: 0,
    perfects: 0,
    goods: 0,
    misses: 0,
    frostUsed: 0,
    holdBlocksUsed: 0,
    hype: 0,
  };
}

const GOOD_SEC = GOOD_WINDOW_MS / 1000;

export function perksFor(chart: Chart, event: BeatEvent): ActivePerks {
  return chart.verses[event.verse].perks;
}

/** The next whole beat after `beat`: where every ball snaps back after a fumble. */
export function nextWholeBeat(beat: number): number {
  return Number.isInteger(beat) ? beat + 1 : Math.ceil(beat);
}

function pointsFor(judgment: Judgment, event: BeatEvent, perks: ActivePerks, streak: number): number {
  if (judgment === 'miss') return 0;
  const base = judgment === 'perfect' ? POINTS_PERFECT : POINTS_GOOD;
  const slam = judgment === 'perfect' && event.isEmphasis ? perks.emphasisMultiplier : 1;
  return Math.round(base * streakMultiplier(perks, streak) * slam);
}

function hit(state: JudgeState, event: BeatEvent, judgment: 'perfect' | 'good', perks: ActivePerks): number {
  const points = pointsFor(judgment, event, perks, state.streak);
  event.judged = judgment;
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  state.score += points;
  if (judgment === 'perfect') state.perfects += 1;
  else state.goods += 1;
  state.hype = Math.min(1, state.hype + (judgment === 'perfect' ? 0.03 : 0.015));
  return points;
}

/** A miss, unless Marcelo's d20 or Maris's Frost Cushion rescues it as a Good. */
function miss(chart: Chart, state: JudgeState, event: BeatEvent, rng: Rng): GameEvent[] {
  const perks = perksFor(chart, event);
  const out: GameEvent[] = [];
  if (perks.d20SaveThreshold !== null) {
    const roll = rollD20(rng);
    const saved = roll >= perks.d20SaveThreshold;
    out.push({ type: 'd20', roll, saved, hype: roll === 20 });
    if (roll === 20) state.hype = Math.min(1, state.hype + 0.2);
    if (saved) {
      const points = hit(state, event, 'good', perks);
      out.push(judgedEvent(event, 'good', points, 'd20', roll));
      return out;
    }
  }
  if (state.frostUsed < perks.missSaves) {
    state.frostUsed += 1;
    const points = hit(state, event, 'good', perks);
    out.push(judgedEvent(event, 'good', points, 'frost'));
    return out;
  }
  event.judged = 'miss';
  state.misses += 1;
  state.streak = perks.keepHalfComboOnMiss ? Math.floor(state.streak / 2) : 0;
  state.hype = Math.max(0, state.hype - 0.08);
  out.push(judgedEvent(event, 'miss', 0));
  out.push({ type: 'fumble', beat: event.beat, recoverBeat: nextWholeBeat(event.beat) });
  return out;
}

function judgedEvent(
  event: BeatEvent,
  judgment: Judgment,
  points: number,
  saved?: 'frost' | 'd20',
  roll?: number,
): GameEvent {
  return {
    type: 'judged',
    eventId: event.id,
    beat: event.beat,
    action: event.action,
    judgment,
    emphasis: event.isEmphasis,
    saved,
    roll,
    points,
  };
}

function advanceCursor(chart: Chart, state: JudgeState): void {
  while (state.cursor < chart.events.length && chart.events[state.cursor].judged !== null) state.cursor += 1;
}

/**
 * Judges a press (direction or face button) at `songSec` (audio clock minus calibration). It hits the
 * nearest unjudged event inside the Good window, and the wrong input there is a miss; presses outside
 * every window are ignored.
 */
export function judgeInput(
  chart: Chart,
  state: JudgeState,
  input: PlayerInput,
  songSec: number,
  rng: Rng,
): GameEvent[] {
  advanceCursor(chart, state);
  let target: BeatEvent | null = null;
  let best = Number.POSITIVE_INFINITY;
  for (let i = state.cursor; i < chart.events.length; i++) {
    const event = chart.events[i];
    const delta = event.timeSec - songSec;
    if (delta > GOOD_SEC) break;
    if (event.judged !== null || Math.abs(delta) > GOOD_SEC || isReleaseAction(event.action)) continue;
    if (Math.abs(delta) < best) {
      best = Math.abs(delta);
      target = event;
    }
  }
  if (!target) return [];
  const perks = perksFor(chart, target);
  if (target.action === 'hold') {
    if (state.holdBlocksUsed < perks.holdBlocks) {
      state.holdBlocksUsed += 1;
      return [
        { type: 'hold_blocked', beat: target.beat, remaining: perks.holdBlocks - state.holdBlocksUsed },
      ];
    }
    return miss(chart, state, target, rng);
  }
  if (input !== target.expectedInput) return miss(chart, state, target, rng);
  const judgment = best * 1000 <= PERFECT_WINDOW_MS + perks.perfectWindowBonusMs ? 'perfect' : 'good';
  const points = hit(state, target, judgment, perks);
  advanceCursor(chart, state);
  return [judgedEvent(target, judgment, points)];
}

/** How far ahead a let-go can reach for its release beat (a Sip holds at most a couple of beats). */
const RELEASE_LOOKAHEAD_SEC = 4;

/**
 * Judges letting go of `input` (key-up, pad release, finger lift). Only a Sip whose press already landed
 * is listening: letting go inside the Good window of its end beat hits, letting go earlier is a miss
 * (too late is closed by `judgeTimeouts`). Any other let-go is ignored.
 */
export function judgeRelease(
  chart: Chart,
  state: JudgeState,
  input: PlayerInput,
  songSec: number,
  rng: Rng,
): GameEvent[] {
  advanceCursor(chart, state);
  let target: BeatEvent | null = null;
  for (let i = state.cursor; i < chart.events.length; i++) {
    const event = chart.events[i];
    if (event.timeSec - songSec > RELEASE_LOOKAHEAD_SEC) break;
    if (event.judged !== null || !isReleaseAction(event.action) || event.expectedInput !== input) continue;
    const opener = event.pairId === undefined ? null : chart.events[event.pairId];
    if (!opener || opener.judged === null || opener.judged === 'miss') continue;
    target = event;
    break;
  }
  if (!target) return [];
  const delta = Math.abs(target.timeSec - songSec);
  if (delta > GOOD_SEC) return miss(chart, state, target, rng);
  const perks = perksFor(chart, target);
  const judgment = delta * 1000 <= PERFECT_WINDOW_MS + perks.perfectWindowBonusMs ? 'perfect' : 'good';
  const points = hit(state, target, judgment, perks);
  advanceCursor(chart, state);
  return [judgedEvent(target, judgment, points)];
}

/**
 * Closes every event whose Good window has passed: an untouched Deixa ficar rest auto-passes as
 * Perfect, anything else is a miss.
 */
export function judgeTimeouts(chart: Chart, state: JudgeState, songSec: number, rng: Rng): GameEvent[] {
  const out: GameEvent[] = [];
  advanceCursor(chart, state);
  for (let i = state.cursor; i < chart.events.length; i++) {
    const event = chart.events[i];
    if (songSec <= event.timeSec + GOOD_SEC) break;
    if (event.judged !== null) continue;
    if (event.action === 'hold') {
      const points = hit(state, event, 'perfect', perksFor(chart, event));
      out.push(judgedEvent(event, 'perfect', points));
    } else {
      out.push(...miss(chart, state, event, rng));
    }
  }
  advanceCursor(chart, state);
  return out;
}
