import type { Unlocks } from '../engine/campaign';
import type { FriendId, MatchConfig } from '../engine/types';
import type { MatchSetup } from '../state/useSaveStore';

/** Clamps a saved setup to what the Campaign has unlocked so far (picks, modes, arenas, Hard…). */
export function fitSetup(setup: MatchSetup, unlocks: Unlocks): MatchSetup {
  const arena = unlocks.arenas.includes(setup.arena) ? setup.arena : (unlocks.arenas[0] ?? 'courtyard');
  return {
    ...setup,
    mode: unlocks.modes.includes(setup.mode) ? setup.mode : (unlocks.modes[0] ?? 'battle'),
    arena,
    layout: setup.layout === 'boxes' && unlocks.boxesArenas.includes(arena) ? 'boxes' : 'classic',
    cpuPicks: setup.cpuPicks.map((pick) => (pick && unlocks.characters.includes(pick) ? pick : null)),
    cpuDifficulty: setup.cpuDifficulty === 'hard' && !unlocks.hard ? 'normal' : setup.cpuDifficulty,
    equalStats: setup.equalStats && unlocks.equalStats,
  };
}

/**
 * Turns the saved setup into an engine config. "Random" rivals get unlocked characters nobody else is
 * using (falling back to repeats only if every unlocked friend is taken). Only unlocked power-ups drop.
 */
export function buildMatchConfig(
  rawSetup: MatchSetup,
  human: FriendId,
  seed: string,
  unlocks: Unlocks,
  random: () => number = Math.random,
): MatchConfig {
  const setup = fitSetup(rawSetup, unlocks);
  const roster = unlocks.characters;
  const picks = setup.cpuPicks.slice(0, setup.cpuCount);
  const taken = new Set<FriendId>([human, ...picks.filter((id): id is FriendId => id !== null)]);
  const cpus = picks.map((pick) => {
    if (pick) return pick;
    const free = roster.filter((id) => !taken.has(id));
    const pool = free.length ? free : roster;
    const id = pool[Math.floor(random() * pool.length)];
    taken.add(id);
    return id;
  });
  return {
    mode: setup.mode,
    arena: setup.arena,
    characters: [human, ...cpus],
    cpuDifficulty: setup.cpuDifficulty,
    trophiesToWin: setup.trophiesToWin,
    roundSeconds: setup.roundSeconds,
    equalStats: setup.equalStats,
    powerUpPool: unlocks.complete ? undefined : unlocks.powerUps,
    cursePool: unlocks.complete ? undefined : unlocks.curses,
    layout: setup.layout,
    seed,
  };
}
