import { WORLD_SIZE } from '../engine/constants';
import { RACERS } from '../engine/racers';
import type { Track } from '../engine/tracks';
import type { RaceState } from '../engine/types';

export const MINIMAP_SIZE = 128;

const outlines = new Map<string, HTMLCanvasElement>();

/** The course outline (main loop plus branches), drawn once per course from the spline samples. */
function outline(track: Track): HTMLCanvasElement {
  const cached = outlines.get(track.def.id);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = MINIMAP_SIZE;
  canvas.height = MINIMAP_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const k = MINIMAP_SIZE / WORLD_SIZE;
  const strokeRun = (start: number, count: number, closed: boolean) => {
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const x = track.sx[start + i] * k;
      const y = track.sy[start + i] * k;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (closed) ctx.closePath();
    ctx.stroke();
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [width, color] of [
    [9, 'rgba(0,0,0,0.7)'],
    [5, track.def.palette.isRainbow ? '#e9d5ff' : '#f8fafc'],
  ] as const) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    strokeRun(0, track.count, true);
    for (const b of track.branches) strokeRun(b.start, b.count, false);
  }
  // Start / finish line.
  const x = track.sx[0] * k;
  const y = track.sy[0] * k;
  const nx = -track.ty[0];
  const ny = track.tx[0];
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - nx * 5, y - ny * 5);
  ctx.lineTo(x + nx * 5, y + ny * 5);
  ctx.stroke();
  outlines.set(track.def.id, canvas);
  return canvas;
}

/** Outline plus one dot per kart (player on top, track rival with a gold ring). */
export function drawMinimap(ctx: CanvasRenderingContext2D, state: RaceState, track: Track): void {
  ctx.clearRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);
  ctx.drawImage(outline(track), 0, 0);
  const k = MINIMAP_SIZE / WORLD_SIZE;
  const karts = [...state.karts].sort((a, b) => Number(a.isHuman) - Number(b.isHuman));
  for (const kart of karts) {
    const r = kart.isHuman ? 4.5 : kart.isBoss ? 5 : 3.5;
    ctx.beginPath();
    ctx.arc(kart.x * k, kart.y * k, r, 0, Math.PI * 2);
    ctx.fillStyle = RACERS[kart.racerId].primaryColor;
    ctx.fill();
    ctx.lineWidth = kart.isRival || kart.isBoss ? 2 : 1.5;
    ctx.strokeStyle = kart.isHuman ? '#ef4444' : kart.isRival || kart.isBoss ? '#facc15' : '#111';
    ctx.stroke();
  }
}
