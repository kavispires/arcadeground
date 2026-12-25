/** Grid layouts and frame names of every replaceable sprite sheet (spec §10). No DOM here. */
import type { CharacterId } from '../engine/types';

/** Hero and boss sheets are 512 x 512 (a 4 x 4 grid of 128 px cells); the items sheet is taller. */
export const CELL = 128;
export const SHEET_SIZE = 512;
export const GRID = 4;
/** Feet rest on this line of each cell (the red guide in the templates), centred on FOOT_X. */
export const FOOT_Y = 114;
export const FOOT_X = 64;

export const HERO_FRAMES = [
  'idle_1',
  'idle_2',
  'run_1',
  'run_2',
  'run_3',
  'skid',
  'duck',
  'jump_up',
  'fall_down',
  'spin_1',
  'spin_2',
  'fire_throw',
  'hurt',
  'ko',
  'victory',
  'portrait',
] as const;
export type HeroFrame = (typeof HERO_FRAMES)[number];

export const BOSS_FRAMES = [
  'idle_1',
  'idle_2',
  'move_1',
  'move_2',
  'jump_up',
  'fall_down',
  'telegraph_1',
  'telegraph_2',
  'attack_1',
  'attack_2',
  'special_pose',
  'hurt_recoil',
  'invuln_shell',
  'rage_roar',
  'defeated',
  'portrait',
] as const;
export type BossFrame = (typeof BOSS_FRAMES)[number];

/**
 * Items & FX: 4 columns, 12 rows (512 x 1536). The first four rows are the original 512 x 512 sheet, so an
 * older, shorter PNG still works: rows it doesn't cover fall back to the procedural art.
 */
export const ITEM_FRAMES = [
  // Power-ups and the ? block.
  'yakult',
  'pacoquinha',
  'q_block_1',
  'q_block_2',
  // Hero projectiles (bosses reuse several of them).
  'proj_bolt',
  'proj_soccer',
  'proj_d20',
  'proj_note',
  'brigadeiro',
  'proj_splash',
  'proj_card',
  'proj_ring',
  'proj_heart',
  'glowing_axe',
  'anger_vein',
  'steam_puff',
  'proj_star',
  'proj_mug',
  'proj_chaos',
  'coin',
  // Invincibility sparkle and boss hazards.
  'sparkle',
  'espresso',
  'slime',
  'arrow',
  'potion',
  'pumpkin',
  'coconut',
  'beach_ball',
  'stability_ball',
  'umbrella',
  'plushie',
  'mimic',
  'coin_box',
  'plushie_box',
  'soundwave',
  'chorus',
  'shockwave',
  'clown_car_cape',
  'clown_car_1',
  'clown_car_2',
  // Hit effects: spark, star, shard and ring are painted white and tinted in game.
  'fx_spark',
  'fx_star',
  'fx_shard',
  'fx_ring',
  'fx_twinkle',
  'fx_crit',
  'fx_bonus',
] as const;
export type ItemFrame = (typeof ITEM_FRAMES)[number];

/** Props: platforms and hazard zones, 4 x 5 cells (512 x 640), drawn by `propsArt.ts` when a cell is empty. */
export const PROP_FRAMES = [
  'ledge',
  'crate',
  'goal',
  'speaker',
  'stack',
  'staff',
  'book',
  'lantern',
  'reformer',
  'surfboard',
  'towel',
  'chandelier',
  'stage',
  'zone_electric',
  'zone_tremor',
  'zone_puddle',
  'zone_spotlight',
  'zone_band',
  'zone_wave',
  'zone_lava',
] as const;
export type PropFrame = (typeof PROP_FRAMES)[number];

export type SheetKind = 'hero' | 'boss' | 'items' | 'props';
export type SheetKey =
  | { kind: 'hero'; id: CharacterId }
  | { kind: 'boss'; id: CharacterId }
  | { kind: 'items' }
  | { kind: 'props' };

export const SHEET_LAYOUTS: Record<SheetKind, { cols: number; cell: number; frames: readonly string[] }> = {
  hero: { cols: GRID, cell: CELL, frames: HERO_FRAMES },
  boss: { cols: GRID, cell: CELL, frames: BOSS_FRAMES },
  items: { cols: GRID, cell: CELL, frames: ITEM_FRAMES },
  props: { cols: GRID, cell: CELL, frames: PROP_FRAMES },
};

/** Pixel size of a whole sheet: 4 columns wide, as many 128 px rows as its frames need. */
export function sheetSize(kind: SheetKind): { width: number; height: number } {
  return { width: SHEET_SIZE, height: Math.ceil(SHEET_LAYOUTS[kind].frames.length / GRID) * CELL };
}

export function frameCell(kind: SheetKind, frame: string): { col: number; row: number } {
  const index = Math.max(0, SHEET_LAYOUTS[kind].frames.indexOf(frame));
  return { col: index % GRID, row: Math.floor(index / GRID) };
}

export function sheetName(key: SheetKey): string {
  return key.kind === 'items' || key.kind === 'props' ? key.kind : `${key.kind}:${key.id}`;
}

/** Path under `games/boss-battles/assets/` where a drop-in PNG replaces the procedural sheet. */
export function sheetPath(key: SheetKey): string {
  if (key.kind === 'items') return 'items_fx/items_fx.png';
  if (key.kind === 'props') return 'props/props.png';
  return `${key.kind === 'hero' ? 'heroes' : 'bosses'}/${key.id}/sheet.png`;
}

export function templatePath(kind: SheetKind): string {
  if (kind === 'items') return 'items_fx/_template/items_fx_4x12.png';
  if (kind === 'props') return 'props/_template/props_4x5.png';
  return kind === 'hero' ? 'heroes/_template/hero_4x4.png' : 'bosses/_template/boss_4x4.png';
}
