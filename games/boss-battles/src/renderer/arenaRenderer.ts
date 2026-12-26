/**
 * The 10 themed boss rooms (spec §8–§9): a cached backdrop per arena (and per final-boss phase), animated
 * touches on top, platforms, hazard zones, the tide and the Phase 5 rainbow highway. Backdrops, platforms and
 * zones use drop-in art when it's there (`assets/arenas/`, `assets/props/props.png`).
 */
import { loadedImage, loadImage } from '@shared/preload';
import {
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  FLOOR_Y,
  HEADROOM,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WORLD_HEIGHT,
} from '../engine/constants';
import type { ArenaId, BattleState, Platform, Zone } from '../engine/types';
import { mirrorHeadroom, paintStageBackdrop } from './arenaArt';
import type { Ctx2D } from './proceduralFallback';
import { paintPlatformCode, paintZoneCode, platformFrame, platformRect, zoneRect } from './propsArt';
import { CELL, frameCell, type PropFrame, SHEET_LAYOUTS } from './sheets';
import { customAssetUrl, getSpriteBank } from './spriteBank';

/** Backing resolution of cached backdrops (the main canvas renders at 2x). */
const RES = 2;

/** Drop-in backdrop paths, most specific first: the final boss can have one image per phase. */
export function arenaImagePaths(arena: ArenaId, variant: number): string[] {
  const names = arena === 'chaos_castle' ? [`${arena}_${variant + 1}`, arena] : [arena];
  return names.flatMap((n) => [`arenas/${n}.png`, `arenas/${n}.jpg`]);
}

const cache = new Map<string, HTMLCanvasElement>();
const pending = new Set<string>();

function backdrop(arena: ArenaId, variant: number): HTMLCanvasElement {
  const key = `${arena}:${variant}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = VIEW_WIDTH * RES;
  c.height = VIEW_HEIGHT * RES;
  const ctx = c.getContext('2d');
  const url = arenaImagePaths(arena, variant)
    .map(customAssetUrl)
    .find((u) => u !== undefined);
  const img = url ? loadedImage(url) : undefined;
  if (ctx && img && img.naturalHeight / img.naturalWidth >= 0.7) ctx.drawImage(img, 0, 0, c.width, c.height);
  else if (ctx && img) {
    // An older 16:9 image covers just the playfield.
    ctx.drawImage(img, 0, HEADROOM * RES, c.width, WORLD_HEIGHT * RES);
    mirrorHeadroom(ctx, RES);
  } else if (ctx) paintStageBackdrop(ctx, arena, variant, RES);
  if (url && !img) {
    // Not preloaded yet: show the procedural room until the image arrives, then repaint.
    if (!pending.has(url)) {
      pending.add(url);
      loadImage(url)
        .then(() => cache.delete(key))
        .catch(() => undefined);
    }
    return c;
  }
  cache.set(key, c);
  return c;
}

export function arenaVariant(s: BattleState): number {
  return s.boss.isFinal ? s.boss.phase - 1 : 0;
}

/** Backdrop (covering the headroom above the playfield too) plus animated details and the per-phase sky tint. */
export function drawArena(ctx: Ctx2D, s: BattleState, t: number, reducedMotion: boolean): void {
  ctx.drawImage(backdrop(s.arena, arenaVariant(s)), 0, -HEADROOM, VIEW_WIDTH, VIEW_HEIGHT);
  const anim = reducedMotion ? 0 : t;
  switch (s.arena) {
    case 'concert':
      for (let i = 0; i < 3; i++) {
        const x = 120 + i * 120 + Math.sin(anim * 0.8 + i * 2) * 40;
        ctx.fillStyle = 'rgba(163,230,53,0.12)';
        ctx.beginPath();
        ctx.moveTo(x, ARENA_TOP - 6);
        ctx.lineTo(x - 40, s.floorY);
        ctx.lineTo(x + 40, s.floorY);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'power_plant':
      if (!reducedMotion && Math.floor(t * 3) % 5 === 0) {
        ctx.fillStyle = 'rgba(250,204,21,0.06)';
        ctx.fillRect(0, -HEADROOM, VIEW_WIDTH, s.floorY + HEADROOM);
      }
      break;
    case 'cafe': {
      // Swinging chandelier.
      const sw = Math.sin(anim * 1.4) * 0.15;
      ctx.save();
      ctx.translate(VIEW_WIDTH / 2, ARENA_TOP - 6);
      ctx.rotate(sw);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 20);
      ctx.stroke();
      ctx.fillStyle = 'rgba(254,249,195,0.9)';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(i * 8, 24 + Math.abs(i) * -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case 'chaos_castle':
      if (s.boss.phase === 5) {
        const colors = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
        const shift = Math.floor(anim * 8);
        for (let x = 0; x < VIEW_WIDTH; x += 12) {
          ctx.fillStyle = colors[(x / 12 + shift) % colors.length];
          ctx.globalAlpha = 0.5;
          ctx.fillRect(x, s.floorY + 9, 12, 2);
        }
        ctx.globalAlpha = 1;
      }
      break;
    default:
      break;
  }
  // Sky darkens and heats up per phase.
  const step = s.boss.phase - 1;
  if (step > 0 && !s.boss.isFinal) {
    ctx.fillStyle = `rgba(127,29,29,${0.08 * step})`;
    ctx.fillRect(ARENA_LEFT, -HEADROOM, ARENA_RIGHT - ARENA_LEFT, s.floorY + HEADROOM);
  }
}

/** Draws a props-sheet cell stretched into a world rect. */
function drawProp(ctx: Ctx2D, frame: PropFrame, r: { x: number; y: number; w: number; h: number }): void {
  const sheet = getSpriteBank().get({ kind: 'props' }).canvas;
  const { col, row } = frameCell('props', frame);
  ctx.drawImage(sheet, col * CELL, row * CELL, CELL, CELL, r.x, r.y, r.w, r.h);
}

function hasCustomProp(frame: PropFrame): boolean {
  return !!getSpriteBank().get({ kind: 'props' }).customCells[SHEET_LAYOUTS.props.frames.indexOf(frame)];
}

/** Halo layers, outermost first: a thick white glow, then a thin dark rim so light rooms still show the edge. */
const PLATFORM_HALO: readonly { color: string; blur: number; passes: number }[] = [
  { color: 'rgba(255, 255, 255, 1)', blur: 4, passes: 3 },
  { color: 'rgba(20, 10, 0, 0.9)', blur: 1.5, passes: 1 },
];
/** The halo is cast from a copy drawn this far off-canvas, so only its shadow lands on screen. */
const GLOW_SHIFT = 10_000;

function paintPlatform(ctx: Ctx2D, pl: Platform): void {
  const frame = platformFrame(pl.kind);
  if (hasCustomProp(frame)) drawProp(ctx, frame, platformRect(pl));
  else paintPlatformCode(ctx, pl);
}

/** A platform with a thick glow around its silhouette, so it reads against busy arena art. */
export function drawPlatform(ctx: Ctx2D, pl: Platform): void {
  // Shadow blur and offset are in device pixels, unaffected by the canvas transform.
  const m = ctx.getTransform();
  const scale = Math.hypot(m.a, m.b) || 1;
  for (const layer of PLATFORM_HALO) {
    ctx.save();
    ctx.shadowColor = layer.color;
    ctx.shadowBlur = layer.blur * scale;
    ctx.shadowOffsetX = GLOW_SHIFT * scale;
    ctx.translate(-GLOW_SHIFT, 0);
    for (let i = 0; i < layer.passes; i++) paintPlatform(ctx, pl);
    ctx.restore();
  }
  paintPlatform(ctx, pl);
}

export function drawZone(ctx: Ctx2D, z: Zone, t: number, reducedMotion: boolean, floor = FLOOR_Y): void {
  const frame = `zone_${z.kind}` as PropFrame;
  if (!hasCustomProp(frame)) {
    paintZoneCode(ctx, z, t, reducedMotion, floor);
    return;
  }
  // Warning: a faint blinking preview of the zone; then the full art.
  const warning = z.age < z.warn;
  const blink = reducedMotion ? 1 : Math.floor(t * 10) % 2;
  ctx.save();
  ctx.globalAlpha = warning ? (blink ? 0.45 : 0.2) : 1;
  drawProp(ctx, frame, zoneRect(z, floor));
  ctx.restore();
}

/** High tide water (Mariana, final boss Phase 3). */
export function drawTide(ctx: Ctx2D, s: BattleState, t: number, reducedMotion: boolean): void {
  if (s.tide.level >= s.floorY + 8) return;
  ctx.fillStyle = 'rgba(20,184,166,0.55)';
  ctx.beginPath();
  ctx.moveTo(ARENA_LEFT, WORLD_HEIGHT);
  for (let x = ARENA_LEFT; x <= ARENA_RIGHT; x += 8)
    ctx.lineTo(x, s.tide.level + (reducedMotion ? 0 : Math.sin(t * 3 + x * 0.08) * 1.5));
  ctx.lineTo(ARENA_RIGHT, WORLD_HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(224,242,254,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Final boss Phase 5: the energy barrier guarding the Axe alcove. */
export function drawBarrier(ctx: Ctx2D, x: number, floor: number, t: number, reducedMotion: boolean): void {
  const a = reducedMotion ? 0.6 : 0.45 + 0.25 * Math.sin(t * 9);
  const g = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
  g.addColorStop(0, 'rgba(236,72,153,0)');
  g.addColorStop(0.5, `rgba(236,72,153,${a})`);
  g.addColorStop(1, 'rgba(236,72,153,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 5, ARENA_TOP, 10, floor - ARENA_TOP);
  ctx.fillStyle = '#f9a8d4';
  ctx.fillRect(x - 0.5, ARENA_TOP, 1, floor - ARENA_TOP);
}
