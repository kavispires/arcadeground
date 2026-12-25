/** Grid layouts and frame names of the replaceable sprite sheets (spec §9). No DOM here. */
import type { SeatIndex, SeatOccupant, SeatPose } from '../engine/types';

/** The balls & FX sheet uses 128 × 128 cells on a #FF00FF chroma background. */
export const CELL = 128;
/** Character sheets use 256 × 256 cells. */
export const CHAR_CELL = 256;
/** Seated Josistas rest on this line of each character cell (front / back: the seat; side: stool and shoes). */
export const SEAT_Y = 248;

/** The 8 seated poses, in reading order: front view, then side view, then the back view's first six. */
export const SEAT_POSES: readonly SeatPose[] = [
  'bob_1',
  'bob_2',
  'pass_right',
  'pass_left',
  'lift',
  'hands_up',
  'oops',
  'cheer',
];

/** The balls & FX sheet, 512 × 512 (4 × 4), in reading order. */
export const BALL_FX_FRAMES = [
  'ball_bia',
  'ball_drica',
  'ball_flaviane',
  'ball_didigo',
  'ball_kavis',
  'ball_marcelo',
  'ball_maris',
  'ball_astephanie',
  'ball_mariana',
  'ball_kafla_rainbow',
  'ball_rookie',
  'shadow_circle',
  'chalk_puff',
  'impact_spark',
  'ref_flag',
  'whistle_star',
] as const;
export type BallFxFrame = (typeof BALL_FX_FRAMES)[number];

export type SheetKey = { kind: 'character'; id: SeatOccupant } | { kind: 'balls_fx' };

/**
 * Character sheet: 1024 × 1536 (4 × 6). Rows 1–2 are the front view (North; South when it turns to the camera),
 * rows 3–4 the same poses in side view facing right (West as drawn, mirrored for East), rows 5–6 the back view
 * (South, facing into the table) of the first six poses, then the UI `portrait` bust and a spare cell the game
 * doesn't use. Balls & FX: 512 × 512.
 */
export const SHEET_LAYOUTS = {
  character: { cols: 4, rows: 6, cell: CHAR_CELL },
  balls_fx: { cols: 4, rows: 4, cell: CELL },
} as const;

/** The first side-view frame of a character sheet. */
export const SIDE_OFFSET = SEAT_POSES.length;
/** The first back-view frame of a character sheet. */
export const BACK_OFFSET = 2 * SEAT_POSES.length;
/** Poses drawn in the back view; South turns to the camera (front view) for the others. */
export const BACK_POSES: readonly SeatPose[] = SEAT_POSES.slice(0, 6);
/** Row 6, cell 3: a front-facing head-and-shoulders bust for the menus (not seated). */
export const PORTRAIT_INDEX = BACK_OFFSET + BACK_POSES.length;
/** Row 6, cell 4: spare, not used by the game (it once held a `collect` pose). */
export const SPARE_INDEX = PORTRAIT_INDEX + 1;
/**
 * Where the game draws a colour ball South just collected (centre and radius, in 256-px cell coordinates),
 * between the raised fists of its front `cheer` frame.
 */
export const COLLECT_BALL_ANCHOR = { x: 128, y: 28, r: 16 } as const;

export function sheetSize(kind: SheetKey['kind']): { width: number; height: number } {
  const layout = SHEET_LAYOUTS[kind];
  return { width: layout.cols * layout.cell, height: layout.rows * layout.cell };
}

/** Which views a character sheet holds; older formats lack the later rows. */
export interface CharacterViews {
  side: boolean;
  back: boolean;
  /** The `portrait` cell (a 1024 × 1536 sheet may leave it empty). */
  portrait: boolean;
}

/**
 * A custom character sheet's format, from its size: the full 1024 × 1536 (`full`), the earlier 1024 × 1024 front +
 * side sheet (`front_side`) or the original 512 × 256 front-only sheet with 128 px cells (`legacy`).
 */
export type CharacterSheetFormat = 'full' | 'front_side' | 'legacy';

export function characterSheetFormat(width: number, height: number): CharacterSheetFormat {
  if (width === height * 2) return 'legacy';
  if (width === height) return 'front_side';
  return 'full';
}

/** Views and the number of 256 px rows a format fills once scaled to the 1024-wide sheet. */
export function characterFormatInfo(format: CharacterSheetFormat): { views: CharacterViews; rows: number } {
  if (format === 'legacy') return { views: { side: false, back: false, portrait: false }, rows: 2 };
  if (format === 'front_side') return { views: { side: true, back: false, portrait: false }, rows: 4 };
  return { views: { side: true, back: true, portrait: true }, rows: 6 };
}

/**
 * Which character frame a seat draws, and whether to mirror it. South sits with its back to the camera and
 * turns around (front view) for `oops` and `cheer`; North uses the front view; West the side view as drawn and
 * East mirrored. Sheets missing a view fall back to the front view (West mirrored when there is no side view).
 */
export function seatFrame(
  seat: SeatIndex,
  pose: SeatPose,
  views: CharacterViews,
): { index: number; mirror: boolean } {
  const front = poseIndex(pose);
  if (seat === 0 && views.back && BACK_POSES.includes(pose))
    return { index: BACK_OFFSET + front, mirror: false };
  if (seat === 0 || seat === 2) return { index: front, mirror: false };
  if (!views.side) return { index: front, mirror: seat === 3 };
  return { index: SIDE_OFFSET + front, mirror: seat === 1 };
}

/** Path under `games/josistas/assets/` where an artist drops the finished sheet. */
export function sheetPath(key: SheetKey): string {
  return key.kind === 'character' ? `characters/${key.id}/sheet.png` : 'objects/balls_fx.png';
}

export function sheetName(key: SheetKey): string {
  return key.kind === 'character' ? `character:${key.id}` : 'balls_fx';
}

/** Cell (column, row) of a frame. */
export function frameCell(kind: SheetKey['kind'], index: number): { col: number; row: number } {
  const cols = SHEET_LAYOUTS[kind].cols;
  return { col: index % cols, row: Math.floor(index / cols) };
}

/** The frame a menu portrait shows: the `portrait` bust, or else a front pose cropped from the sheet. */
export function portraitFrame(views: CharacterViews, fallback: SeatPose = 'bob_1'): number {
  return views.portrait ? PORTRAIT_INDEX : poseIndex(fallback);
}

export function poseIndex(pose: SeatPose): number {
  return SEAT_POSES.indexOf(pose);
}

export function ballFrame(skin: SeatOccupant): BallFxFrame {
  if (skin === 'rookie') return 'ball_rookie';
  if (skin === 'kafladidristemarmaris') return 'ball_kafla_rainbow';
  return `ball_${skin}`;
}

export function ballFxIndex(frame: BallFxFrame): number {
  return BALL_FX_FRAMES.indexOf(frame);
}
