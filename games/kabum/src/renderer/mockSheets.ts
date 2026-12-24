/** Paints full procedural sheets and the labeled artist templates. DOM-free so Node scripts can use it. */
import type { ArenaTheme, CharacterId, PowerUpType } from '../engine/types';
import { CHIBI_LOOKS, GUIDE_LOOK } from './looks';
import {
  type Ctx2D,
  drawChibiFrame,
  drawEntityFrame,
  drawFlameFxFrame,
  drawPowerupIcon,
  drawTileFrame,
} from './procedural';
import {
  type BombFrame,
  CELL,
  type CharacterFrame,
  type FlameFrame,
  FOOT_X,
  FOOT_Y,
  SHEET_LAYOUTS,
  type SheetKind,
  type TileFrame,
} from './sheets';

export function sheetSize(kind: SheetKind): { width: number; height: number } {
  const l = SHEET_LAYOUTS[kind];
  return { width: l.cols * CELL, height: l.rows * CELL };
}

function eachCell(kind: SheetKind, draw: (frame: string, ox: number, oy: number) => void): void {
  const l = SHEET_LAYOUTS[kind];
  l.frames.forEach((frame, i) => {
    draw(frame, (i % l.cols) * CELL, Math.floor(i / l.cols) * CELL);
  });
}

function inCell(ctx: Ctx2D, ox: number, oy: number, draw: () => void): void {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.beginPath();
  ctx.rect(0, 0, CELL, CELL);
  ctx.clip();
  draw();
  ctx.restore();
}

export function paintCharacterSheet(ctx: Ctx2D, id: CharacterId | 'guide'): void {
  const look = id === 'guide' ? GUIDE_LOOK : CHIBI_LOOKS[id];
  eachCell('character', (frame, ox, oy) => drawChibiFrame(ctx, look, frame as CharacterFrame, ox, oy));
}

export function paintPowerupSheet(ctx: Ctx2D): void {
  eachCell('powerups', (frame, ox, oy) =>
    inCell(ctx, ox, oy, () => drawPowerupIcon(ctx, frame as PowerUpType)),
  );
}

export function paintBombSheet(ctx: Ctx2D): void {
  eachCell('bombs', (frame, ox, oy) => drawEntityFrame(ctx, frame as BombFrame, ox, oy));
}

/** Flames take the colour they are drawn in; the neutral sheet uses orange. */
export function paintFlameSheet(ctx: Ctx2D, color = '#f97316'): void {
  eachCell('flames_fx', (frame, ox, oy) =>
    inCell(ctx, ox, oy, () => drawFlameFxFrame(ctx, frame as FlameFrame, color)),
  );
}

export function paintTileSheet(ctx: Ctx2D, theme: ArenaTheme): void {
  eachCell('tiles', (frame, ox, oy) =>
    inCell(ctx, ox, oy, () => drawTileFrame(ctx, theme, frame as TileFrame)),
  );
}

const MAGENTA = '#FF00FF';

function labelCells(ctx: Ctx2D, kind: SheetKind, onMagenta: boolean): void {
  eachCell(kind, (frame, ox, oy) => {
    const i = SHEET_LAYOUTS[kind].frames.indexOf(frame);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.strokeStyle = onMagenta ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, CELL - 1, CELL - 1);
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const text = `${i} ${frame}`;
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(2, 2, w + 6, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 5, 4);
    ctx.restore();
  });
}

/** Faded guide art over a magenta (or, for tiles, opaque) background, with cell borders and frame labels. */
export function paintTemplate(ctx: Ctx2D, kind: SheetKind, theme: ArenaTheme = 'courtyard'): void {
  const { width, height } = sheetSize(kind);
  const opaque = SHEET_LAYOUTS[kind].opaque;
  ctx.fillStyle = opaque ? '#ffffff' : MAGENTA;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalAlpha = opaque ? 0.55 : 0.5;
  if (kind === 'character') paintCharacterSheet(ctx, 'guide');
  else if (kind === 'powerups') paintPowerupSheet(ctx);
  else if (kind === 'bombs') paintBombSheet(ctx);
  else if (kind === 'flames_fx') paintFlameSheet(ctx, '#a1a1aa');
  else paintTileSheet(ctx, theme);
  ctx.restore();
  if (kind === 'character') {
    eachCell(kind, (_frame, ox, oy) => {
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ox, oy + FOOT_Y + 0.5);
      ctx.lineTo(ox + CELL, oy + FOOT_Y + 0.5);
      ctx.moveTo(ox + FOOT_X + 0.5, oy + 18);
      ctx.lineTo(ox + FOOT_X + 0.5, oy + CELL - 4);
      ctx.stroke();
    });
  }
  labelCells(ctx, kind, !opaque);
}
