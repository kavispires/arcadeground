/** Glue between the simulation and the CPU brains: one call per tick for the UI. */
import { cpuInput } from './ai';
import { type BomberInputs, EMPTY_INPUT, stepSimulation } from './simulation';
import type { GameState, InputState } from './types';

/** The human's input plus every CPU's decision for this tick. */
export function collectInputs(state: GameState, humanInput: InputState = EMPTY_INPUT): BomberInputs {
  const inputs: BomberInputs = { p1: humanInput };
  if (state.phase !== 'playing') return inputs;
  for (const b of state.bombers) {
    if (!b.isHuman) inputs[b.id] = cpuInput(state, b.id);
  }
  return inputs;
}

/**
 * Advances the match one tick with the human's input and CPU-controlled rivals. Edge-triggered flags in
 * `humanInput` (`bombPressed`, `actionPressed`, `specialPressed`, `detonatePressed`) are consumed by this
 * tick; the caller should clear them before the next one.
 */
export function stepMatch(state: GameState, humanInput: InputState = EMPTY_INPUT): GameState {
  return stepSimulation(state, collectInputs(state, humanInput));
}
