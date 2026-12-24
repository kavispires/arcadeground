/** Grid helpers shared by the simulation, power-ups and AI. Pure functions over `GameState`. */
import {
  COLS,
  INTERIOR_COLS,
  INTERIOR_MAX_X,
  INTERIOR_MAX_Y,
  INTERIOR_MIN,
  INTERIOR_ROWS,
  ROWS,
} from './constants';
import type { Bomb, Bomber, Direction, FloorKind, GameState, TileKind } from './types';

export const DIRECTIONS: readonly Direction[] = ['up', 'right', 'down', 'left'];

export const DIR_VEC: Record<Direction, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

export const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export const idx = (x: number, y: number) => y * COLS + x;
export const idxX = (i: number) => i % COLS;
export const idxY = (i: number) => Math.floor(i / COLS);

export const inBoard = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const inInterior = (x: number, y: number) =>
  x >= INTERIOR_MIN && y >= INTERIOR_MIN && x <= INTERIOR_MAX_X && y <= INTERIOR_MAX_Y;

/** Wraps a tile-space coordinate (integer tile or float center) around the playable interior. */
export function wrapX(x: number): number {
  return INTERIOR_MIN + ((((x - INTERIOR_MIN) % INTERIOR_COLS) + INTERIOR_COLS) % INTERIOR_COLS);
}
export function wrapY(y: number): number {
  return INTERIOR_MIN + ((((y - INTERIOR_MIN) % INTERIOR_ROWS) + INTERIOR_ROWS) % INTERIOR_ROWS);
}

export const isPillarCoord = (x: number, y: number) => x % 2 === 0 && y % 2 === 0;

export function tileAt(state: GameState, x: number, y: number): TileKind {
  if (!inBoard(x, y)) return 'border';
  return state.tiles[idx(x, y)];
}

export function floorAt(state: GameState, x: number, y: number): FloorKind {
  if (!inBoard(x, y)) return 'plain';
  return state.floors[idx(x, y)];
}

/** Walls nobody can enter: pillars, the border and sudden-death pressure blocks. */
export const isSolidKind = (kind: TileKind) => kind === 'hard' || kind === 'border' || kind === 'pressure';

/** A bomb resting on (or sliding through) a tile; carried and flying bombs don't occupy tiles. */
export function bombAt(state: GameState, x: number, y: number): Bomb | undefined {
  for (const bomb of state.bombs) {
    if (bomb.tx === x && bomb.ty === y && isGrounded(bomb)) return bomb;
  }
  return undefined;
}

export const isGrounded = (bomb: Bomb) => bomb.motion === null || bomb.motion.type === 'slide';

export function hasFlame(state: GameState, x: number, y: number): boolean {
  for (const flame of state.flames) if (flame.x === x && flame.y === y) return true;
  return false;
}

export function flameAt(state: GameState, x: number, y: number) {
  return state.flames.find((flame) => flame.x === x && flame.y === y);
}

export const bomberTileX = (b: Bomber) => Math.floor(b.x);
export const bomberTileY = (b: Bomber) => Math.floor(b.y);

export function bomberAtTile(state: GameState, x: number, y: number, exceptId?: string): Bomber | undefined {
  return state.bombers.find(
    (b) => b.alive && b.id !== exceptId && bomberTileX(b) === x && bomberTileY(b) === y,
  );
}

/** Whether a bomber's hitbox overlaps tile (x, y). */
export function overlapsTile(b: Bomber, x: number, y: number, half: number): boolean {
  return Math.abs(b.x - (x + 0.5)) < 0.5 + half && Math.abs(b.y - (y + 0.5)) < 0.5 + half;
}

/** Floor tile with nothing on it (no bomb, pickup, coin or bomber): a place to drop something. */
export function isEmptyFloor(state: GameState, x: number, y: number): boolean {
  if (!inInterior(x, y) || tileAt(state, x, y) !== 'floor') return false;
  if (bombAt(state, x, y)) return false;
  if (state.pickups.some((p) => p.x === x && p.y === y)) return false;
  if (state.coins.some((c) => c.tx === x && c.ty === y)) return false;
  if (bomberAtTile(state, x, y)) return false;
  return true;
}

export function conveyorDir(kind: FloorKind): Direction | null {
  switch (kind) {
    case 'conveyor_up':
      return 'up';
    case 'conveyor_down':
      return 'down';
    case 'conveyor_left':
      return 'left';
    case 'conveyor_right':
      return 'right';
    default:
      return null;
  }
}

/** The other pad of a warp pair, or null. */
export function warpPartner(state: GameState, x: number, y: number): { x: number; y: number } | null {
  const kind = floorAt(state, x, y);
  if (kind !== 'warp_a' && kind !== 'warp_b') return null;
  const target: FloorKind = kind === 'warp_a' ? 'warp_b' : 'warp_a';
  const i = state.floors.indexOf(target);
  return i < 0 ? null : { x: idxX(i), y: idxY(i) };
}

/** Manhattan-ordered ring search: tiles at distance 1, 2, … from (x, y) that satisfy `ok`. */
export function tilesByDistance(
  x: number,
  y: number,
  maxDist: number,
  ok: (tx: number, ty: number) => boolean,
): { x: number; y: number; d: number }[] {
  const out: { x: number; y: number; d: number }[] = [];
  for (let d = 1; d <= maxDist; d++) {
    for (let dx = -d; dx <= d; dx++) {
      const rest = d - Math.abs(dx);
      for (const dy of rest === 0 ? [0] : [-rest, rest]) {
        const tx = x + dx;
        const ty = y + dy;
        if (inInterior(tx, ty) && ok(tx, ty)) out.push({ x: tx, y: ty, d });
      }
    }
  }
  return out;
}
