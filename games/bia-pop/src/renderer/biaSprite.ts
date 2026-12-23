import { loadedImage, loadImage } from '@shared/preload';
import type { GamePhase, Player } from '../engine/types';
import { BIA_CELL, BIA_COLUMNS, BIA_DRAW_SIZE, biaFrame } from './biaSheet';

/** Bia's outfits; each is `assets/bia/sheet-<skin>.png`. */
export const BIA_SKINS = ['dress', 'shorts'] as const;
export type BiaSkin = (typeof BIA_SKINS)[number];

const SHEET_URLS = import.meta.glob('../../assets/bia/sheet-*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export function biaSheetUrl(skin: BiaSkin): string | undefined {
  return SHEET_URLS[`../../assets/bia/sheet-${skin}.png`];
}

/** Both outfit sheets, for the loading screen to fetch before the title appears. */
export const BIA_SHEET_URLS: readonly string[] = Object.values(SHEET_URLS);

function sheetFor(skin: BiaSkin): HTMLImageElement | undefined {
  const url = biaSheetUrl(skin);
  if (!url) return undefined;
  const image = loadedImage(url);
  if (!image) loadImage(url).catch(() => undefined);
  return image;
}

/**
 * Draws Bia from her outfit's sprite sheet (or the other outfit's while it loads) with her feet at (x, y),
 * mirrored when she faces left. Returns false while there is no sheet yet, so the caller can draw the
 * vector placeholder instead.
 */
export function drawBiaSprite(
  ctx: CanvasRenderingContext2D,
  player: Player,
  phase: GamePhase,
  x: number,
  y: number,
  time: number,
  skin: BiaSkin = 'dress',
): boolean {
  const sheet = sheetFor(skin) ?? BIA_SKINS.map(sheetFor).find(Boolean);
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
