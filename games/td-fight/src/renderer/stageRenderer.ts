import { FLOOR_Y, STAGE_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { random, randomRange } from '../engine/prng';
import type { StageId } from '../engine/types';

type Ctx = CanvasRenderingContext2D;

const HORIZON_Y = 220;
const PARALLAX = [0.15, 0.35, 0.65, 1] as const;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  glow?: string;
}

interface StageArt {
  sky: [string, string, string];
  floor: [string, string];
  stripe: string;
  layers: Rect[][];
  extras: (ctx: Ctx, cameraX: number, frame: number) => void;
}

/** Layer span wide enough to cover the view at its parallax factor. */
function spanFor(factor: number): number {
  return VIEW_WIDTH + (STAGE_WIDTH - VIEW_WIDTH) * factor + 40;
}

function skyline(
  seed: number,
  factor: number,
  baseY: number,
  minH: number,
  maxH: number,
  colors: string[],
): Rect[] {
  const holder = { rngState: seed };
  const rects: Rect[] = [];
  let x = -20;
  const span = spanFor(factor);
  while (x < span) {
    const w = randomRange(holder, 24, 60);
    const h = randomRange(holder, minH, maxH);
    rects.push({ x, y: baseY - h, w, h, color: colors[Math.floor(random(holder) * colors.length)] });
    x += w + randomRange(holder, 0, 10);
  }
  return rects;
}

function windows(rects: Rect[], seed: number, color: string, density: number): Rect[] {
  const holder = { rngState: seed };
  const out: Rect[] = [];
  for (const r of rects) {
    for (let y = r.y + 6; y < r.y + r.h - 8; y += 9) {
      for (let x = r.x + 5; x < r.x + r.w - 6; x += 8) {
        if (random(holder) < density) out.push({ x, y, w: 3, h: 4, color, glow: color });
      }
    }
  }
  return out;
}

function buildStage(id: StageId): StageArt {
  switch (id) {
    case 'backyard': {
      const hills = skyline(11, 0.15, 170, 20, 50, ['#7c5a8c', '#8a6292']);
      const trees = skyline(12, 0.35, 190, 30, 70, ['#3f5a3a', '#4b6a40', '#36502f']);
      const fence: Rect[] = [];
      for (let x = 0; x < spanFor(0.65); x += 14)
        fence.push({ x, y: 168, w: 12, h: 52, color: x % 28 ? '#b4794a' : '#a86d40' });
      return {
        sky: ['#f59e0b', '#f97368', '#7c3aed'],
        floor: ['#5f9b45', '#4f8a3a'],
        stripe: '#c4a47a',
        layers: [hills, trees, fence, []],
        extras: (ctx, cam, frame) => {
          // Sun, string lights and a grill.
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(360 - cam * 0.05, 120, 26, 0, Math.PI * 2);
          ctx.fill();
          const off = cam * 0.65;
          ctx.strokeStyle = '#2b1d14';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let x = -off; x < VIEW_WIDTH + 40; x += 60) {
            ctx.moveTo(x, 150);
            ctx.quadraticCurveTo(x + 30, 166, x + 60, 150);
          }
          ctx.stroke();
          for (let x = -off + 6; x < VIEW_WIDTH + 40; x += 12) {
            const sag = Math.sin((((x + off) % 60) / 60) * Math.PI) * 11;
            const on = (Math.floor((x + off) / 12) + Math.floor(frame / 20)) % 3 !== 0;
            ctx.fillStyle = on
              ? ['#fde047', '#f472b6', '#67e8f9'][Math.floor((x + off) / 12) % 3]
              : '#5b4636';
            ctx.beginPath();
            ctx.arc(x, 151 + sag, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          const gx = 620 - cam;
          ctx.fillStyle = '#1f1f23';
          ctx.fillRect(gx, 196, 34, 14);
          ctx.fillRect(gx + 4, 210, 3, 18);
          ctx.fillRect(gx + 27, 210, 3, 18);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          for (let i = 0; i < 3; i++) {
            const t = ((frame + i * 25) % 75) / 75;
            ctx.beginPath();
            ctx.arc(gx + 17 + Math.sin(t * 6 + i) * 4, 192 - t * 40, 3 + t * 4, 0, Math.PI * 2);
            ctx.fill();
          }
        },
      };
    }
    case 'rooftop': {
      const far = skyline(21, 0.15, 190, 40, 110, ['#1e1b4b', '#24205a', '#2e1065']);
      const mid = skyline(22, 0.35, 200, 30, 80, ['#312e81', '#3b0764', '#1e3a8a']);
      return {
        sky: ['#0f0a2e', '#4c1d95', '#db2777'],
        floor: ['#4b5563', '#3f4753'],
        stripe: '#64748b',
        layers: [far, [...mid, ...windows(mid, 23, '#fbbf24', 0.25)], [], []],
        extras: (ctx, cam, frame) => {
          const off = cam * 0.65;
          const flicker = Math.floor(frame / 8) % 9 !== 0;
          ctx.fillStyle = '#111827';
          ctx.fillRect(120 - off, 140, 120, 54);
          ctx.fillStyle = flicker ? '#f472b6' : '#7e2252';
          ctx.font = 'bold 22px "Avenir Next Condensed", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('ARCADE', 180 - off, 168);
          ctx.fillStyle = '#22d3ee';
          ctx.font = 'bold 11px "Avenir Next", sans-serif';
          ctx.fillText('★ INSERT COIN ★', 180 - off, 186);
          ctx.fillStyle = '#374151';
          for (const vx of [420, 520, 640]) {
            ctx.fillRect(vx - off, 196, 22, 24);
            ctx.fillStyle = '#4b5563';
            ctx.fillRect(vx - 3 - off, 192, 28, 5);
            ctx.fillStyle = '#374151';
          }
        },
      };
    }
    case 'boardwalk': {
      const palms = skyline(31, 0.65, 220, 50, 90, ['#1f1b2e']);
      return {
        sky: ['#fb923c', '#f472b6', '#6d28d9'],
        floor: ['#a16207', '#92570a'],
        stripe: '#6b3d0a',
        layers: [[], [], [], []],
        extras: (ctx, cam, frame) => {
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(240 - cam * 0.05, 176, 34, Math.PI, 0);
          ctx.fill();
          // Ocean.
          ctx.fillStyle = '#1e3a8a';
          ctx.fillRect(0, 176, VIEW_WIDTH, 44);
          ctx.strokeStyle = 'rgba(253, 230, 138, 0.6)';
          ctx.lineWidth = 1.2;
          for (let row = 0; row < 5; row++) {
            ctx.beginPath();
            const y = 182 + row * 8;
            for (let x = 0; x <= VIEW_WIDTH; x += 8) {
              const yy = y + Math.sin((x + cam * (0.2 + row * 0.1)) / 14 + frame / 20 + row) * 1.5;
              if (x === 0) ctx.moveTo(x, yy);
              else ctx.lineTo(x, yy);
            }
            ctx.stroke();
          }
          // Ferris wheel.
          const fx = 380 - cam * 0.35;
          ctx.strokeStyle = '#312e81';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(fx, 120, 46, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + frame / 240;
            ctx.beginPath();
            ctx.moveTo(fx, 120);
            ctx.lineTo(fx + Math.cos(a) * 46, 120 + Math.sin(a) * 46);
            ctx.stroke();
            ctx.fillStyle = ['#f472b6', '#facc15', '#22d3ee'][i % 3];
            ctx.fillRect(fx + Math.cos(a) * 46 - 4, 120 + Math.sin(a) * 46, 8, 7);
          }
          ctx.beginPath();
          ctx.moveTo(fx - 30, 178);
          ctx.lineTo(fx, 120);
          ctx.lineTo(fx + 30, 178);
          ctx.stroke();
          // Palm silhouettes.
          const off = cam * 0.65;
          for (const p of palms.filter((_, i) => i % 3 === 0)) {
            const x = p.x - off;
            ctx.strokeStyle = '#1f1b2e';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(x, 222);
            ctx.quadraticCurveTo(x + 8, 222 - p.h / 2, x + 4, p.y);
            ctx.stroke();
            ctx.fillStyle = '#1f1b2e';
            for (let k = 0; k < 5; k++) {
              const a = -Math.PI / 2 + (k - 2) * 0.6;
              ctx.beginPath();
              ctx.ellipse(x + 4 + Math.cos(a) * 14, p.y + Math.sin(a) * 6 + 4, 16, 4, a, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
      };
    }
    case 'downtown': {
      const far = skyline(41, 0.15, 180, 40, 100, ['#334155', '#3b4252']);
      const shops = skyline(42, 0.65, 220, 70, 100, ['#7f1d1d', '#92400e', '#78350f', '#7c2d12']);
      return {
        sky: ['#1e293b', '#475569', '#94a3b8'],
        floor: ['#3f3f46', '#36363c'],
        stripe: '#facc15',
        layers: [
          far,
          windows(far, 43, '#fef3c7', 0.2),
          [...shops, ...windows(shops, 44, '#fde68a', 0.12)],
          [],
        ],
        extras: (ctx, cam, frame) => {
          const off = cam;
          // Parked cars on the curb line.
          for (const [x, color] of [
            [90, '#2563eb'],
            [470, '#dc2626'],
            [700, '#16a34a'],
          ] as const) {
            const cx = x - off * 0.65;
            ctx.fillStyle = color;
            ctx.fillRect(cx, 204, 56, 14);
            ctx.fillRect(cx + 10, 194, 34, 11);
            ctx.fillStyle = '#93c5fd';
            ctx.fillRect(cx + 14, 196, 12, 7);
            ctx.fillRect(cx + 29, 196, 12, 7);
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.arc(cx + 12, 219, 5, 0, Math.PI * 2);
            ctx.arc(cx + 44, 219, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          // Flickering street lamp.
          const lx = 400 - off;
          ctx.fillStyle = '#1f2937';
          ctx.fillRect(lx, 120, 4, 110);
          ctx.fillRect(lx - 14, 118, 18, 4);
          const on = frame % 97 > 6 && frame % 97 < 90;
          if (on) {
            const g = ctx.createRadialGradient(lx - 12, 124, 2, lx - 12, 160, 70);
            g.addColorStop(0, 'rgba(253, 230, 138, 0.55)');
            g.addColorStop(1, 'rgba(253, 230, 138, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(lx - 18, 124);
            ctx.lineTo(lx - 60, 236);
            ctx.lineTo(lx + 36, 236);
            ctx.lineTo(lx - 6, 124);
            ctx.fill();
          }
          ctx.fillStyle = on ? '#fef08a' : '#57534e';
          ctx.fillRect(lx - 16, 121, 10, 5);
        },
      };
    }
    case 'cosmic': {
      const holder = { rngState: 51 };
      const pillars: Rect[] = [];
      for (let i = 0; i < 9; i++) {
        pillars.push({
          x: randomRange(holder, 0, spanFor(0.35)),
          y: randomRange(holder, 40, 150),
          w: randomRange(holder, 10, 26),
          h: randomRange(holder, 30, 80),
          color: ['#6d28d9', '#4338ca', '#a21caf'][i % 3],
          glow: '#c084fc',
        });
      }
      const stars: Rect[] = [];
      for (let i = 0; i < 70; i++) {
        stars.push({
          x: randomRange(holder, 0, spanFor(0.15)),
          y: randomRange(holder, 0, 200),
          w: 1.5,
          h: 1.5,
          color: '#e0e7ff',
        });
      }
      return {
        sky: ['#030014', '#1e1b4b', '#3b0764'],
        floor: ['#1e1b4b', '#4c1d95'],
        stripe: '#a855f7',
        layers: [stars, pillars, [], []],
        extras: (ctx, cam, frame) => {
          const pulse = 0.18 + Math.sin(frame / 30) * 0.08;
          const g = ctx.createRadialGradient(240 - cam * 0.2, 200, 10, 240 - cam * 0.2, 200, 160);
          g.addColorStop(0, `rgba(216, 180, 254, ${pulse})`);
          g.addColorStop(1, 'rgba(216, 180, 254, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
        },
      };
    }
  }
}

const cache = new Map<StageId, StageArt>();

function art(id: StageId): StageArt {
  let found = cache.get(id);
  if (!found) {
    found = buildStage(id);
    cache.set(id, found);
  }
  return found;
}

function drawFloor(ctx: Ctx, a: StageArt, cameraX: number, stageId: StageId, frame: number): void {
  const top = HORIZON_Y;
  const bottom = VIEW_HEIGHT;
  const center = VIEW_WIDTH / 2;
  // Bands from far to near.
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    const y0 = top + ((bottom - top) * i) / bands;
    const y1 = top + ((bottom - top) * (i + 1)) / bands;
    ctx.fillStyle = a.floor[i % 2];
    ctx.fillRect(0, y0, VIEW_WIDTH, y1 - y0 + 0.5);
  }
  // Converging stripes: world x maps to screen with a scale that grows toward the viewer.
  const project = (worldX: number, scale: number) => center + (worldX - cameraX - center) * scale;
  ctx.strokeStyle = a.stripe;
  ctx.globalAlpha = stageId === 'downtown' ? 0.5 : 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let wx = -400; wx <= STAGE_WIDTH + 400; wx += 40) {
    ctx.moveTo(project(wx, 0.9), top);
    ctx.lineTo(project(wx, 1.45), bottom);
  }
  ctx.stroke();
  if (stageId === 'cosmic') {
    // Pulsing checkerboard.
    ctx.globalAlpha = 0.18 + 0.1 * Math.sin(frame / 20);
    ctx.fillStyle = '#c084fc';
    for (let row = 0; row < bands; row++) {
      const y0 = top + ((bottom - top) * row) / bands;
      const y1 = top + ((bottom - top) * (row + 1)) / bands;
      const s0 = 0.9 + 0.55 * (row / bands);
      const s1 = 0.9 + 0.55 * ((row + 1) / bands);
      for (let wx = -400 + (row % 2) * 40; wx <= STAGE_WIDTH + 400; wx += 80) {
        ctx.beginPath();
        ctx.moveTo(project(wx, s0), y0);
        ctx.lineTo(project(wx + 40, s0), y0);
        ctx.lineTo(project(wx + 40, s1), y1);
        ctx.lineTo(project(wx, s1), y1);
        ctx.fill();
      }
    }
  }
  if (stageId === 'downtown') {
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#facc15';
    for (let wx = -400; wx <= STAGE_WIDTH + 400; wx += 70) {
      ctx.fillRect(project(wx, 1.2), 254, 26, 2);
    }
  }
  ctx.globalAlpha = 1;
  // Soft horizon shade.
  const g = ctx.createLinearGradient(0, top, 0, top + 14);
  g.addColorStop(0, 'rgba(0,0,0,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, VIEW_WIDTH, 14);
}

/** Draws the full background (sky, 4 parallax layers, floor) for the given camera. */
export function drawStage(ctx: Ctx, stageId: StageId, cameraX: number, frame: number): void {
  const a = art(stageId);
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  sky.addColorStop(0, a.sky[2]);
  sky.addColorStop(0.6, a.sky[1]);
  sky.addColorStop(1, a.sky[0]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, HORIZON_Y);

  a.layers.forEach((layer, index) => {
    const off = cameraX * PARALLAX[index];
    for (const r of layer) {
      const x = r.x - off;
      if (x + r.w < -2 || x > VIEW_WIDTH + 2) continue;
      if (r.glow) {
        ctx.shadowColor = r.glow;
        ctx.shadowBlur = 6;
      }
      ctx.fillStyle = r.color;
      ctx.fillRect(x, r.y, r.w, r.h);
      ctx.shadowBlur = 0;
    }
  });
  a.extras(ctx, cameraX, frame);
  drawFloor(ctx, a, cameraX, stageId, frame);
}

/** Ground shadow that shrinks as the caster rises. */
export function drawShadow(ctx: Ctx, screenX: number, height: number, width = 26): void {
  const k = Math.max(0.35, 1 - height / 160);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * k})`;
  ctx.beginPath();
  ctx.ellipse(screenX, FLOOR_Y + 1, width * k, 5 * k, 0, 0, Math.PI * 2);
  ctx.fill();
}
