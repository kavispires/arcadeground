import { FIXED_DT } from './constants';
import { createBattle, NO_INPUT, stepBattle } from './simulation';
import type { BattleConfig, BattleState, InputState } from './types';

/** Shared fixtures for the engine tests. */
export function makeBattle(overrides: Partial<BattleConfig> = {}): BattleState {
  return createBattle({ heroId: 'kavis', bossId: 'bia', slot: 5, seed: 1234, ...overrides });
}

export function input(patch: Partial<InputState> = {}): InputState {
  return { ...NO_INPUT, ...patch };
}

/** Skips the intro and clears the opening `?` block so tests start mid-fight. */
export function fighting(s: BattleState): BattleState {
  s.phase = 'fighting';
  s.phaseTimer = 0;
  s.block = null;
  s.events = [];
  return s;
}

/** Steps `seconds` of simulation with the same input (press flags only on the first step). */
export function run(s: BattleState, seconds: number, held: Partial<InputState> = {}): void {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    const pressed = i === 0;
    stepBattle(
      s,
      input({
        ...held,
        jumpPressed: pressed && !!held.jumpPressed,
        spinPressed: pressed && !!held.spinPressed,
        firePressed: pressed && !!held.firePressed,
      }),
    );
  }
}

/** Steps until `done` or the time limit; returns the seconds elapsed. */
export function runUntil(
  s: BattleState,
  done: (s: BattleState) => boolean,
  limit = 30,
  held: Partial<InputState> = {},
): number {
  let t = 0;
  while (!done(s) && t < limit) {
    stepBattle(s, input(held));
    t += FIXED_DT;
  }
  return t;
}

/** Keeps the player untouchable so boss-script tests can run whole fights. */
export function godMode(s: BattleState): void {
  s.player.invulnTimer = 999;
}
