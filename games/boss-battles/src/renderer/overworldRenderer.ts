/**
 * The single-screen Super Mario World–style island (spec §5): one fixed scenic path with each node's
 * marker and patch tint stamped from its assigned boss, flags and No-Hit stars on cleared nodes, the
 * Chaos Castle behind its barrier, and the chibi hero hopping between nodes.
 */
import { loadedImage, loadImage } from '@shared/preload';
import { CHARACTERS } from '../engine/characters';
import { VIEW_WIDTH, WORLD_HEIGHT } from '../engine/constants';
import {
  FINAL_NODE,
  isNodeCleared,
  isNodeUnlocked,
  NODE_COUNT,
  NODE_POSITIONS,
  nodeBoss,
} from '../engine/overworld';
import type { CharacterId, SaveData } from '../engine/types';
import { MAP_HEIGHT, MAP_PATHS, MAP_SCALE, MAP_WIDTH, paintIsland } from './overworldArt';
import { type Ctx2D, heartPath, shade, starPath } from './proceduralFallback';
import { CELL, FOOT_Y, frameCell } from './sheets';
import { customAssetUrl, getSpriteBank } from './spriteBank';

let islandCache: HTMLCanvasElement | null = null;
let mapLoading = false;

const mapUrl = (): string | undefined =>
  MAP_PATHS.map((path) => customAssetUrl(path)).find((url) => url !== undefined);

/** Whether a drop-in map is present (it has its own painted paths and castle). */
export const hasCustomMap = (): boolean => mapUrl() !== undefined;

/** The backdrop: `assets/overworld/map.png` when present, else the procedural island. */
function island(): HTMLCanvasElement {
  if (islandCache) return islandCache;
  const c = document.createElement('canvas');
  c.width = MAP_WIDTH;
  c.height = MAP_HEIGHT;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const url = mapUrl();
  const custom = url ? loadedImage(url) : undefined;
  if (custom) ctx.drawImage(custom, 0, 0, MAP_WIDTH, MAP_HEIGHT);
  else {
    ctx.scale(MAP_SCALE, MAP_SCALE);
    paintIsland(ctx as unknown as Ctx2D);
    if (url && !mapLoading) {
      mapLoading = true;
      loadImage(url)
        .then(() => {
          islandCache = null;
        })
        .catch(() => undefined);
    }
  }
  islandCache = c;
  return c;
}

/** Each boss's miniature marker on its node. */
function drawMarker(ctx: Ctx2D, id: CharacterId, x: number, y: number): void {
  const color = CHARACTERS[id].color;
  ctx.save();
  ctx.translate(x, y - 14);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#111';
  switch (id) {
    case 'didigo':
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-3, -8);
      ctx.lineTo(3, -8);
      ctx.lineTo(0, -1);
      ctx.lineTo(4, -1);
      ctx.lineTo(-3, 8);
      ctx.lineTo(-1, 1);
      ctx.lineTo(-4, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'bia':
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(-9, -5, 18, 10);
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(-9, -5, 18, 10);
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(0, 5);
      ctx.stroke();
      break;
    case 'marcelo':
      ctx.fillStyle = '#14b8a6';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'kavis':
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-6, -8, 12, 16);
      ctx.strokeStyle = '#a3e635';
      ctx.beginPath();
      ctx.arc(0, 2, 4, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'drica':
      ctx.fillStyle = '#c2410c';
      ctx.beginPath();
      ctx.moveTo(-9, 5);
      ctx.lineTo(9, 5);
      ctx.lineTo(2, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'mariana':
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(0, 0, 9, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-0.5, 0, 1.5, 8);
      break;
    case 'astephanie':
      for (const [dx, dy, c] of [
        [-6, 2, '#a855f7'],
        [2, 2, '#facc15'],
        [-2, -5, '#f472b6'],
      ] as const) {
        ctx.fillStyle = c;
        ctx.fillRect(dx, dy, 7, 6);
        ctx.strokeRect(dx, dy, 7, 6);
      }
      break;
    case 'maris':
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'flaviane':
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-5, -6, 10, 11);
      ctx.strokeRect(-5, -6, 10, 11);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-5, -6, 10, 2);
      ctx.fillStyle = '#f472b6';
      heartPath(ctx, 0, -11, 3);
      ctx.fill();
      break;
    case 'kafladidristemarmaris':
      ctx.fillStyle = color;
      ctx.fillRect(-12, -10, 24, 18);
      ctx.strokeRect(-12, -10, 24, 18);
      ctx.fillStyle = shade(color, -0.4);
      for (let i = -12; i < 12; i += 6) ctx.fillRect(i, -14, 4, 4);
      ctx.fillStyle = '#111';
      ctx.fillRect(-3, 0, 6, 8);
      break;
  }
  ctx.restore();
}

function drawFlag(ctx: Ctx2D, x: number, y: number, color: string, wave: number): void {
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(x + 9, y - 24, 1.5, 18);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 10.5, y - 24);
  ctx.lineTo(x + 20, y - 21 + wave);
  ctx.lineTo(x + 10.5, y - 17);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export type OverworldView = {
  save: SaveData;
  /** Node the hero stands on (or is hopping toward). */
  node: number;
  /** Hero position (animated hop). */
  heroX: number;
  heroY: number;
  heroId: CharacterId;
  facing: 1 | -1;
  /** 0..1 progress of a hop arc (0 = standing). */
  hop: number;
  t: number;
  reducedMotion: boolean;
};

export function drawOverworld(ctx: Ctx2D, v: OverworldView): void {
  ctx.drawImage(island(), 0, 0, VIEW_WIDTH, WORLD_HEIGHT);
  const { save } = v;
  const anim = v.reducedMotion ? 0 : v.t;
  // A drop-in map paints its own paths and castle, so only the procedural island gets dotted lines.
  const customMap = hasCustomMap();
  // Dotted paths; the segment into the next open node is highlighted.
  for (let i = 0; !customMap && i < NODE_COUNT - 1; i++) {
    const a = NODE_POSITIONS[i];
    const b = NODE_POSITIONS[i + 1];
    const open = isNodeUnlocked(save, i + 1);
    const next = open && !isNodeCleared(save, i + 1) && isNodeCleared(save, i);
    const steps = Math.max(3, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 8));
    for (let k = 1; k < steps; k++) {
      const x = a.x + ((b.x - a.x) * k) / steps;
      const y = a.y + ((b.y - a.y) * k) / steps;
      ctx.fillStyle = next
        ? Math.floor(anim * 4 + k) % 2
          ? '#fef08a'
          : '#facc15'
        : open
          ? '#fef3c7'
          : 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(x, y, next ? 2.2 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (customMap) {
    // Pulse a ring on the next node to beat (the dotted highlight's job on the procedural island).
    const next = Array.from({ length: NODE_COUNT }, (_, i) => i).find(
      (i) => isNodeUnlocked(save, i) && !isNodeCleared(save, i),
    );
    if (next !== undefined) {
      const { x, y } = NODE_POSITIONS[next];
      const pulse = v.reducedMotion ? 0.5 : (Math.sin(anim * 4) + 1) / 2;
      ctx.strokeStyle = `rgba(250,204,21,${0.55 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 13 + pulse * 3, 7 + pulse * 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (let i = 0; i < NODE_COUNT; i++) {
    const { x, y } = NODE_POSITIONS[i];
    const boss = nodeBoss(save, i);
    const unlocked = isNodeUnlocked(save, i);
    const cleared = isNodeCleared(save, i);
    const color = boss ? CHARACTERS[boss].color : '#6b7280';
    // Patch tint.
    ctx.fillStyle = `${color}66`;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 20, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Node pad.
    ctx.fillStyle = unlocked ? (cleared ? '#facc15' : '#ef4444') : '#4b5563';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (boss && !(customMap && i === FINAL_NODE)) drawMarker(ctx, boss, x, y);
    if (i === FINAL_NODE && !unlocked) {
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.arc(x, y - 10, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (cleared && boss) drawFlag(ctx, x, y, color, Math.sin(anim * 5 + i) * 1.5);
    if (boss && save.noHitBossIds.includes(boss)) {
      starPath(ctx, x - 12, y - 18, 5);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.font = 'bold 7px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x, y + 2.5);
  }
  // The chibi hero.
  const bank = getSpriteBank();
  const sheet = bank.get({ kind: 'hero', id: v.heroId }).canvas;
  const frame =
    v.hop > 0 ? (v.hop < 0.5 ? 'jump_up' : 'fall_down') : Math.floor(anim * 2) % 2 ? 'idle_2' : 'idle_1';
  const { col, row } = frameCell('hero', frame);
  const size = 34;
  const lift = v.hop > 0 ? Math.sin(v.hop * Math.PI) * 14 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(v.heroX, v.heroY, 7, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(v.heroX, v.heroY - lift - 2);
  if (v.facing < 0) ctx.scale(-1, 1);
  ctx.drawImage(sheet, col * CELL, row * CELL, CELL, CELL, -size / 2, -(FOOT_Y / CELL) * size, size, size);
  ctx.restore();
}
