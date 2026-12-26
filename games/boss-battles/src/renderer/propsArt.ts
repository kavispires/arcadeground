/**
 * Platforms and hazard zones (spec §8–§9). Each kind has a cell in the drop-in props sheet
 * (`assets/props/props.png`, 4 x 5 cells of 128 px); a cell left empty keeps the code drawing below.
 * No DOM here, so the template script can paint the sheet too.
 */
import { FLOOR_Y } from '../engine/constants';
import type { Platform, Zone } from '../engine/types';
import { type Ctx2D, roundRectPath } from './proceduralFallback';
import { CELL, GRID, PROP_FRAMES, type PropFrame } from './sheets';

type PlatformShape = Pick<Platform, 'kind' | 'x' | 'y' | 'w'>;
type ZoneShape = Pick<Zone, 'kind' | 'x' | 'y' | 'w' | 'h' | 'age' | 'warn'>;

/** Platforms that stand on the floor: their cell is stretched from the top surface down to the floor. */
export const STANDING_PLATFORMS: ReadonlySet<string> = new Set(['crate', 'goal', 'speaker', 'stack']);

/**
 * Floating platforms: the cell is drawn as a square as wide as the platform, with the walkable surface on
 * the guide line a quarter of the way down (y = 32 in the cell).
 */
export const PLATFORM_SURFACE = 0.25;

/** Where a platform's cell is drawn in the world. */
export function platformRect(pl: PlatformShape): { x: number; y: number; w: number; h: number } {
  const x = pl.x - pl.w / 2;
  if (STANDING_PLATFORMS.has(pl.kind)) return { x, y: pl.y, w: pl.w, h: FLOOR_Y - pl.y };
  return { x, y: pl.y - pl.w * PLATFORM_SURFACE, w: pl.w, h: pl.w };
}

/** Where a zone's cell is drawn in the world (floor effects hug the floor line). */
export function zoneRect(z: ZoneShape, floor = FLOOR_Y): { x: number; y: number; w: number; h: number } {
  switch (z.kind) {
    case 'puddle':
      return { x: z.x, y: floor - 5, w: z.w, h: 8 };
    case 'tremor':
      return { x: z.x, y: floor - 4, w: z.w, h: 4 };
    case 'lava':
      return { x: z.x, y: z.y, w: z.w, h: floor + 20 - z.y };
    default:
      return { x: z.x, y: z.y, w: z.w, h: z.h };
  }
}

/** Props sheet cell for a platform kind (unknown kinds use the generic ledge). */
export function platformFrame(kind: string): PropFrame {
  const frame = kind as PropFrame;
  return PROP_FRAMES.includes(frame) && !frame.startsWith('zone_') ? frame : 'ledge';
}

const PLATFORM_COLORS: Record<string, [string, string]> = {
  crate: ['#92400e', '#451a03'],
  goal: ['#f8fafc', '#94a3b8'],
  book: ['#0f766e', '#f0fdfa'],
  speaker: ['#18181b', '#a3e635'],
  staff: ['#f8fafc', '#14532d'],
  lantern: ['#ea580c', '#fde68a'],
  surfboard: ['#38bdf8', '#f8fafc'],
  towel: ['#f472b6', '#f8fafc'],
  stack: ['#a855f7', '#facc15'],
  reformer: ['#e5e7eb', '#ef4444'],
  stage: ['#7f1d1d', '#facc15'],
  chandelier: ['#facc15', '#fef9c3'],
};

/** The code drawing of a platform whose top surface spans (x .. x + w, y); standing ones reach `bottom`. */
export function paintPlatformCode(ctx: Ctx2D, pl: PlatformShape, bottom = FLOOR_Y): void {
  const [fill, accent] = PLATFORM_COLORS[pl.kind] ?? ['#6b7280', '#e5e7eb'];
  const x = pl.x - pl.w / 2;
  const y = pl.y;
  if (pl.kind === 'staff') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y + i * 2);
      ctx.lineTo(x + pl.w, y + i * 2);
      ctx.stroke();
    }
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, pl.w, 1);
    return;
  }
  if (pl.kind === 'goal') {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, pl.w, 4);
    ctx.fillRect(x, y, 3, bottom - y);
    ctx.fillRect(x + pl.w - 3, y, 3, bottom - y);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let gx = x + 6; gx < x + pl.w - 3; gx += 6) {
      ctx.beginPath();
      ctx.moveTo(gx, y + 4);
      ctx.lineTo(gx, bottom);
      ctx.stroke();
    }
    return;
  }
  if (pl.kind === 'crate' || pl.kind === 'speaker' || pl.kind === 'stack') {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, pl.w, bottom - y);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, pl.w - 2, bottom - y - 2);
    if (pl.kind === 'crate') {
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 2);
      ctx.lineTo(x + pl.w - 2, bottom - 2);
      ctx.stroke();
    } else if (pl.kind === 'speaker') {
      ctx.beginPath();
      ctx.arc(pl.x, y + (bottom - y) / 2, Math.min(10, (bottom - y) / 3), 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  roundRectPath(ctx, x, y, pl.w, 7, 3);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(x + 3, y + 2, pl.w - 6, 2);
  if (pl.kind === 'lantern') {
    ctx.fillStyle = 'rgba(253,230,138,0.5)';
    ctx.beginPath();
    ctx.arc(pl.x, y + 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The code drawing of a zone (warning outline or active effect). */
export function paintZoneCode(
  ctx: Ctx2D,
  z: ZoneShape,
  t: number,
  reducedMotion: boolean,
  floor = FLOOR_Y,
): void {
  const warning = z.age < z.warn;
  const blink = reducedMotion ? 1 : Math.floor(t * 10) % 2;
  switch (z.kind) {
    case 'electric':
      if (warning) {
        ctx.strokeStyle = blink ? '#facc15' : 'rgba(250,204,21,0.3)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(z.x, z.y, z.w, z.h);
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(250,204,21,0.55)';
        ctx.fillRect(z.x, z.y, z.w, z.h);
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = z.x; x <= z.x + z.w; x += 6)
          ctx.lineTo(x, z.y + (((x / 6) | 0) % 2 ? 0 : z.h) + (reducedMotion ? 0 : Math.sin(t * 40 + x) * 1));
        ctx.stroke();
      }
      break;
    case 'tremor':
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(z.x, floor - 2, z.w, 2);
      break;
    case 'puddle':
      ctx.fillStyle = warning ? 'rgba(120,53,15,0.4)' : 'rgba(161,98,7,0.85)';
      ctx.beginPath();
      ctx.ellipse(z.x + z.w / 2, floor - 1, z.w / 2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'spotlight': {
      ctx.fillStyle = warning ? 'rgba(254,249,195,0.12)' : 'rgba(254,249,195,0.3)';
      ctx.beginPath();
      ctx.moveTo(z.x + z.w / 2 - 6, z.y);
      ctx.lineTo(z.x + z.w / 2 + 6, z.y);
      ctx.lineTo(z.x + z.w, z.y + z.h);
      ctx.lineTo(z.x, z.y + z.h);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'band':
      ctx.strokeStyle = warning ? 'rgba(239,68,68,0.4)' : '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(z.x + z.w / 2, z.y);
      ctx.quadraticCurveTo(
        z.x + z.w / 2 + (reducedMotion ? 0 : Math.sin(t * 12) * 3),
        z.y + z.h / 2,
        z.x + z.w / 2,
        z.y + z.h,
      );
      ctx.stroke();
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(z.x, z.y - 2, z.w, 3);
      ctx.fillRect(z.x, z.y + z.h - 1, z.w, 3);
      break;
    case 'wave': {
      const g = ctx.createLinearGradient(0, z.y, 0, z.y + z.h);
      g.addColorStop(0, '#e0f2fe');
      g.addColorStop(0.3, '#22d3ee');
      g.addColorStop(1, '#0e7490');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(z.x, z.y + z.h);
      ctx.quadraticCurveTo(z.x, z.y - 6, z.x + z.w / 2, z.y);
      ctx.quadraticCurveTo(z.x + z.w, z.y + 4, z.x + z.w, z.y + z.h);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'lava': {
      const g = ctx.createLinearGradient(0, z.y, 0, floor + 20);
      g.addColorStop(0, '#fde047');
      g.addColorStop(0.4, '#f97316');
      g.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = g;
      ctx.fillRect(z.x, z.y, z.w, floor + 20 - z.y);
      ctx.fillStyle = 'rgba(253,224,71,0.7)';
      for (let i = 0; i < 4; i++) {
        const bx = z.x + ((i * 11 + (reducedMotion ? 0 : t * 9)) % z.w);
        ctx.beginPath();
        ctx.arc(bx, z.y + 2, 1.5 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
}

/** Typical world size each cell's sample is painted at (the cell stretches back to the real size in game). */
const SAMPLE_WIDTH = 56;
const STANDING_HEIGHT = 36;
const SAMPLE_ZONE = { x: 0, y: FLOOR_Y - 48, w: 64, h: 48, age: 99, warn: 0 };

/** The procedural props sheet: each platform and zone painted into its cell, as the game would show it. */
export function paintPropsSheet(ctx: Ctx2D): void {
  PROP_FRAMES.forEach((frame, i) => {
    ctx.save();
    ctx.translate((i % GRID) * CELL, Math.floor(i / GRID) * CELL);
    ctx.beginPath();
    ctx.rect(0, 0, CELL, CELL);
    ctx.clip();
    if (frame.startsWith('zone_')) {
      const z = { ...SAMPLE_ZONE, kind: frame.slice(5) as Zone['kind'] };
      const r = zoneRect(z);
      ctx.scale(CELL / r.w, CELL / r.h);
      ctx.translate(-r.x, -r.y);
      paintZoneCode(ctx, z, 0, true);
    } else {
      const standing = STANDING_PLATFORMS.has(frame);
      const pl = {
        kind: frame,
        x: SAMPLE_WIDTH / 2,
        y: standing ? 0 : SAMPLE_WIDTH * PLATFORM_SURFACE,
        w: SAMPLE_WIDTH,
      };
      ctx.scale(CELL / SAMPLE_WIDTH, CELL / (standing ? STANDING_HEIGHT : SAMPLE_WIDTH));
      paintPlatformCode(ctx, pl, STANDING_HEIGHT);
    }
    ctx.restore();
  });
}
