/** Stage geometry: board placement, the side status panels and fitting the 4:3 cabinet into a box. */
import {
  BOARD_HEIGHT,
  BOARD_OFFSET_X,
  BOARD_OFFSET_Y,
  BOARD_WIDTH,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  TILE_SIZE,
} from '../engine/constants';
import type { BomberId } from '../engine/types';

export { STAGE_HEIGHT, STAGE_WIDTH };

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const BOARD_RECT: Rect = { x: BOARD_OFFSET_X, y: BOARD_OFFSET_Y, w: BOARD_WIDTH, h: BOARD_HEIGHT };

/** Tile-space point (1.5 = column 1 center) to stage pixels. */
export function toStage(tx: number, ty: number): { x: number; y: number } {
  return { x: BOARD_OFFSET_X + tx * TILE_SIZE, y: BOARD_OFFSET_Y + ty * TILE_SIZE };
}

const PANEL_W = BOARD_OFFSET_X;
const CARD_GAP = 8;
const CARD_H = (STAGE_HEIGHT - BOARD_OFFSET_Y * 2 - CARD_GAP) / 2;

/**
 * Each bomber's status card sits in the side column next to its spawn corner: P1 top-left, CPU 3
 * bottom-left, CPU 2 top-right, CPU 1 bottom-right.
 */
export const CARD_RECTS: Record<BomberId, Rect> = {
  p1: { x: 0, y: BOARD_OFFSET_Y, w: PANEL_W, h: CARD_H },
  cpu3: { x: 0, y: BOARD_OFFSET_Y + CARD_H + CARD_GAP, w: PANEL_W, h: CARD_H },
  cpu2: { x: STAGE_WIDTH - PANEL_W, y: BOARD_OFFSET_Y, w: PANEL_W, h: CARD_H },
  cpu1: { x: STAGE_WIDTH - PANEL_W, y: BOARD_OFFSET_Y + CARD_H + CARD_GAP, w: PANEL_W, h: CARD_H },
};

/** The round clock tab, centered over the top border. */
export const TIMER_RECT: Rect = { x: STAGE_WIDTH / 2 - 34, y: 0, w: 68, h: 22 };

/** Largest stage size that fits `width × height` at 4:3, in CSS pixels (whole pixels). */
export function fitStage(width: number, height: number): { width: number; height: number; scale: number } {
  const scale = Math.max(0.1, Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT));
  const w = Math.floor(STAGE_WIDTH * scale);
  return { width: w, height: Math.floor((w * STAGE_HEIGHT) / STAGE_WIDTH), scale: w / STAGE_WIDTH };
}

/** Formats whole seconds as m:ss. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
