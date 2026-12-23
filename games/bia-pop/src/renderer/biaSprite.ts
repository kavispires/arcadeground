import type { GamePhase, Player } from '../engine/types';
import { BIA_CELL, BIA_COLUMNS, BIA_DRAW_SIZE, biaFrame } from './biaSheet';

const SHEET_URL = Object.values(
  import.meta.glob('../../assets/bia/sheet.png', { eager: true, query: '?url', import: 'default' }),
)[0] as string | undefined;

let sheet: HTMLImageElement | null = null;
if (SHEET_URL && typeof Image !== 'undefined') {
  const image = new Image();
  image.src = SHEET_URL;
  image.onload = () => {
    sheet = image;
  };
}

/**
 * Draws Bia from the sprite sheet with her feet at (x, y), mirrored when she faces left. Returns false
 * while there is no sheet yet, so the caller can draw the vector placeholder instead.
 */
export function drawBiaSprite(
  ctx: CanvasRenderingContext2D,
  player: Player,
  phase: GamePhase,
  x: number,
  y: number,
  time: number,
): boolean {
  if (!sheet) return false;
  const index = biaFrame(player, phase, y, time);
  const sx = (index % BIA_COLUMNS) * BIA_CELL;
  const sy = Math.floor(index / BIA_COLUMNS) * BIA_CELL;
  ctx.save();
  if (player.invulnTimer > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.translate(Math.round(x), Math.round(y));
  if (player.facing < 0) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(
    sheet,
    sx,
    sy,
    BIA_CELL,
    BIA_CELL,
    -BIA_DRAW_SIZE / 2,
    -BIA_DRAW_SIZE,
    BIA_DRAW_SIZE,
    BIA_DRAW_SIZE,
  );
  ctx.restore();
  return true;
}
