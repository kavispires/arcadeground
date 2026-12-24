/**
 * Two parallax horizon layers per course theme, painted once into wrap-around strips and scrolled with the
 * camera angle. Everything is procedural so new themes only need a painter here.
 */
import { HORIZON_Y, VIEW_WIDTH } from '../engine/constants';
import type { TrackDefinition, TrackTheme } from '../engine/types';
import { hash2 } from './color';
import type { Ctx2D } from './proceduralFallback';

/** Near layer pixels per full turn (matches the floor's rotation at FOCAL_LEN 200). */
const NEAR_W = 1536;
const FAR_W = 768;

export type SkyLayers = { base: HTMLCanvasElement; far: HTMLCanvasElement; near: HTMLCanvasElement };

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d') as Ctx2D];
}

/** Calls `draw` at x and at x - width so shapes straddling the seam tile cleanly. */
function wrapped(width: number, x: number, draw: (x: number) => void): void {
  draw(x);
  draw(x - width);
  draw(x + width);
}

function hills(
  ctx: Ctx2D,
  w: number,
  base: number,
  amp: number,
  period: number,
  seed: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  for (let x = 0; x <= w; x += 4) {
    const t = (x / w) * Math.PI * 2;
    const y =
      base - amp * (0.55 + 0.3 * Math.sin(t * period + seed) + 0.15 * Math.sin(t * period * 2.7 + seed * 3));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, HORIZON_Y);
  ctx.closePath();
  ctx.fill();
}

function stars(ctx: Ctx2D, w: number, h: number, count: number, seed: number, color = '#ffffff') {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = hash2(i, seed) * w;
    const y = hash2(seed, i) * h;
    ctx.globalAlpha = 0.4 + hash2(i, i + seed) * 0.6;
    ctx.fillRect(x | 0, y | 0, 1, 1);
  }
  ctx.globalAlpha = 1;
}

function clouds(ctx: Ctx2D, w: number, y: number, count: number, seed: number, color: string) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = hash2(i, seed + 7) * w;
    const cy = y + hash2(seed, i + 3) * 18;
    const s = 6 + hash2(i, seed) * 8;
    wrapped(w, x, (cx) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, s * 2, s * 0.7, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - s, cy + 2, s, s * 0.6, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + s, cy + 1, s * 1.2, s * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function buildings(ctx: Ctx2D, w: number, seed: number, color: string, windows: string, maxH: number) {
  let x = 0;
  let i = 0;
  while (x < w) {
    const bw = 14 + Math.floor(hash2(i, seed) * 22);
    const bh = 12 + Math.floor(hash2(seed, i) * maxH);
    ctx.fillStyle = color;
    ctx.fillRect(x, HORIZON_Y - bh, bw - 2, bh);
    ctx.fillStyle = windows;
    for (let wy = HORIZON_Y - bh + 4; wy < HORIZON_Y - 4; wy += 6) {
      for (let wx = x + 3; wx < x + bw - 5; wx += 5) {
        if (hash2(wx, wy + seed) < 0.55) ctx.fillRect(wx, wy, 2, 2);
      }
    }
    x += bw;
    i++;
  }
}

function trees(ctx: Ctx2D, w: number, count: number, seed: number, color: string, snow?: string) {
  for (let i = 0; i < count; i++) {
    const x = hash2(i, seed) * w;
    const h = 14 + hash2(seed, i) * 14;
    wrapped(w, x, (cx) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, HORIZON_Y - h);
      ctx.lineTo(cx + h * 0.35, HORIZON_Y);
      ctx.lineTo(cx - h * 0.35, HORIZON_Y);
      ctx.closePath();
      ctx.fill();
      if (snow) {
        ctx.fillStyle = snow;
        ctx.beginPath();
        ctx.moveTo(cx, HORIZON_Y - h);
        ctx.lineTo(cx + h * 0.12, HORIZON_Y - h * 0.65);
        ctx.lineTo(cx - h * 0.12, HORIZON_Y - h * 0.65);
        ctx.closePath();
        ctx.fill();
      }
    });
  }
}

function towers(ctx: Ctx2D, w: number, seed: number, color: string, roof: string) {
  for (let i = 0; i < 9; i++) {
    const x = (i / 9) * w + hash2(i, seed) * 40;
    const h = 26 + hash2(seed, i) * 22;
    const tw = 12 + hash2(i, i) * 8;
    wrapped(w, x, (cx) => {
      ctx.fillStyle = color;
      ctx.fillRect(cx - tw / 2, HORIZON_Y - h, tw, h);
      ctx.fillRect(cx + tw / 2, HORIZON_Y - h * 0.55, 30, h * 0.55);
      for (let b = 0; b < 30; b += 6) ctx.fillRect(cx + tw / 2 + b, HORIZON_Y - h * 0.55 - 3, 3, 3);
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(cx - tw / 2 - 2, HORIZON_Y - h);
      ctx.lineTo(cx, HORIZON_Y - h - 14);
      ctx.lineTo(cx + tw / 2 + 2, HORIZON_Y - h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(cx - 1, HORIZON_Y - h + 8, 2, 4);
    });
  }
}

function crystals(ctx: Ctx2D, w: number, count: number, seed: number, color: string, glow: string) {
  for (let i = 0; i < count; i++) {
    const x = hash2(i, seed) * w;
    const h = 12 + hash2(seed, i) * 26;
    wrapped(w, x, (cx) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, HORIZON_Y - h);
      ctx.lineTo(cx + 5, HORIZON_Y - h * 0.6);
      ctx.lineTo(cx + 4, HORIZON_Y);
      ctx.lineTo(cx - 4, HORIZON_Y);
      ctx.lineTo(cx - 5, HORIZON_Y - h * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 1, HORIZON_Y - h + 4, 2, h * 0.5);
    });
  }
}

function stands(ctx: Ctx2D, w: number, a: string, b: string) {
  for (let x = 0; x < w; x += 48) {
    ctx.fillStyle = a;
    ctx.fillRect(x, HORIZON_Y - 22, 46, 22);
    ctx.fillStyle = b;
    for (let r = 0; r < 4; r++) ctx.fillRect(x, HORIZON_Y - 20 + r * 5, 46, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x + 20, HORIZON_Y - 34, 2, 12);
    ctx.fillStyle = hash2(x, 1) < 0.5 ? a : b;
    ctx.fillRect(x + 22, HORIZON_Y - 34, 8, 5);
  }
}

function paintFar(ctx: Ctx2D, theme: TrackTheme, def: TrackDefinition): void {
  const p = def.palette;
  const w = FAR_W;
  switch (theme) {
    case 'rift':
    case 'prism':
    case 'storm':
      break;
    default:
      hills(ctx, w, HORIZON_Y - 4, 26, 3, def.id.length, p.horizonFar);
  }
  switch (theme) {
    case 'pitch':
    case 'garden':
    case 'circuit':
      clouds(ctx, w, 14, 7, 3, 'rgba(255,255,255,0.85)');
      break;
    case 'cafe':
      clouds(ctx, w, 18, 5, 9, 'rgba(255,237,213,0.7)');
      break;
    case 'storm':
      clouds(ctx, w, 6, 12, 4, 'rgba(30,41,59,0.9)');
      hills(ctx, w, HORIZON_Y, 18, 5, 2, p.horizonFar);
      break;
    case 'keep':
      stars(ctx, w, 60, 50, 5);
      break;
    case 'frost':
      hills(ctx, w, HORIZON_Y - 8, 46, 5, 1, p.horizonFar);
      clouds(ctx, w, 10, 4, 2, 'rgba(255,255,255,0.7)');
      break;
    case 'rift':
    case 'prism':
      stars(ctx, w, HORIZON_Y, 140, 11);
      ctx.fillStyle = 'rgba(167,139,250,0.25)';
      ctx.beginPath();
      ctx.ellipse(w * 0.3, 40, 120, 18, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(244,114,182,0.2)';
      ctx.beginPath();
      ctx.ellipse(w * 0.75, 30, 90, 14, 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'cinder':
      ctx.fillStyle = 'rgba(249,115,22,0.35)';
      ctx.fillRect(0, HORIZON_Y - 30, w, 30);
      break;
  }
}

function paintNear(ctx: Ctx2D, theme: TrackTheme, def: TrackDefinition): void {
  const p = def.palette;
  const w = NEAR_W;
  switch (theme) {
    case 'pitch':
      stands(ctx, w, p.horizonNear, '#f8fafc');
      break;
    case 'garden':
      hills(ctx, w, HORIZON_Y, 14, 9, 4, p.horizonNear);
      trees(ctx, w, 30, 3, '#365314');
      for (let i = 0; i < 24; i++) {
        const x = hash2(i, 77) * w;
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(x, HORIZON_Y - 18, 2, 18);
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(x + 1, HORIZON_Y - 20, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'cafe':
      buildings(ctx, w, 5, p.horizonNear, '#fde68a', 30);
      break;
    case 'circuit':
      buildings(ctx, w, 8, p.horizonNear, '#22d3ee', 38);
      break;
    case 'storm':
      hills(ctx, w, HORIZON_Y, 10, 12, 9, p.horizonNear);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const x = hash2(i, 31) * w;
        ctx.beginPath();
        ctx.moveTo(x, 4);
        ctx.lineTo(x - 6, 24);
        ctx.lineTo(x + 3, 26);
        ctx.lineTo(x - 4, 50);
        ctx.stroke();
      }
      break;
    case 'keep':
      towers(ctx, w, 4, p.horizonNear, '#7f1d1d');
      break;
    case 'frost':
      trees(ctx, w, 46, 6, p.horizonNear, '#f8fafc');
      break;
    case 'rift':
      crystals(ctx, w, 26, 8, p.horizonNear, '#c4b5fd');
      break;
    case 'cinder':
      hills(ctx, w, HORIZON_Y, 30, 2, 6, p.horizonNear);
      ctx.fillStyle = '#f97316';
      for (let i = 0; i < 2; i++) {
        const x = (i + 0.3) * (w / 2);
        ctx.beginPath();
        ctx.moveTo(x - 40, HORIZON_Y);
        ctx.lineTo(x - 8, HORIZON_Y - 44);
        ctx.lineTo(x + 8, HORIZON_Y - 44);
        ctx.lineTo(x + 40, HORIZON_Y);
        ctx.closePath();
        ctx.fillStyle = p.horizonNear;
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.fillRect(x - 8, HORIZON_Y - 46, 16, 4);
        ctx.fillRect(x - 2, HORIZON_Y - 42, 4, 30);
      }
      break;
    case 'prism':
      for (let i = 0; i < 6; i++) {
        const x = (i / 6) * w + 40;
        ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#8b5cf6'].forEach((c, j) => {
          ctx.strokeStyle = c;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, HORIZON_Y + 6, 40 - j * 3, Math.PI, 0);
          ctx.stroke();
        });
      }
      break;
  }
}

const cache = new Map<string, SkyLayers>();

export function skyLayers(def: TrackDefinition): SkyLayers {
  let layers = cache.get(def.id);
  if (layers) return layers;
  const [base, b] = canvas(VIEW_WIDTH, HORIZON_Y);
  const g = b.createLinearGradient(0, 0, 0, HORIZON_Y);
  g.addColorStop(0, def.palette.skyTop);
  g.addColorStop(1, def.palette.skyBottom);
  b.fillStyle = g;
  b.fillRect(0, 0, VIEW_WIDTH, HORIZON_Y);
  const [far, f] = canvas(FAR_W, HORIZON_Y);
  paintFar(f, def.theme, def);
  const [near, n] = canvas(NEAR_W, HORIZON_Y);
  paintNear(n, def.theme, def);
  layers = { base, far, near };
  cache.set(def.id, layers);
  return layers;
}

function drawStrip(ctx: Ctx2D, strip: HTMLCanvasElement, angle: number): void {
  const w = strip.width;
  let off = ((angle / (Math.PI * 2)) * w) % w;
  if (off < 0) off += w;
  const x = -Math.round(off);
  ctx.drawImage(strip, x, 0);
  if (x + w < VIEW_WIDTH) ctx.drawImage(strip, x + w, 0);
}

/** Paints the sky band; `angle` is the camera heading. */
export function drawSky(ctx: Ctx2D, layers: SkyLayers, angle: number): void {
  ctx.drawImage(layers.base, 0, 0);
  drawStrip(ctx, layers.far, angle);
  drawStrip(ctx, layers.near, angle);
}
