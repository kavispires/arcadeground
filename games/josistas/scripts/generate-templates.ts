/**
 * Writes the labeled sprite-sheet templates for Escravos de Jó National League (#FF00FF background, cell
 * grid, frame names, seat line, procedural stand-in drawn faintly). Run with `yarn templates:josistas`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { type Ctx2D, paintBallFxSheet, paintCharacterSheet } from '../src/renderer/proceduralFallback';
import { BALL_FX_FRAMES, CELL, SEAT_POSES, SEAT_Y, type SheetKey, sheetSize } from '../src/renderer/sheets';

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
  const labels: readonly string[] = kind === 'character' ? SEAT_POSES : BALL_FX_FRAMES;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  labels.forEach((label, i) => {
    const x = (i % 4) * CELL;
    const y = Math.floor(i / 4) * CELL;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
    if (kind === 'character') {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x, y + SEAT_Y + 0.5);
      ctx.lineTo(x + CELL, y + SEAT_Y + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#000';
    ctx.fillText(label, x + CELL / 2, y + 4);
  });
  return canvas.toBuffer('image/png');
}

write('../assets/characters/_template/seated_4x2.png', template('character'));
write('../assets/objects/_template/balls_fx_4x4.png', template('balls_fx'));
