/** Grid layouts and frame names of the replaceable sprite sheets (spec §9). No DOM here. */
import type { SeatOccupant, SeatPose } from '../engine/types';

/** Every sheet uses 128 × 128 cells on a #FF00FF chroma background. */
export const CELL = 128;
/** Seated Josistas rest their seat on this line of each cell. */
export const SEAT_Y = 124;

/** The seated sheet, 512 × 256 (4 × 2), in reading order. */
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

export const SHEET_LAYOUTS = {
  character: { cols: 4, rows: 2 },
  balls_fx: { cols: 4, rows: 4 },
} as const;

export function sheetSize(kind: SheetKey['kind']): { width: number; height: number } {
  const layout = SHEET_LAYOUTS[kind];
  return { width: layout.cols * CELL, height: layout.rows * CELL };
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
