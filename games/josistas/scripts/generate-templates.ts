/**
 * Writes the labeled sprite-sheet templates for Escravos de Jó National League (#FF00FF background, cell
 * grid, frame names, seat line, procedural stand-in drawn faintly; the character guide shows the front, side
 * and back views, the menu portrait, a spare cell, and the collected-ball anchor on the front cheer). Run with `yarn templates:josistas`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { type Ctx2D, paintBallFxSheet, paintCharacterSheet } from '../src/renderer/proceduralFallback';
import {
  BACK_POSES,
  BALL_FX_FRAMES,
  COLLECT_BALL_ANCHOR,
  SEAT_POSES,
  SEAT_Y,
  SHEET_LAYOUTS,
  type SheetKey,
  sheetSize,
} from '../src/renderer/sheets';

/** From behind, the character's right is screen right. */
const BACK_ARROWS: Partial<Record<string, string>> = { pass_right: ' →', pass_left: ' ←' };

const here = dirname(fileURLToPath(import.meta.url));

function write(path: string, data: Buffer): void {
  const out = resolve(here, path);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, data);
  console.log(`Wrote ${out}`);
}

function template(kind: SheetKey['kind']): Buffer {
  const { width, height } = sheetSize(kind);
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d') as unknown as Ctx2D;
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 0.35;
  if (kind === 'character') paintCharacterSheet(ctx, 'rookie');
  else paintBallFxSheet(ctx);
  ctx.globalAlpha = 1;
  const cell = SHEET_LAYOUTS[kind].cell;
  const labels: readonly string[] =
    kind === 'character'
      ? [
          ...SEAT_POSES.map((pose) => `${pose} · front`),
          ...SEAT_POSES.map((pose) => `${pose} · side, facing right`),
          ...BACK_POSES.map((pose) => `${pose} · back${BACK_ARROWS[pose] ?? ''}`),
          'portrait (bust, not seated)',
          'spare (not used)',
        ]
      : BALL_FX_FRAMES;
  ctx.font = `bold ${kind === 'character' ? 16 : 12}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  labels.forEach((label, i) => {
    const x = (i % 4) * cell;
    const y = Math.floor(i / 4) * cell;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    if (kind === 'character' && !label.startsWith('portrait') && !label.startsWith('spare')) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y + SEAT_Y + 0.5);
      ctx.lineTo(x + cell, y + SEAT_Y + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (label === 'cheer · front') {
      // The game draws a colour ball South just collected here.
      const { x: bx, y: by, r } = COLLECT_BALL_ANCHOR;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(x + bx, y + by, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = '#000';
      ctx.textAlign = 'left';
      ctx.fillText('ball (game draws it)', x + bx + r + 4, y + by - 6);
      ctx.textAlign = 'center';
      ctx.font = 'bold 16px sans-serif';
    }
    ctx.fillStyle = '#000';
    // The cheer label goes under the figure: the ball anchor sits at the top of the cell.
    ctx.fillText(label, x + cell / 2, y + (label === 'cheer · front' ? cell - 26 : 4));
  });
  return canvas.toBuffer('image/png');
}

write('../assets/characters/_template/seated_4x6.png', template('character'));
write('../assets/objects/_template/balls_fx_4x4.png', template('balls_fx'));
