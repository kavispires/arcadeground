/**
 * The procedural backdrops of the 10 boss rooms (spec §8–§9), one per arena and per final-boss phase. No DOM
 * here, so the template script can paint them too. A drop-in image in `assets/arenas/` replaces one.
 */
import {
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  arenaFloorY,
  FLOOR_Y,
  HEADROOM,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WORLD_HEIGHT,
} from '../engine/constants';

/** Logical height of the top band the battle HUD covers. */
const HUD_BAND = 30;
/** Rooms are painted in world coordinates; the 4:3 view starts this far above the playfield. */
const TOP = -HEADROOM;

import type { ArenaId } from '../engine/types';
import { type Ctx2D, heartPath, shade, starPath } from './proceduralFallback';

type Palette = { skyTop: string; skyBottom: string; floor: string; floorEdge: string; wall: string };

const PALETTES: Record<ArenaId, Palette> = {
  power_plant: {
    skyTop: '#0b1430',
    skyBottom: '#1e3a8a',
    floor: '#4b5563',
    floorEdge: '#facc15',
    wall: '#1e293b',
  },
  stadium: {
    skyTop: '#38bdf8',
    skyBottom: '#bae6fd',
    floor: '#16a34a',
    floorEdge: '#f8fafc',
    wall: '#1d4ed8',
  },
  dungeon: {
    skyTop: '#111827',
    skyBottom: '#374151',
    floor: '#115e59',
    floorEdge: '#5eead4',
    wall: '#4b5563',
  },
  concert: {
    skyTop: '#020617',
    skyBottom: '#14532d',
    floor: '#3f2a1d',
    floorEdge: '#a3e635',
    wall: '#111827',
  },
  conservatory: {
    skyTop: '#7c2d12',
    skyBottom: '#fdba74',
    floor: '#78350f',
    floorEdge: '#fb923c',
    wall: '#3f2a1d',
  },
  beach: { skyTop: '#0ea5e9', skyBottom: '#fef9c3', floor: '#fde68a', floorEdge: '#f59e0b', wall: '#d97706' },
  vault: { skyTop: '#2e1065', skyBottom: '#6d28d9', floor: '#4c1d95', floorEdge: '#facc15', wall: '#1e1b4b' },
  studio: {
    skyTop: '#fef2f2',
    skyBottom: '#fecaca',
    floor: '#d6a26b',
    floorEdge: '#ef4444',
    wall: '#f8fafc',
  },
  cafe: { skyTop: '#422006', skyBottom: '#a16207', floor: '#7f1d1d', floorEdge: '#facc15', wall: '#713f12' },
  chaos_castle: {
    skyTop: '#020617',
    skyBottom: '#312e81',
    floor: '#6b7280',
    floorEdge: '#9ca3af',
    wall: '#1f2937',
  },
};

/** Final boss arena shifts: stone bridge, twilight, high tide, storm-red, rainbow highway. */
const FINAL_SKIES: [string, string][] = [
  ['#020617', '#312e81'],
  ['#1e1b4b', '#be185d'],
  ['#0c4a6e', '#0e7490'],
  ['#450a0a', '#991b1b'],
  ['#020617', '#4c1d95'],
];

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sky(ctx: Ctx2D, top: string, bottom: string): void {
  const g = ctx.createLinearGradient(0, TOP, 0, FLOOR_Y);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, TOP, VIEW_WIDTH, WORLD_HEIGHT - TOP);
}

function stars(ctx: Ctx2D, seed: number, count: number, maxY = FLOOR_Y - 40): void {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`;
    ctx.fillRect(r() * VIEW_WIDTH, TOP + r() * (maxY - TOP), r() < 0.15 ? 2 : 1, r() < 0.15 ? 2 : 1);
  }
}

function floorBand(ctx: Ctx2D, p: Palette): void {
  ctx.fillStyle = p.floor;
  ctx.fillRect(0, FLOOR_Y, VIEW_WIDTH, WORLD_HEIGHT - FLOOR_Y);
  ctx.fillStyle = p.floorEdge;
  ctx.fillRect(0, FLOOR_Y, VIEW_WIDTH, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, FLOOR_Y + 2, VIEW_WIDTH, 2);
}

function walls(ctx: Ctx2D, p: Palette): void {
  ctx.fillStyle = p.wall;
  ctx.fillRect(0, TOP, ARENA_LEFT, WORLD_HEIGHT - TOP);
  ctx.fillRect(ARENA_RIGHT, TOP, VIEW_WIDTH - ARENA_RIGHT, WORLD_HEIGHT - TOP);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(ARENA_LEFT - 2, TOP, 2, WORLD_HEIGHT - TOP);
  ctx.fillRect(ARENA_RIGHT, TOP, 2, WORLD_HEIGHT - TOP);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, TOP, VIEW_WIDTH, HUD_BAND);
}

function palm(ctx: Ctx2D, x: number, h: number): void {
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, FLOOR_Y);
  ctx.quadraticCurveTo(x + 10, FLOOR_Y - h / 2, x + 4, FLOOR_Y - h);
  ctx.stroke();
  ctx.fillStyle = '#15803d';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI + (i / 4) * Math.PI;
    ctx.beginPath();
    ctx.ellipse(x + 4 + Math.cos(a) * 14, FLOOR_Y - h + Math.sin(a) * 6 + 4, 16, 4, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function box(ctx: Ctx2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 2, y + 2, w - 4, 2);
}

/** Paints the static parts of a room. */
export function paintBackdrop(ctx: Ctx2D, arena: ArenaId, variant: number): void {
  const p = PALETTES[arena];
  const r = rng(arena.length * 977 + variant * 31);
  if (arena === 'chaos_castle') {
    const [top, bottom] = FINAL_SKIES[variant] ?? FINAL_SKIES[0];
    sky(ctx, top, bottom);
    stars(ctx, 9, variant === 2 ? 20 : 90);
    if (variant === 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(40 + i * 80, 50 + r() * 30, 50, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Castle silhouettes.
    ctx.fillStyle = shade(bottom, -0.55);
    for (const [x, w, h] of [
      [30, 50, 90],
      [400, 60, 110],
      [200, 30, 60],
    ]) {
      ctx.fillRect(x, FLOOR_Y - h, w, h);
      for (let i = 0; i < w; i += 10) ctx.fillRect(x + i, FLOOR_Y - h - 6, 6, 6);
    }
    // Lava below the bridge.
    const g = ctx.createLinearGradient(0, FLOOR_Y, 0, WORLD_HEIGHT);
    g.addColorStop(0, '#f97316');
    g.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = g;
    ctx.fillRect(0, FLOOR_Y + 10, VIEW_WIDTH, WORLD_HEIGHT);
    if (variant === 4) {
      const colors = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
      colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, FLOOR_Y + i * 1.7, VIEW_WIDTH, 2);
      });
    } else {
      ctx.fillStyle = p.floor;
      ctx.fillRect(0, FLOOR_Y, VIEW_WIDTH, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (let x = 0; x < VIEW_WIDTH; x += 16) ctx.fillRect(x, FLOOR_Y, 1, 10);
      ctx.fillStyle = p.floorEdge;
      ctx.fillRect(0, FLOOR_Y, VIEW_WIDTH, 2);
    }
    walls(ctx, p);
    return;
  }

  sky(ctx, p.skyTop, p.skyBottom);
  switch (arena) {
    case 'power_plant': {
      ctx.fillStyle = '#334155';
      for (let x = 40; x < VIEW_WIDTH; x += 90) ctx.fillRect(x, TOP, 10, FLOOR_Y - TOP);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      for (const y of [-20, 60])
        for (let x = 40; x < VIEW_WIDTH; x += 90) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 90, y + 80);
          ctx.moveTo(x + 90, y);
          ctx.lineTo(x, y + 80);
          ctx.stroke();
        }
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        const x = 30 + i * 70 + r() * 20;
        ctx.beginPath();
        ctx.moveTo(x, TOP + HUD_BAND);
        ctx.bezierCurveTo(x + 10, 80, x - 10, 100, x + 4, 110 + r() * 40);
        ctx.stroke();
      }
      floorBand(ctx, p);
      ctx.fillStyle = '#facc15';
      for (let x = 0; x < VIEW_WIDTH; x += 24) ctx.fillRect(x, FLOOR_Y + 8, 12, 3);
      break;
    }
    case 'stadium': {
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, -2, VIEW_WIDTH, 162);
      const crowd = ['#f87171', '#fde047', '#f8fafc', '#60a5fa', '#34d399', '#fb923c'];
      for (let y = 4; y < 156; y += 9)
        for (let x = 4; x < VIEW_WIDTH; x += 8) {
          ctx.fillStyle = crowd[Math.floor(r() * crowd.length)];
          ctx.beginPath();
          ctx.arc(x + (y % 2) * 4, y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, 160, VIEW_WIDTH, FLOOR_Y - 160);
      for (let x = 0; x < VIEW_WIDTH; x += 40) {
        ctx.fillStyle = (x / 40) % 2 ? '#16a34a' : '#15803d';
        ctx.fillRect(x, 160, 40, FLOOR_Y - 160);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(VIEW_WIDTH / 2, 160);
      ctx.lineTo(VIEW_WIDTH / 2, FLOOR_Y);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(VIEW_WIDTH / 2, 205, 40, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      floorBand(ctx, p);
      break;
    }
    case 'dungeon': {
      for (let y = -84; y < FLOOR_Y; y += 14)
        for (let x = Math.abs(y / 14) % 2 ? -14 : 0; x < VIEW_WIDTH; x += 28) {
          ctx.fillStyle = shade('#4b5563', (r() - 0.5) * 0.25);
          ctx.fillRect(x + 1, y + 1, 26, 12);
        }
      ctx.fillStyle = 'rgba(17,24,39,0.45)';
      ctx.fillRect(0, TOP, VIEW_WIDTH, FLOOR_Y - TOP);
      for (const x of [70, 410]) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x - 2, 110, 4, 16);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.ellipse(x, 104, 5, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      floorBand(ctx, p);
      ctx.strokeStyle = 'rgba(94,234,212,0.5)';
      ctx.lineWidth = 1;
      for (let x = 0; x < VIEW_WIDTH; x += 18) {
        for (let y = FLOOR_Y + 6; y < WORLD_HEIGHT; y += 10) {
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            ctx.lineTo(x + ((y / 10) % 2) * 9 + Math.cos(a) * 5, y + Math.sin(a) * 5);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      break;
    }
    case 'concert': {
      for (const x of [ARENA_LEFT + 4, ARENA_RIGHT - 52])
        for (let y = FLOOR_Y - 34; y > 20; y -= 34) {
          box(ctx, x, y, 48, 32, '#18181b');
          ctx.strokeStyle = '#52525b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x + 24, y + 16, 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      ctx.strokeStyle = 'rgba(163,230,53,0.25)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 60 + i * 6);
        ctx.lineTo(VIEW_WIDTH, 60 + i * 6);
        ctx.stroke();
      }
      floorBand(ctx, p);
      break;
    }
    case 'conservatory': {
      ctx.strokeStyle = 'rgba(63,42,29,0.8)';
      ctx.lineWidth = 3;
      for (let x = 0; x <= VIEW_WIDTH; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, FLOOR_Y);
        ctx.lineTo(x, -10);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(VIEW_WIDTH / 2, -70, VIEW_WIDTH, -10);
      ctx.stroke();
      const leaves = ['#ea580c', '#b45309', '#facc15', '#7c2d12'];
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = leaves[i % 4];
        ctx.beginPath();
        ctx.ellipse(r() * VIEW_WIDTH, 150 + r() * 80, 6, 3, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Cauldron.
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.ellipse(VIEW_WIDTH / 2, FLOOR_Y - 14, 26, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.ellipse(VIEW_WIDTH / 2, FLOOR_Y - 26, 22, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      floorBand(ctx, p);
      break;
    }
    case 'beach': {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(390, 70, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(254,240,138,0.25)';
      ctx.beginPath();
      ctx.arc(390, 70, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(0, 180, VIEW_WIDTH, 30);
      ctx.fillStyle = '#5eead4';
      for (let x = 0; x < VIEW_WIDTH; x += 30) ctx.fillRect(x + r() * 10, 186 + r() * 18, 14, 2);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, 210, VIEW_WIDTH, FLOOR_Y - 210);
      palm(ctx, 50, 120);
      palm(ctx, 430, 100);
      floorBand(ctx, p);
      break;
    }
    case 'vault': {
      ctx.fillStyle = 'rgba(250,204,21,0.12)';
      for (let x = 0; x < VIEW_WIDTH; x += 24)
        for (let y = -56; y < FLOOR_Y; y += 24) {
          starPath(ctx, x + 12, y + 12, 3);
          ctx.fill();
        }
      const boxes = ['#a855f7', '#f472b6', '#facc15', '#60a5fa', '#34d399', '#fb923c'];
      for (let i = 0; i < 40; i++) {
        const w = 14 + r() * 16;
        const h = 10 + r() * 12;
        box(ctx, r() * (VIEW_WIDTH - w), FLOOR_Y - h - r() * 60, w, h, boxes[i % boxes.length]);
      }
      floorBand(ctx, p);
      break;
    }
    case 'studio': {
      for (let x = 50; x < VIEW_WIDTH - 50; x += 100) {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(x, 70, 80, 130);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, 70, 80, 130);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x + 14, 190);
        ctx.lineTo(x + 50, 80);
        ctx.stroke();
      }
      floorBand(ctx, p);
      ctx.strokeStyle = 'rgba(120,53,15,0.4)';
      ctx.lineWidth = 1;
      for (let x = 0; x < VIEW_WIDTH; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, FLOOR_Y + 3);
        ctx.lineTo(x, WORLD_HEIGHT);
        ctx.stroke();
      }
      break;
    }
    case 'cafe': {
      for (let x = 0; x < VIEW_WIDTH; x += 40) {
        const g = ctx.createLinearGradient(x, 0, x + 40, 0);
        g.addColorStop(0, '#a16207');
        g.addColorStop(0.5, '#facc15');
        g.addColorStop(1, '#a16207');
        ctx.fillStyle = g;
        ctx.fillRect(x, TOP + HUD_BAND, 40, FLOOR_Y - TOP - HUD_BAND);
      }
      ctx.fillStyle = 'rgba(66,32,6,0.45)';
      ctx.fillRect(0, TOP + HUD_BAND, VIEW_WIDTH, FLOOR_Y - TOP - HUD_BAND);
      for (const x of [80, 400]) {
        ctx.fillStyle = '#f8fafc';
        heartPath(ctx, x, 120, 10);
        ctx.fill();
      }
      floorBand(ctx, p);
      break;
    }
  }
  walls(ctx, p);
}

export const ARENA_IDS: readonly ArenaId[] = [
  'power_plant',
  'stadium',
  'dungeon',
  'concert',
  'conservatory',
  'beach',
  'vault',
  'studio',
  'cafe',
  'chaos_castle',
];

/**
 * Fills the 4:3 view's headroom (screen y 0..HEADROOM) with a darkened mirror of the room's top band, so an older
 * 16:9 drop-in image (painted for the 480x270 playfield) reaches the top of the screen. `res` is the canvas'
 * pixels per logical pixel; the image must already be drawn at y = HEADROOM.
 */
export function mirrorHeadroom(ctx: Ctx2D, res: number): void {
  const { width } = ctx.canvas;
  const h = HEADROOM * res;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(0, h);
  ctx.scale(1, -1);
  ctx.drawImage(ctx.canvas, 0, h, width, h, 0, 0, width, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, h);
  ctx.restore();
}

/** Paints the procedural room for the whole 4:3 view (headroom included) at `res` pixels per logical pixel. */
export function paintStageBackdrop(ctx: Ctx2D, arena: ArenaId, variant: number, res: number): void {
  // Rooms are drawn floored at FLOOR_Y; a raised arena floor repaints the room lifted on top (the bottom edge keeps the first copy).
  const lift = FLOOR_Y - arenaFloorY(arena);
  for (const dy of lift > 0 ? [0, -lift] : [0]) {
    ctx.save();
    ctx.scale(res, res);
    ctx.translate(0, HEADROOM + dy);
    paintBackdrop(ctx, arena, variant);
    ctx.restore();
  }
}

/** Drop-in backdrops are 960 x 720 (2x the 4:3 480 x 360 view). */
export const ARENA_TEMPLATE_WIDTH = VIEW_WIDTH * 2;
export const ARENA_TEMPLATE_HEIGHT = VIEW_HEIGHT * 2;

export function arenaTemplatePath(arena: ArenaId, variant: number): string {
  return arena === 'chaos_castle'
    ? `arenas/_template/${arena}_${variant + 1}_template.png`
    : `arenas/_template/${arena}_template.png`;
}

/**
 * A backdrop guide for the 4:3 view: the procedural room plus the floor line, the side walls the fighters can't
 * pass, the ceiling, the headroom above the playfield and the band the HUD covers. Painted at 2x.
 */
export function paintArenaTemplate(ctx: Ctx2D, arena: ArenaId, variant: number): void {
  paintStageBackdrop(ctx, arena, variant, 2);
  ctx.save();
  ctx.scale(2, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, HUD_BAND);
  ctx.translate(0, HEADROOM);
  const floor = arenaFloorY(arena);
  ctx.strokeStyle = '#ff0000';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(0, floor + 0.5);
  ctx.lineTo(VIEW_WIDTH, floor + 0.5);
  ctx.moveTo(ARENA_LEFT + 0.5, -HEADROOM);
  ctx.lineTo(ARENA_LEFT + 0.5, WORLD_HEIGHT);
  ctx.moveTo(ARENA_RIGHT + 0.5, -HEADROOM);
  ctx.lineTo(ARENA_RIGHT + 0.5, WORLD_HEIGHT);
  ctx.moveTo(0, ARENA_TOP + 0.5);
  ctx.lineTo(VIEW_WIDTH, ARENA_TOP + 0.5);
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(0, 0.5);
  ctx.lineTo(VIEW_WIDTH, 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 7px sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('HUD (covered)', 4, 4 - HEADROOM);
  ctx.fillText(
    'headroom: open sky above the playfield (bosses and jumps can reach it)',
    ARENA_LEFT + 4,
    HUD_BAND + 4 - HEADROOM,
  );
  ctx.fillText('playfield top', ARENA_LEFT + 4, 3);
  ctx.fillText('ceiling', ARENA_LEFT + 4, ARENA_TOP + 2);
  ctx.fillText('floor: feet stand on this line', ARENA_LEFT + 4, floor + 2);
  ctx.fillText('wall', 2, floor - 12);
  ctx.fillText('wall', ARENA_RIGHT + 2, floor - 12);
  ctx.restore();
}
