/**
 * Campaign data and unlock rules: 16 stages that introduce power-ups, friends and arenas one at a time,
 * ending with the boss. Pure functions so the menus, the save store and tests share one source of truth.
 */
import { ARENA_IDS } from './arenas';
import { CHARACTER_IDS } from './characters';
import { CURSE_TYPES, POWERUP_TYPES } from './powerups';
import { seedFrom, shuffle } from './prng';
import type {
  ArenaLayoutKind,
  ArenaTheme,
  CharacterId,
  CpuDifficulty,
  CurseType,
  FriendId,
  GameMode,
  MatchConfig,
  PowerUpType,
} from './types';

export interface StageDef {
  /** 1-based stage number. */
  id: number;
  arena: ArenaTheme;
  layout: ArenaLayoutKind;
  mode: GameMode;
  /** Number of CPU rivals (the boss counts as one). */
  rivals: 1 | 2 | 3;
  difficulty: CpuDifficulty;
  /** Power-ups that start dropping from this stage on. */
  newPowerUps: readonly PowerUpType[];
  /** Skull curses unlocked here: the gentle three first, then all of them. */
  newCurses: 'gentle' | 'all' | null;
  boss: boolean;
}

const stage = (
  id: number,
  arena: ArenaTheme,
  layout: ArenaLayoutKind,
  mode: GameMode,
  rivals: 1 | 2 | 3,
  difficulty: CpuDifficulty,
  newPowerUps: readonly PowerUpType[] = [],
  newCurses: StageDef['newCurses'] = null,
): StageDef => ({ id, arena, layout, mode, rivals, difficulty, newPowerUps, newCurses, boss: false });

export const STAGES: readonly StageDef[] = [
  stage(1, 'courtyard', 'classic', 'battle', 1, 'easy', ['bomb_up', 'fire_up', 'speed_up']),
  stage(2, 'factory', 'classic', 'battle', 1, 'easy', ['full_fire', 'heart_armor']),
  stage(3, 'frost', 'classic', 'coin_rush', 1, 'easy', ['bomb_kick', 'slow_down']),
  stage(4, 'courtyard', 'boxes', 'battle', 1, 'easy', ['pierce_bomb']),
  stage(5, 'courtyard', 'classic', 'battle', 2, 'easy', ['power_glove', 'bomb_pass']),
  stage(6, 'factory', 'classic', 'coin_rush', 2, 'normal', ['boxing_glove']),
  stage(7, 'factory', 'boxes', 'battle', 2, 'normal', ['wall_pass']),
  stage(8, 'frost', 'classic', 'battle', 2, 'normal', ['remote_control', 'skull_curse'], 'gentle'),
  stage(9, 'temple', 'classic', 'battle', 1, 'normal', ['line_bomb']),
  stage(10, 'frost', 'boxes', 'coin_rush', 2, 'normal', ['invincible_vest']),
  stage(11, 'courtyard', 'classic', 'coin_rush', 3, 'normal', [], 'all'),
  stage(12, 'factory', 'classic', 'battle', 3, 'hard'),
  stage(13, 'temple', 'boxes', 'battle', 2, 'hard'),
  stage(14, 'frost', 'classic', 'battle', 3, 'hard'),
  stage(15, 'temple', 'classic', 'battle', 3, 'hard'),
  { ...stage(16, 'temple', 'classic', 'battle', 1, 'hard'), boss: true },
];

export const STAGE_COUNT = STAGES.length;
export const BOSS_STAGE = STAGE_COUNT;
/** Stages 1–8 each bring one new friend (everyone but the player), recruited the first time the stage is cleared. */
export const NEWCOMER_STAGES = CHARACTER_IDS.length - 1;
export const BATTLE_UNLOCK_STAGE = 2;
export const COIN_RUSH_UNLOCK_STAGE = 3;
export const GENTLE_CURSES: readonly CurseType[] = ['snail', 'mini_blast', 'no_bomb'];

export function stageDef(id: number): StageDef {
  const def = STAGES[Math.min(Math.max(id, 1), STAGE_COUNT) - 1];
  return def;
}

/** The 8 friends other than the player, in the fixed order the campaign introduces them. */
export function rivalOrder(player: FriendId): FriendId[] {
  return CHARACTER_IDS.filter((id) => id !== player);
}

/** Friends recruited after clearing `cleared` stages. */
export function recruitedFriends(player: FriendId, cleared: number): FriendId[] {
  return rivalOrder(player).slice(0, Math.min(Math.max(cleared, 0), NEWCOMER_STAGES));
}

/** The friend a stage introduces (stages 1–8), or null. */
export function stageNewcomer(id: number, player: FriendId): FriendId | null {
  return id >= 1 && id <= NEWCOMER_STAGES ? rivalOrder(player)[id - 1] : null;
}

/**
 * A stage's rivals: the newcomer first (stages 1–8) plus friends already met; later stages draw from the
 * whole recruited crew; the last stage is the boss.
 */
export function stageRivals(id: number, player: FriendId, seed: string | number): CharacterId[] {
  const def = stageDef(id);
  if (def.boss) return ['kafladidristemarmaris'];
  const order = rivalOrder(player);
  const holder = { rngState: seedFrom(`${seed}:${id}`) };
  const newcomer = stageNewcomer(id, player);
  if (newcomer) {
    const met = shuffle(holder, order.slice(0, id - 1));
    return [newcomer, ...met.slice(0, def.rivals - 1)];
  }
  return shuffle(holder, [...order]).slice(0, def.rivals);
}

/** Every power-up introduced up to and including stage `id` (0 = none). */
export function powerUpPool(id: number): PowerUpType[] {
  const introduced = new Set(STAGES.filter((s) => s.id <= id).flatMap((s) => s.newPowerUps));
  return POWERUP_TYPES.filter((t) => introduced.has(t));
}

/** Curses a Skull can inflict by stage `id`. */
export function cursePool(id: number): CurseType[] {
  const levels = STAGES.filter((s) => s.id <= id).map((s) => s.newCurses);
  if (levels.includes('all')) return [...CURSE_TYPES];
  if (levels.includes('gentle')) return [...GENTLE_CURSES];
  return [];
}

/** First stage in which an arena (either layout) appears; its gimmick gets an intro line there. */
export function firstArenaStage(arena: ArenaTheme): number {
  return STAGES.find((s) => s.arena === arena && !s.boss)?.id ?? 0;
}

/** Who the player may fight as: their starting character, plus every friend recruited so far. */
export function campaignFighters(player: FriendId, cleared: number): FriendId[] {
  return [player, ...recruitedFriends(player, cleared)];
}

/**
 * Builds the engine config for a stage. Stage 1 is always the starting character, normalized (baseline
 * stats, no perk); later stages use `fighter` with their real stats. A fighter who would have been one of
 * the stage's rivals swaps places with the starting character.
 */
export function stageConfig(
  id: number,
  player: FriendId,
  seed: string | number,
  fighter: FriendId = player,
): MatchConfig {
  const def = stageDef(id);
  const me = id === 1 ? player : fighter;
  const rivals = stageRivals(id, player, seed).map((rival) => (rival === me ? player : rival));
  return {
    mode: def.mode,
    arena: def.arena,
    characters: [me, ...rivals],
    cpuDifficulty: def.difficulty,
    trophiesToWin: 1,
    roundSeconds: def.mode === 'coin_rush' ? 90 : def.boss ? 180 : 120,
    equalStats: false,
    normalizedIds: id === 1 ? ['p1'] : [],
    powerUpPool: powerUpPool(id),
    cursePool: cursePool(id),
    layout: def.layout,
    boss: def.boss,
    campaignStage: id,
    seed,
  };
}

export type StageStatus = 'cleared' | 'next' | 'locked';

export function stageStatus(id: number, cleared: number, unlockAll = false): StageStatus {
  if (id <= cleared) return 'cleared';
  if (id === cleared + 1 || unlockAll) return 'next';
  return 'locked';
}

/** What free play offers. */
export interface Unlocks {
  characters: FriendId[];
  modes: GameMode[];
  arenas: ArenaTheme[];
  /** Arenas whose Boxes Only layout can be picked. */
  boxesArenas: ArenaTheme[];
  powerUps: PowerUpType[];
  curses: CurseType[];
  hard: boolean;
  equalStats: boolean;
  complete: boolean;
}

/**
 * Free-play unlocks for a player who has cleared `cleared` stages in a row and started a stage in each of
 * `playedArenas`. Beating the boss (or the debug unlock-all) opens everything.
 */
export function campaignUnlocks(
  player: FriendId,
  cleared: number,
  playedArenas: readonly ArenaTheme[],
  unlockAll = false,
): Unlocks {
  if (unlockAll || cleared >= STAGE_COUNT) {
    return {
      characters: [...CHARACTER_IDS],
      modes: ['battle', 'coin_rush'],
      arenas: [...ARENA_IDS],
      boxesArenas: [...ARENA_IDS],
      powerUps: [...POWERUP_TYPES],
      curses: [...CURSE_TYPES],
      hard: true,
      equalStats: true,
      complete: true,
    };
  }
  const recruited = new Set<FriendId>([player, ...recruitedFriends(player, cleared)]);
  const modes: GameMode[] = [];
  if (cleared >= BATTLE_UNLOCK_STAGE) modes.push('battle');
  if (cleared >= COIN_RUSH_UNLOCK_STAGE) modes.push('coin_rush');
  const played = new Set<ArenaTheme>(['courtyard', ...playedArenas]);
  const boxes = new Set(STAGES.filter((s) => s.id <= cleared && s.layout === 'boxes').map((s) => s.arena));
  return {
    characters: CHARACTER_IDS.filter((id) => recruited.has(id)),
    modes,
    arenas: ARENA_IDS.filter((id) => played.has(id)),
    boxesArenas: ARENA_IDS.filter((id) => boxes.has(id)),
    powerUps: powerUpPool(cleared),
    curses: cursePool(cleared),
    hard: false,
    equalStats: false,
    complete: false,
  };
}

/** What a result screen announces: everything in `after` that wasn't in `before`. */
export interface NewUnlocks {
  characters: FriendId[];
  modes: GameMode[];
  arenas: ArenaTheme[];
  boxesArenas: ArenaTheme[];
  complete: boolean;
}

export function newUnlocks(before: Unlocks, after: Unlocks): NewUnlocks {
  const fresh = <T>(a: readonly T[], b: readonly T[]) => b.filter((x) => !a.includes(x));
  return {
    characters: fresh(before.characters, after.characters),
    modes: fresh(before.modes, after.modes),
    arenas: after.modes.length ? fresh(before.modes.length ? before.arenas : [], after.arenas) : [],
    boxesArenas: fresh(before.boxesArenas, after.boxesArenas),
    complete: after.complete && !before.complete,
  };
}
