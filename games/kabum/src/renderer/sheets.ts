/** Grid layouts and frame names of every replaceable sprite sheet (spec §4). No DOM here. */
import { POWERUP_TYPES } from '../engine/powerups';
import type { ArenaTheme, CharacterId } from '../engine/types';

/** Every sheet uses 128 × 128 cells. */
export const CELL = 128;
/** Characters stand with their feet on this line of each cell. */
export const FOOT_Y = 114;
export const FOOT_X = 64;

export const CHARACTER_FRAMES = [
  'idle_down',
  'walk_down_1',
  'walk_down_2',
  'action_down',
  'idle_up',
  'walk_up_1',
  'walk_up_2',
  'action_up',
  'idle_right',
  'walk_right_1',
  'walk_right_2',
  'action_right',
  'carry_walk',
  'stun_hurt',
  'ko_faint',
  'victory',
] as const;
export type CharacterFrame = (typeof CHARACTER_FRAMES)[number];

export const BOMB_FRAMES = [
  'bomb_std_1',
  'bomb_std_2',
  'bomb_std_3',
  'bomb_pierce_1',
  'bomb_pierce_2',
  'bomb_pierce_3',
  'bomb_remote_1',
  'bomb_remote_2',
  'bomb_remote_3',
  'crumble_1',
  'crumble_2',
  'crumble_3',
  'shield_bubble',
  'skull_floating',
  'p1_arrow',
  'drop_parachute',
] as const;
export type BombFrame = (typeof BOMB_FRAMES)[number];

export const FLAME_FRAMES = [
  'flame_center_1',
  'flame_center_2',
  'flame_center_3',
  'flame_mid_1',
  'flame_mid_2',
  'flame_mid_3',
  'flame_tip_1',
  'flame_tip_2',
  'flame_tip_3',
  'coin_bronze',
  'coin_silver',
  'coin_gold',
  'coin_bag',
  'puff_1',
  'puff_2',
  'spark_burst',
] as const;
export type FlameFrame = (typeof FLAME_FRAMES)[number];

export const TILE_FRAMES = [
  'floor_a',
  'floor_b',
  'hard_wall',
  'soft_block',
  'border_wall',
  'sudden_death_block',
  'special_tile_1',
  'special_tile_2',
] as const;
export type TileFrame = (typeof TILE_FRAMES)[number];

/** The power-up sheet follows the catalog order. */
export const POWERUP_FRAMES: readonly string[] = POWERUP_TYPES;

export type SheetKind = 'character' | 'powerups' | 'bombs' | 'flames_fx' | 'tiles';

export interface SheetLayout {
  cols: number;
  rows: number;
  frames: readonly string[];
  /** Tiles are opaque; everything else may use the #FF00FF chroma background. */
  opaque: boolean;
}

export const SHEET_LAYOUTS: Record<SheetKind, SheetLayout> = {
  character: { cols: 4, rows: 4, frames: CHARACTER_FRAMES, opaque: false },
  powerups: { cols: 4, rows: 4, frames: POWERUP_FRAMES, opaque: false },
  bombs: { cols: 4, rows: 4, frames: BOMB_FRAMES, opaque: false },
  flames_fx: { cols: 4, rows: 4, frames: FLAME_FRAMES, opaque: false },
  tiles: { cols: 4, rows: 2, frames: TILE_FRAMES, opaque: true },
};

/** One sheet the game loads: a character, the shared item/entity/FX sheets or an arena's tiles. */
export type SheetKey =
  | { kind: 'character'; id: CharacterId }
  | { kind: 'powerups' }
  | { kind: 'bombs' }
  | { kind: 'flames_fx' }
  | { kind: 'tiles'; theme: ArenaTheme };

export function sheetName(key: SheetKey): string {
  if (key.kind === 'character') return `character:${key.id}`;
  if (key.kind === 'tiles') return `tiles:${key.theme}`;
  return key.kind;
}

/** Where the sheet lives under `games/kabum/assets/`. */
export function sheetPath(key: SheetKey): string {
  switch (key.kind) {
    case 'character':
      return `characters/${key.id}/sheet.png`;
    case 'powerups':
      return 'items/powerups.png';
    case 'bombs':
      return 'entities/bombs.png';
    case 'flames_fx':
      return 'entities/flames_fx.png';
    case 'tiles':
      return `tiles/${key.theme}.png`;
  }
}

/** Top-left pixel of a frame inside its sheet. */
export function cellOrigin(kind: SheetKind, frame: string): { sx: number; sy: number } {
  const layout = SHEET_LAYOUTS[kind];
  const i = Math.max(0, layout.frames.indexOf(frame));
  return { sx: (i % layout.cols) * CELL, sy: Math.floor(i / layout.cols) * CELL };
}

/** The head crop of `idle_down` used as a portrait in the status panels and menus. */
export const PORTRAIT_CROP = { sx: 14, sy: 2, size: 100 } as const;
