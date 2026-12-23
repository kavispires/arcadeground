import { EMPTY_INPUT } from './inputBuffer';
import { createMatch, stepMatch } from './simulation';
import type { FighterId, InputFrame, MatchState } from './types';

export type Key = keyof InputFrame;

export function press(...keys: Key[]): InputFrame {
  const input = { ...EMPTY_INPUT };
  for (const key of keys) input[key] = true;
  return input;
}

/** A match already in the fighting phase with fighters at the given positions. */
export function fightingMatch(
  p1: FighterId,
  p2: FighterId | 'boss',
  options: { x1?: number; x2?: number; mode?: MatchState['mode'] } = {},
): MatchState {
  const state = createMatch({ mode: options.mode ?? 'versus_ai', p1, p2, stageId: 'backyard', seed: 7 });
  state.phase = 'fighting';
  state.phaseTimer = 0;
  state.events = [];
  if (options.x1 !== undefined) state.p1.x = options.x1;
  if (options.x2 !== undefined && state.p2) state.p2.x = options.x2;
  if (state.p2) {
    state.p1.facing = state.p1.x <= state.p2.x ? 1 : -1;
    state.p2.facing = state.p1.facing === 1 ? -1 : 1;
  }
  return state;
}

export function run(
  state: MatchState,
  frames: number,
  p1: InputFrame = EMPTY_INPUT,
  p2: InputFrame = EMPTY_INPUT,
) {
  for (let i = 0; i < frames; i++) stepMatch(state, [p1, p2]);
}

/** Feeds a sequence of [p1 input, frames] steps. */
export function script(state: MatchState, steps: [InputFrame, number][], p2: InputFrame = EMPTY_INPUT) {
  for (const [input, frames] of steps) run(state, frames, input, p2);
}

export function eventsOf(state: MatchState, frames: number, p1?: InputFrame, p2?: InputFrame) {
  const collected: MatchState['events'] = [];
  for (let i = 0; i < frames; i++) {
    stepMatch(state, [p1 ?? EMPTY_INPUT, p2 ?? EMPTY_INPUT]);
    collected.push(...state.events);
    state.events = [];
  }
  return collected;
}

export function p2Of(state: MatchState) {
  if (!state.p2) throw new Error('This match has no second fighter.');
  return state.p2;
}

export function bossOf(state: MatchState) {
  if (!state.boss) throw new Error('This match has no boss.');
  return state.boss;
}
