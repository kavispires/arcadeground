/** The 4 starter arenas: layouts, safe corners, spawn points and the sudden-death spiral. */
import {
  BOSS_SOFT_BLOCK_DENSITY,
  COLS,
  INTERIOR_MAX_X,
  INTERIOR_MAX_Y,
  INTERIOR_MIN,
  ROWS,
  SOFT_BLOCK_DENSITY,
} from './constants';
import { idx, inInterior, isPillarCoord } from './grid';
import { random } from './prng';
import type { ArenaLayoutKind, ArenaTheme, BomberId, FloorKind, TileKind } from './types';

export interface ArenaSpec {
  id: ArenaTheme;
  name: string;
  gimmick: string;
}

export const ARENAS: Record<ArenaTheme, ArenaSpec> = {
  courtyard: { id: 'courtyard', name: 'Classic Courtyard', gimmick: 'Clean grass and stone, no gimmicks.' },
  factory: {
    id: 'factory',
    name: 'Neon Factory',
    gimmick: 'A clockwise conveyor loop slides bombers, bombs and coins.',
  },
  frost: { id: 'frost', name: 'Frost Plaza', gimmick: 'Ice patches keep bombers and kicked bombs sliding.' },
  temple: {
    id: 'temple',
    name: 'Warp Temple',
    gimmick: 'Paired warp pads teleport bombers and kicked bombs (0.8 s cooldown).',
  },
};

export const ARENA_IDS: readonly ArenaTheme[] = ['courtyard', 'factory', 'frost', 'temple'];

/** Spawn tiles: the human top-left, CPUs in the other corners (opposite corner first). */
export const SPAWN_TILES: Record<BomberId, { x: number; y: number }> = {
  p1: { x: INTERIOR_MIN, y: INTERIOR_MIN },
  cpu1: { x: INTERIOR_MAX_X, y: INTERIOR_MAX_Y },
  cpu2: { x: INTERIOR_MAX_X, y: INTERIOR_MIN },
  cpu3: { x: INTERIOR_MIN, y: INTERIOR_MAX_Y },
};

export const CORNER_TILES: readonly { x: number; y: number }[] = [
  SPAWN_TILES.p1,
  SPAWN_TILES.cpu2,
  SPAWN_TILES.cpu1,
  SPAWN_TILES.cpu3,
];

/** The 3-tile L-shaped safe zone around each corner: the corner plus its two interior neighbours. */
export function isSafeZone(x: number, y: number): boolean {
  for (const c of CORNER_TILES) {
    const dx = Math.abs(x - c.x);
    const dy = Math.abs(y - c.y);
    if (dx + dy <= 1) return true;
  }
  return false;
}

export const WARP_PADS = { a: { x: 3, y: 6 }, b: { x: 11, y: 6 } } as const;

/** Special floor tiles per arena (soft blocks never spawn on conveyors or warp pads). */
function specialFloors(theme: ArenaTheme): Map<number, FloorKind> {
  const floors = new Map<number, FloorKind>();
  if (theme === 'factory') {
    // A clockwise loop around the middle of the board: right along the top, down the right side, left
    // along the bottom and up the left side.
    for (let x = 3; x <= 10; x++) floors.set(idx(x, 3), 'conveyor_right');
    for (let y = 3; y <= 8; y++) floors.set(idx(11, y), 'conveyor_down');
    for (let x = 4; x <= 11; x++) floors.set(idx(x, 9), 'conveyor_left');
    for (let y = 4; y <= 9; y++) floors.set(idx(3, y), 'conveyor_up');
  } else if (theme === 'frost') {
    const patches = [
      { x0: 5, y0: 4, x1: 9, y1: 8 },
      { x0: 1, y0: 5, x1: 2, y1: 7 },
      { x0: 12, y0: 5, x1: 13, y1: 7 },
    ];
    for (const p of patches) {
      for (let y = p.y0; y <= p.y1; y++) {
        for (let x = p.x0; x <= p.x1; x++) if (!isPillarCoord(x, y)) floors.set(idx(x, y), 'ice');
      }
    }
  } else if (theme === 'temple') {
    floors.set(idx(WARP_PADS.a.x, WARP_PADS.a.y), 'warp_a');
    floors.set(idx(WARP_PADS.b.x, WARP_PADS.b.y), 'warp_b');
  }
  return floors;
}

export interface ArenaLayout {
  tiles: TileKind[];
  floors: FloorKind[];
}

export interface ArenaOptions {
  /** `boxes`: no pillars and every eligible interior tile is a box. */
  layout?: ArenaLayoutKind;
  /** Boss fight: no gimmick floors (he is the warp) and fewer boxes. */
  sealed?: boolean;
}

/**
 * Builds a fresh board: border, pillars on even coordinates (none in Boxes Only), then seeded soft blocks
 * outside the corner safe zones and off conveyors / warp pads.
 */
export function buildArena(
  theme: ArenaTheme,
  rng: { rngState: number },
  options: ArenaOptions = {},
): ArenaLayout {
  const boxes = options.layout === 'boxes';
  const density = options.sealed ? BOSS_SOFT_BLOCK_DENSITY : SOFT_BLOCK_DENSITY;
  const tiles: TileKind[] = new Array(COLS * ROWS).fill('floor');
  const floors: FloorKind[] = new Array(COLS * ROWS).fill('plain');
  if (!options.sealed) for (const [i, kind] of specialFloors(theme)) floors[i] = kind;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = idx(x, y);
      if (!inInterior(x, y)) tiles[i] = 'border';
      else if (!boxes && isPillarCoord(x, y)) tiles[i] = 'hard';
      else if (isSafeZone(x, y)) tiles[i] = 'floor';
      else if (floors[i] !== 'plain' && floors[i] !== 'ice') tiles[i] = 'floor';
      else if (boxes || random(rng) < density) tiles[i] = 'soft';
    }
  }
  return { tiles, floors };
}

/**
 * Interior tiles in clockwise inward spiral order starting at the top-left: right along the top row, down
 * the right column, left along the bottom, up the left column, then the next ring in. Pillars are skipped
 * because they are already solid (Boxes Only has none, so pass `pillars = false`).
 */
export function spiralOrder(pillars = true): number[] {
  const order: number[] = [];
  let left = INTERIOR_MIN;
  let right = INTERIOR_MAX_X;
  let top = INTERIOR_MIN;
  let bottom = INTERIOR_MAX_Y;
  const push = (x: number, y: number) => {
    if (!pillars || !isPillarCoord(x, y)) order.push(idx(x, y));
  };
  while (left <= right && top <= bottom) {
    for (let x = left; x <= right; x++) push(x, top);
    for (let y = top + 1; y <= bottom; y++) push(right, y);
    if (top < bottom) for (let x = right - 1; x >= left; x--) push(x, bottom);
    if (left < right) for (let y = bottom - 1; y > top; y--) push(left, y);
    left++;
    right--;
    top++;
    bottom--;
  }
  return order;
}
