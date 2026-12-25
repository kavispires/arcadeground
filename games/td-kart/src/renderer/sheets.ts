/** Grid layouts and frame names of every replaceable sprite sheet (spec section 8). No DOM here. */
import type { ItemType, PropKind, RacerId, TrackId } from '../engine/types';

/** Every sheet uses 128 x 128 cells. */
export const CELL = 128;
/** Karts sit with their wheels on this line of each cell, centred on FOOT_X. */
export const FOOT_Y = 116;
export const FOOT_X = 64;
/** World units one 128 px cell spans when drawn as a billboard (a kart is ~12 units wide). */
export const KART_CELL_WORLD = 16;
export const OBJECT_CELL_WORLD = 16;

export const KART_FRAMES = [
  'rear_0',
  'rear_right_1',
  'rear_right_2',
  'side_right',
  'front_right_1',
  'front_0',
  'rear_drift_hard',
  'hop_air',
  'hit_spin_1',
  'hit_spin_2',
  'boost_lean',
  'use_item',
  'victory_1',
  'victory_2',
  'portrait_happy',
  'portrait_sad',
] as const;
export type KartFrame = (typeof KART_FRAMES)[number];

export const ITEM_FRAMES = [
  'mushroom',
  'banana',
  'green_shell',
  'red_shell',
  'star',
  'lightning',
  'feather',
  'coin',
  'pao_de_queijo',
  'rojao',
] as const satisfies readonly ItemType[];

export const OBJECT_FRAMES = [
  'item_box_1',
  'item_box_2',
  'coin_spin_1',
  'coin_spin_2',
  'soccer_ball',
  'd20_pillar',
  'coffee_cup',
  'lantern_post',
  'traffic_cone',
  'pine_tree',
  'lava_rock',
  'void_crystal',
  'dust_puff',
  'drift_spark',
  'boost_flame',
  'hit_burst',
  'flying_pao_1',
  'flying_pao_2',
  'rojao_rocket',
  'pao_blast',
] as const;
export type ObjectFrame = (typeof OBJECT_FRAMES)[number];

/** The four dog race officials, in the order of `DOGS` in `shared/dogs.tsx` (dog-1 starts the race, and so on). */
export const OFFICIAL_FRAMES = ['starter', 'wrong_way', 'rescue', 'finish_flag'] as const;
export type OfficialFrame = (typeof OFFICIAL_FRAMES)[number];
/** Officials are drawn large over the stage, so their cells are bigger than the 128 px game sprites. */
export const OFFICIAL_CELL = 256;
/** Width of the rescue official on screen, in percent of the stage width. */
export const RESCUE_OFFICIAL_WIDTH_PCT = 14;
/**
 * Where the game's fishing line leaves the rescue cell (the bottom of the drawn hook), in cell pixels.
 * The rescue dog is placed so this point sits above the middle of the stage, over the player's kart.
 */
export const RESCUE_LINE_START = { x: 211, y: 224 };

export type SheetKind = 'racer' | 'items' | 'objects' | 'officials';
export type SheetKey =
  { kind: 'racer'; id: RacerId } | { kind: 'items' } | { kind: 'objects' } | { kind: 'officials' };

export const SHEET_LAYOUTS: Record<
  SheetKind,
  { cols: number; rows: number; cell: number; frames: readonly string[] }
> = {
  racer: { cols: 4, rows: 4, cell: CELL, frames: KART_FRAMES },
  // Row 3 of the items sheet holds the two newer items and two spare cells.
  items: { cols: 4, rows: 3, cell: CELL, frames: ITEM_FRAMES },
  objects: { cols: 4, rows: 5, cell: CELL, frames: OBJECT_FRAMES },
  officials: { cols: 2, rows: 2, cell: OFFICIAL_CELL, frames: OFFICIAL_FRAMES },
};

export function sheetSize(kind: SheetKind): { width: number; height: number } {
  const l = SHEET_LAYOUTS[kind];
  return { width: l.cols * l.cell, height: l.rows * l.cell };
}

/**
 * How many whole rows of a sheet a custom PNG of `width` x `height` covers. A PNG drawn before the sheet
 * grew (e.g. a 4x2 items sheet once it became 4x3) covers fewer rows; the rest stays procedural.
 */
export function customRows(kind: SheetKind, width: number, height: number): number {
  const l = SHEET_LAYOUTS[kind];
  if (width <= 0 || height <= 0) return 0;
  const rows = Math.round((height * l.cols) / width);
  return Math.max(1, Math.min(l.rows, rows));
}

/** Path under `games/td-kart/assets/`. */
export function sheetPath(key: SheetKey): string {
  switch (key.kind) {
    case 'racer':
      return `racers/${key.id}/sheet.png`;
    case 'items':
      return 'items/items.png';
    case 'objects':
      return 'objects/objects.png';
    case 'officials':
      return 'officials/officials.png';
  }
}

export function sheetName(key: SheetKey): string {
  return key.kind === 'racer' ? `racer:${key.id}` : key.kind;
}

export function trackVisualPath(id: TrackId): string {
  return `tracks/${id}/visual.png`;
}

/** Cell (column, row) of a frame in its sheet. */
export function frameCell(kind: SheetKind, frame: string): { col: number; row: number } {
  const l = SHEET_LAYOUTS[kind];
  const i = Math.max(0, l.frames.indexOf(frame));
  return { col: i % l.cols, row: Math.floor(i / l.cols) };
}

/** Roadside prop kinds map 1:1 onto object frames. */
export const PROP_FRAME: Record<PropKind, ObjectFrame> = {
  soccer_ball: 'soccer_ball',
  d20_pillar: 'd20_pillar',
  coffee_cup: 'coffee_cup',
  lantern_post: 'lantern_post',
  traffic_cone: 'traffic_cone',
  pine_tree: 'pine_tree',
  lava_rock: 'lava_rock',
  void_crystal: 'void_crystal',
};

/**
 * Picks the kart frame for a heading relative to the camera ray (`rel`, radians: 0 = seen from behind,
 * +pi/2 = heading to the camera's right). Returns the frame and whether to mirror it.
 */
export function directionFrame(rel: number): { frame: KartFrame; flip: boolean } {
  let a = rel;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  const flip = a < 0;
  const deg = (Math.abs(a) * 180) / Math.PI;
  const frame: KartFrame =
    deg < 12
      ? 'rear_0'
      : deg < 34
        ? 'rear_right_1'
        : deg < 62
          ? 'rear_right_2'
          : deg < 115
            ? 'side_right'
            : deg < 160
              ? 'front_right_1'
              : 'front_0';
  return { frame, flip };
}
