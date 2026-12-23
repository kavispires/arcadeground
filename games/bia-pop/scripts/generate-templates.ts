/**
 * Writes Bia's sprite-sheet template and, if it is missing, the placeholder cover poster.
 * Run with `yarn templates:bia-pop`.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import { BIA_CELL, BIA_COLUMNS, BIA_FRAMES, BIA_ROWS } from '../src/renderer/biaSheet';

const here = dirname(fileURLToPath(import.meta.url));
const SCALE = BIA_CELL / 32;

function write(path: string, buffer: Buffer) {
  const out = resolve(here, path);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, buffer);
  console.log(`Wrote ${out}`);
}

/** A stick-figure stand-in posed for each frame, inside the 20×28 play box. */
function drawGuideFigure(ctx: SKRSContext2D, name: string, cx: number, feet: number) {
  const s = SCALE;
  ctx.strokeStyle = '#0369a1';
  ctx.fillStyle = '#0369a1';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  const head = { x: cx, y: feet - 23 * s };
  const hip = { x: cx, y: feet - 9 * s };
  const neck = { x: cx, y: feet - 18 * s };
  const lean = name === 'hit' ? -3 * s : 0;
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  ctx.beginPath();
  ctx.arc(head.x + lean, head.y, 4.5 * s, 0, Math.PI * 2);
  ctx.stroke();
  line(neck.x + lean, neck.y, hip.x, hip.y);
  const step = name.startsWith('run') ? [2, -2, -2, 2][Number(name.at(-1)) - 1] * s : 0;
  line(hip.x, hip.y, hip.x - 3 * s + step, feet);
  line(hip.x, hip.y, hip.x + 3 * s - step, feet);
  const arm = neck.y + 1 * s;
  if (name === 'shoot') {
    line(neck.x, arm, neck.x + 1 * s, feet - 30 * s);
    line(neck.x, arm, neck.x - 4 * s, arm + 5 * s);
  } else if (name.startsWith('climb') || name === 'cheer') {
    const up = name === 'climb 2' ? 1 : -1;
    line(neck.x, arm, neck.x - 5 * s, feet - (29 + up) * s);
    line(neck.x, arm, neck.x + 5 * s, feet - (29 - up) * s);
  } else if (name === 'fall') {
    line(neck.x, arm, neck.x - 7 * s, arm - 3 * s);
    line(neck.x, arm, neck.x + 7 * s, arm - 3 * s);
  } else {
    line(neck.x + lean, arm, neck.x - 5 * s + lean, arm + 6 * s);
    line(neck.x + lean, arm, neck.x + 5 * s + lean, arm + 6 * s);
  }
  // Facing arrow: every frame faces right.
  line(cx + 7 * s, feet - 26 * s, cx + 10 * s, feet - 26 * s);
  ctx.beginPath();
  ctx.moveTo(cx + 11 * s, feet - 26 * s);
  ctx.lineTo(cx + 9 * s, feet - 27.5 * s);
  ctx.lineTo(cx + 9 * s, feet - 24.5 * s);
  ctx.fill();
}

function sheetTemplate(): Buffer {
  const canvas = createCanvas(BIA_CELL * BIA_COLUMNS, BIA_CELL * BIA_ROWS);
  const ctx = canvas.getContext('2d');
  BIA_FRAMES.forEach((name, index) => {
    const x = (index % BIA_COLUMNS) * BIA_CELL;
    const y = Math.floor(index / BIA_COLUMNS) * BIA_CELL;
    ctx.fillStyle = index % 2 === Math.floor(index / BIA_COLUMNS) % 2 ? '#e0f2fe' : '#f0f9ff';
    ctx.fillRect(x, y, BIA_CELL, BIA_CELL);
    const cx = x + BIA_CELL / 2;
    const feet = y + BIA_CELL;
    // The 20×28 play box Bia should fill.
    ctx.strokeStyle = '#38bdf8';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 10 * SCALE, feet - 28 * SCALE, 20 * SCALE, 28 * SCALE);
    ctx.setLineDash([]);
    ctx.strokeStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(x, feet - 0.5);
    ctx.lineTo(x + BIA_CELL, feet - 0.5);
    ctx.stroke();
    drawGuideFigure(ctx, name, cx, feet);
    ctx.fillStyle = '#0c4a6e';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`${index} · ${name}`, x + 4, y + 13);
  });
  return canvas.toBuffer('image/png');
}

function posterPlaceholder(): Buffer {
  const size = 1024;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, '#0c4a6e');
  sky.addColorStop(0.55, '#38bdf8');
  sky.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);
  const balloons: [number, number, number, string][] = [
    [170, 260, 110, '#ef4444'],
    [820, 200, 80, '#facc15'],
    [760, 560, 130, '#22c55e'],
    [260, 640, 60, '#a78bfa'],
    [520, 820, 44, '#f97316'],
  ];
  for (const [x, y, r, color] of balloons) {
    const fill = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    fill.addColorStop(0, '#ffffff');
    fill.addColorStop(0.3, color);
    fill.addColorStop(1, '#00000066');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0c4a6e';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.font = 'italic 900 180px sans-serif';
  ctx.strokeText('Bia Pop!', size / 2, 430);
  ctx.fillText('Bia Pop!', size / 2, 430);
  ctx.font = 'bold 40px sans-serif';
  ctx.fillStyle = '#0c4a6e';
  ctx.fillText('poster coming soon', size / 2, 520);
  return canvas.toBuffer('image/jpeg', 88);
}

write('../assets/bia/_template/sheet_template.png', sheetTemplate());

const poster = '../../../public/bia-pop/poster.jpg';
if (existsSync(resolve(here, poster))) console.log('Kept the existing public/bia-pop/poster.jpg');
else write(poster, posterPlaceholder());
