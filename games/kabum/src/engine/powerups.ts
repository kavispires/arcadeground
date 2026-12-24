/** The 16 power-ups and 8 Skull curses: catalog, drop weights and how they change a bomber. */
import {
  CURSE_SEC,
  CURSE_TRANSFER_LOCK_SEC,
  HYPER_SPEED,
  MIN_SPEED,
  SHORT_FUSE,
  SNAIL_SPEED,
  SPEED_STEP,
  VEST_SEC,
} from './constants';
import { pick, randomInt, weightedPick } from './prng';
import type { Bomber, CharacterSpec, CurseType, GameState, PowerUpType } from './types';

export type PowerUpRarity = 'common' | 'uncommon' | 'rare' | 'hazard';

export interface PowerUpInfo {
  id: PowerUpType;
  name: string;
  summary: string;
  rarity: PowerUpRarity;
  /** Relative weight in the soft-block drop table. */
  dropWeight: number;
}

export const POWERUPS: Record<PowerUpType, PowerUpInfo> = {
  bomb_up: {
    id: 'bomb_up',
    name: 'Bomb Up',
    summary: '+1 bomb at a time.',
    rarity: 'common',
    dropWeight: 16,
  },
  fire_up: { id: 'fire_up', name: 'Fire Up', summary: '+1 blast range.', rarity: 'common', dropWeight: 16 },
  full_fire: {
    id: 'full_fire',
    name: 'Full Fire',
    summary: 'Max blast range.',
    rarity: 'rare',
    dropWeight: 2,
  },
  speed_up: { id: 'speed_up', name: 'Speed Up', summary: '+0.35 tiles/s.', rarity: 'common', dropWeight: 10 },
  slow_down: {
    id: 'slow_down',
    name: 'Slow Down',
    summary: '-0.35 tiles/s (hazard).',
    rarity: 'hazard',
    dropWeight: 4,
  },
  bomb_kick: {
    id: 'bomb_kick',
    name: 'Bomb Kick',
    summary: 'Walk into a bomb to kick it; Action stops it.',
    rarity: 'uncommon',
    dropWeight: 6,
  },
  power_glove: {
    id: 'power_glove',
    name: 'Power Glove',
    summary: 'Action on a bomb lifts it; press again to throw it 3 tiles.',
    rarity: 'uncommon',
    dropWeight: 4,
  },
  boxing_glove: {
    id: 'boxing_glove',
    name: 'Boxing Glove',
    summary: 'Action punches the bomb in front of you 3 tiles.',
    rarity: 'uncommon',
    dropWeight: 4,
  },
  remote_control: {
    id: 'remote_control',
    name: 'Remote Control',
    summary: 'Bombs wait for Special; oldest goes first.',
    rarity: 'uncommon',
    dropWeight: 3,
  },
  pierce_bomb: {
    id: 'pierce_bomb',
    name: 'Pierce Bomb',
    summary: 'Flames burn through soft blocks.',
    rarity: 'uncommon',
    dropWeight: 3,
  },
  line_bomb: {
    id: 'line_bomb',
    name: 'Line Bomb',
    summary: 'Special on a bomb lays all your bombs in a line.',
    rarity: 'uncommon',
    dropWeight: 4,
  },
  bomb_pass: {
    id: 'bomb_pass',
    name: 'Bomb Pass',
    summary: 'Walk over bombs.',
    rarity: 'uncommon',
    dropWeight: 3,
  },
  wall_pass: {
    id: 'wall_pass',
    name: 'Wall Pass',
    summary: 'Walk through soft blocks.',
    rarity: 'rare',
    dropWeight: 2,
  },
  heart_armor: {
    id: 'heart_armor',
    name: 'Heart',
    summary: 'Absorbs one blast (does not stack).',
    rarity: 'uncommon',
    dropWeight: 4,
  },
  invincible_vest: {
    id: 'invincible_vest',
    name: 'Invincibility Vest',
    summary: '6 s immune to blasts and Skulls.',
    rarity: 'rare',
    dropWeight: 1.5,
  },
  skull_curse: {
    id: 'skull_curse',
    name: 'Skull',
    summary: 'A random 8 s curse; touch someone to pass it on.',
    rarity: 'hazard',
    dropWeight: 5,
  },
};

/** Catalog order (matches the sprite sheet). */
export const POWERUP_TYPES: readonly PowerUpType[] = [
  'bomb_up',
  'fire_up',
  'full_fire',
  'speed_up',
  'slow_down',
  'bomb_kick',
  'power_glove',
  'boxing_glove',
  'remote_control',
  'pierce_bomb',
  'line_bomb',
  'bomb_pass',
  'wall_pass',
  'heart_armor',
  'invincible_vest',
  'skull_curse',
];

/** Power-ups that are on/off abilities (shown as icons in the HUD) rather than stat bumps. */
export const ABILITY_POWERUPS: readonly PowerUpType[] = [
  'bomb_kick',
  'power_glove',
  'boxing_glove',
  'remote_control',
  'pierce_bomb',
  'line_bomb',
  'bomb_pass',
  'wall_pass',
  'heart_armor',
  'invincible_vest',
];

const DROP_TABLE: readonly (readonly [PowerUpType, number])[] = POWERUP_TYPES.map((t) => [
  t,
  POWERUPS[t].dropWeight,
]);

/** A weighted random drop, limited to `pool` when given (Campaign stages and free-play unlocks). */
export function rollPowerUp(holder: { rngState: number }, pool?: readonly PowerUpType[]): PowerUpType {
  if (!pool) return weightedPick(holder, DROP_TABLE);
  const table = DROP_TABLE.filter(([t]) => pool.includes(t));
  return weightedPick(holder, table.length > 0 ? table : DROP_TABLE);
}

export const CURSE_TYPES: readonly CurseType[] = [
  'no_bomb',
  'auto_bomb',
  'hyper_speed',
  'snail',
  'mini_blast',
  'reverse',
  'short_fuse',
  'swap',
];

export const CURSES: Record<CurseType, { id: CurseType; name: string; summary: string }> = {
  no_bomb: { id: 'no_bomb', name: 'No Bombs', summary: 'Bombs disabled.' },
  auto_bomb: { id: 'auto_bomb', name: 'Auto Bomb', summary: 'Drops bombs nonstop while moving.' },
  hyper_speed: { id: 'hyper_speed', name: 'Hyper Speed', summary: 'Locked to 6.0 tiles/s.' },
  snail: { id: 'snail', name: 'Snail', summary: 'Locked to 1.8 tiles/s.' },
  mini_blast: { id: 'mini_blast', name: 'Mini Blast', summary: 'Blast range forced to 1.' },
  reverse: { id: 'reverse', name: 'Reverse', summary: 'D-pad inverted.' },
  short_fuse: { id: 'short_fuse', name: 'Short Fuse', summary: 'Bombs explode in 0.85 s.' },
  swap: { id: 'swap', name: 'Swap', summary: 'Instantly trade places with a random rival.' },
};

export function emptyPowers(): Record<PowerUpType, boolean> {
  return Object.fromEntries(POWERUP_TYPES.map((t) => [t, false])) as Record<PowerUpType, boolean>;
}

/** Applies one permanent pickup to the bomber's stats (clamped to the character's caps). */
function applyStat(b: Bomber, type: PowerUpType, spec: CharacterSpec): void {
  switch (type) {
    case 'bomb_up':
      b.maxBombs = Math.min(spec.maxBombs, b.maxBombs + 1);
      break;
    case 'fire_up':
      b.range = Math.min(spec.maxRange, b.range + 1);
      break;
    case 'full_fire':
      b.range = spec.maxRange;
      break;
    case 'speed_up':
      b.speed = Math.min(spec.maxSpeed, round2(b.speed + SPEED_STEP));
      break;
    case 'slow_down':
      b.speed = Math.max(MIN_SPEED, round2(b.speed - SPEED_STEP));
      break;
    case 'remote_control':
      b.powers.remote_control = true;
      b.powers.pierce_bomb = false;
      b.bombKind = 'remote';
      break;
    case 'pierce_bomb':
      b.powers.pierce_bomb = true;
      b.powers.remote_control = false;
      b.bombKind = 'pierce';
      break;
    case 'invincible_vest':
    case 'skull_curse':
      break;
    default:
      b.powers[type] = true;
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Rebuilds speed, bombs, range, bomb kind and abilities from the character's start plus every pickup in
 * `collected`, in order. Used after a pickup is lost (Coin Rush KO, Heart used) so stats stay consistent.
 */
export function recomputeStats(b: Bomber, spec: CharacterSpec): void {
  const vest = b.powers.invincible_vest;
  b.powers = emptyPowers();
  b.powers.invincible_vest = vest;
  b.speed = spec.baseSpeed;
  b.maxSpeed = spec.maxSpeed;
  b.capBombs = spec.maxBombs;
  b.capRange = spec.maxRange;
  b.maxBombs = spec.startBombs;
  b.range = spec.startRange;
  b.fuseSec = spec.fuseSec;
  b.bombKind = 'standard';
  for (const p of spec.startingPowers) applyStat(b, p, spec);
  for (const p of b.collected) applyStat(b, p, spec);
}

/** Gives a pickup's effect to a bomber. Skulls apply a random curse instead (unless the vest is on). */
export function applyPowerUp(state: GameState, b: Bomber, type: PowerUpType, spec: CharacterSpec): void {
  if (type === 'skull_curse') {
    const pool = state.config.cursePool?.length ? state.config.cursePool : CURSE_TYPES;
    if (b.vestTimer <= 0) applyCurse(state, b, pick(state, pool), spec);
    return;
  }
  if (type === 'invincible_vest') {
    b.vestTimer = VEST_SEC;
    b.powers.invincible_vest = true;
    return;
  }
  b.collected.push(type);
  applyStat(b, type, spec);
}

/** Removes one collected pickup of `type` (the latest) and rebuilds stats. */
export function revokePowerUp(b: Bomber, type: PowerUpType, spec: CharacterSpec): void {
  const i = b.collected.lastIndexOf(type);
  if (i < 0) return;
  b.collected.splice(i, 1);
  recomputeStats(b, spec);
}

export function applyCurse(state: GameState, b: Bomber, type: CurseType, spec: CharacterSpec): void {
  state.events.push({ type: 'curse_applied', bomberId: b.id, curse: type });
  if (type === 'swap') {
    b.curse = null;
    const others = state.bombers.filter((o) => o.alive && o.id !== b.id);
    if (others.length === 0) return;
    const other = others[randomInt(state, others.length)];
    const [x, y] = [b.x, b.y];
    b.x = other.x;
    b.y = other.y;
    other.x = x;
    other.y = y;
    b.prevX = b.x;
    b.prevY = b.y;
    other.prevX = other.x;
    other.prevY = other.y;
    b.iceSpeed = 0;
    other.iceSpeed = 0;
    state.events.push({ type: 'swap', aId: b.id, bId: other.id });
    return;
  }
  b.curse = {
    type,
    timer: CURSE_SEC * spec.curseDurationMult,
    lockTimer: CURSE_TRANSFER_LOCK_SEC,
  };
}

/** Movement speed after curses. */
export function effectiveSpeed(b: Bomber): number {
  if (b.curse?.type === 'hyper_speed') return HYPER_SPEED;
  if (b.curse?.type === 'snail') return SNAIL_SPEED;
  return b.speed;
}

export function effectiveRange(b: Bomber): number {
  return b.curse?.type === 'mini_blast' ? 1 : b.range;
}

export function effectiveFuse(b: Bomber): number {
  return b.curse?.type === 'short_fuse' ? SHORT_FUSE : b.fuseSec;
}

export const canDropBombs = (b: Bomber) => b.curse?.type !== 'no_bomb';
