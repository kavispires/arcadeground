/**
 * CPU opponents. Each CPU reads the game state and produces an `InputState` for the tick, exactly like a
 * human would. Decisions use only the state PRNG, so matches stay deterministic.
 *
 * Every decision is built on a danger grid (when each tile will be on fire) and a time-aware BFS over the
 * board: a CPU only drops a bomb after checking it can still escape its own blast.
 */
import {
  AI_OWN_REMOTE_FUSE,
  AI_PRESSURE_LOOKAHEAD_SEC,
  AI_REMOTE_ASSUMED_FUSE,
  AI_REMOTE_MAX_AGE,
  AI_SAFETY_MARGIN,
  AI_STUCK_SEC,
  AI_TUNING,
  CHAIN_DELAY,
  COLS,
  FIXED_DT,
  FLAME_SEC,
  ROWS,
  SUDDEN_DEATH_AT,
} from './constants';
import {
  bombAt,
  bomberAtTile,
  bomberTileX,
  bomberTileY,
  DIR_VEC,
  DIRECTIONS,
  hasFlame,
  idx,
  idxX,
  idxY,
  inInterior,
  isSolidKind,
  tileAt,
  warpPartner,
  wrapX,
  wrapY,
} from './grid';
import { canDropBombs, effectiveFuse, effectiveRange, effectiveSpeed } from './powerups';
import { random, randomInt } from './prng';
import { bomberById, EMPTY_INPUT, specOf, upcomingPressureTiles } from './simulation';
import type {
  Bomb,
  Bomber,
  BomberId,
  CpuBrain,
  CpuDifficulty,
  Direction,
  GameState,
  InputState,
  PowerUpType,
} from './types';

type Tuning = (typeof AI_TUNING)[CpuDifficulty];

const TILE_COUNT = COLS * ROWS;
const BAD_PICKUPS: readonly PowerUpType[] = ['skull_curse', 'slow_down'];

/** Per tile: the earliest moment it will burn and the moment the last flame on it dies (seconds from now). */
export interface DangerGrid {
  start: Float64Array;
  end: Float64Array;
}

/** A bomb as the danger grid sees it: where it will go off and when. */
interface BlastSource {
  tile: number;
  range: number;
  pierce: boolean;
  time: number;
  linger: number;
}

interface Reach {
  /** Steps from the start tile, -1 when unreachable. */
  steps: Int16Array;
  /** Seconds until the bomber's center reaches the tile's center. */
  time: Float64Array;
  parent: Int16Array;
  /** Warp pads the bomber would be teleported off: never a place to stop. */
  teleport: Uint8Array;
  /** Reached tiles in BFS order (non-decreasing time). */
  order: number[];
  stepSec: number;
}

export function createBrain(): CpuBrain {
  return {
    thinkTimer: 0,
    path: [],
    goal: 'idle',
    goalTile: null,
    bombAt: null,
    stuckTimer: 0,
    pushDir: null,
    avoidTile: null,
    avoidTimer: 0,
  };
}

// --- Danger grid ---------------------------------------------------------------------------------------

/**
 * Tiles a blast at `tile` would cover, following the engine's rules: it stops at hard blocks, at the first
 * soft block (unless piercing) and at `stoppers` (tiles holding a bomb or a pickup).
 */
export function blastTiles(
  state: GameState,
  tile: number,
  range: number,
  pierce: boolean,
  stoppers: ReadonlySet<number>,
): number[] {
  const x = idxX(tile);
  const y = idxY(tile);
  const out = [tile];
  for (const dir of DIRECTIONS) {
    const [dx, dy] = DIR_VEC[dir];
    for (let k = 1; k <= range; k++) {
      const nx = x + dx * k;
      const ny = y + dy * k;
      const kind = tileAt(state, nx, ny);
      if (isSolidKind(kind)) break;
      const i = idx(nx, ny);
      out.push(i);
      if (kind === 'soft') {
        if (!pierce) break;
        continue;
      }
      if (stoppers.has(i)) break;
    }
  }
  return out;
}

function lingerOf(state: GameState, ownerId: BomberId): number {
  const owner = bomberById(state, ownerId);
  return FLAME_SEC * (owner ? specOf(state, owner).flameLingerMult : 1);
}

function bombSource(
  state: GameState,
  me: Bomber,
  bomb: Bomb,
  override?: { bombId: number; time: number },
  reactionSec = 0,
) {
  const m = bomb.motion;
  if (m?.type === 'carried') return null;
  if (bomb.ownerId !== me.id && bomb.age < reactionSec && bomb.chainTimer === null) return null;
  let tile = idx(bomb.tx, bomb.ty);
  let delay = 0;
  if (m?.type === 'flight') {
    const [dx, dy] = DIR_VEC[m.dir];
    tile = idx(Math.floor(wrapX(m.fromX + dx * m.distance)), Math.floor(wrapY(m.fromY + dy * m.distance)));
    delay = Math.max(0, m.duration - m.elapsed);
  }
  let time: number;
  if (override && override.bombId === bomb.id) time = override.time;
  else if (bomb.chainTimer !== null) time = Math.max(0, bomb.chainTimer);
  else if (Number.isFinite(bomb.fuse)) time = Math.max(0, bomb.fuse);
  else if (bomb.ownerId === me.id) time = AI_OWN_REMOTE_FUSE;
  // A rival's fresh remote gives you a moment to react; an old one could go off any instant.
  else time = Math.max(AI_REMOTE_ASSUMED_FUSE, AI_OWN_REMOTE_FUSE - bomb.age);
  if (hasFlame(state, idxX(tile), idxY(tile))) time = Math.min(time, CHAIN_DELAY);
  return {
    tile,
    range: bomb.range,
    pierce: bomb.kind === 'pierce',
    time: time + delay,
    linger: lingerOf(state, bomb.ownerId),
  };
}

/**
 * When each tile will burn, as seen by `me`. Chain reactions are followed `chainDepth` links deep.
 * `extra` adds hypothetical bombs (for "can I escape if I drop one here?" checks).
 */
export function computeDanger(
  state: GameState,
  me: Bomber,
  chainDepth: number,
  pressureLookahead: boolean,
  extra: readonly BlastSource[] = [],
  override?: { bombId: number; time: number },
  reactionSec = 0,
): DangerGrid {
  const pressure =
    pressureLookahead &&
    state.mode === 'battle' &&
    state.timeRemaining < SUDDEN_DEATH_AT + AI_PRESSURE_LOOKAHEAD_SEC;
  if (state.bombs.length === 0 && state.flames.length === 0 && extra.length === 0 && !pressure) return CALM;
  const start = new Float64Array(TILE_COUNT).fill(Number.POSITIVE_INFINITY);
  const end = new Float64Array(TILE_COUNT).fill(Number.NEGATIVE_INFINITY);
  const add = (i: number, s: number, e: number) => {
    if (s < start[i]) start[i] = s;
    if (e > end[i]) end[i] = e;
  };

  const sources: BlastSource[] = [];
  for (const bomb of state.bombs) {
    const source = bombSource(state, me, bomb, override, reactionSec);
    if (source) sources.push(source);
  }
  for (const e of extra) sources.push({ ...e });

  if (sources.length > 0) {
    const stoppers = new Set(sources.map((s) => s.tile));
    for (const p of state.pickups) stoppers.add(idx(p.x, p.y));
    const byTile = new Map<number, number[]>();
    sources.forEach((s, i) => {
      const list = byTile.get(s.tile);
      if (list) list.push(i);
      else byTile.set(s.tile, [i]);
    });
    const crosses = sources.map((s) => blastTiles(state, s.tile, s.range, s.pierce, stoppers));
    const rounds = sources.length > 1 ? Math.min(chainDepth, sources.length) : 0;
    for (let r = 0; r < rounds; r++) {
      let changed = false;
      sources.forEach((a, ai) => {
        for (const t of crosses[ai]) {
          for (const bi of byTile.get(t) ?? []) {
            if (bi === ai) continue;
            const chained = a.time + CHAIN_DELAY;
            if (sources[bi].time > chained) {
              sources[bi].time = chained;
              changed = true;
            }
          }
        }
      });
      if (!changed) break;
    }
    sources.forEach((s, i) => {
      for (const t of crosses[i]) add(t, s.time, s.time + s.linger);
    });
  }

  for (const f of state.flames) add(idx(f.x, f.y), 0, f.timer);

  if (pressure) {
    for (const p of upcomingPressureTiles(state, 24)) {
      if (p.eta > AI_PRESSURE_LOOKAHEAD_SEC) break;
      add(idx(p.x, p.y), Math.max(0, p.eta - 0.1), Number.POSITIVE_INFINITY);
    }
  }
  return { start, end };
}

const dangerCache = new WeakMap<GameState, Map<string, DangerGrid>>();
let dangerCacheTick = -1;

/**
 * The plain danger grid (no hypothetical bombs), shared by every CPU that sees the board the same way this
 * tick. The key includes a board fingerprint so tests that edit the state mid-tick never read stale data.
 */
function baseDanger(state: GameState, me: Bomber, tune: Tuning): DangerGrid {
  // While its own bomb is out the CPU stays alert, so a slow reaction never turns into a self-KO by chain.
  const reactionSec = me.activeBombs > 0 ? 0 : tune.reactionSec;
  const ownsRemote = state.bombs.some((b) => b.ownerId === me.id && !Number.isFinite(b.fuse));
  let fingerprint = state.flames.length * 7919 + state.pickups.length * 131 + state.timeRemaining;
  for (const b of state.bombs) fingerprint += b.id * 31 + b.tx * 17 + b.ty * 13 + (b.chainTimer ?? b.fuse);
  const key = `${state.tick}|${ownsRemote || reactionSec > 0 ? me.id : ''}|${tune.chainDepth}|${tune.suddenDeathLookahead}|${reactionSec}|${fingerprint}`;
  let byKey = dangerCache.get(state);
  if (!byKey || dangerCacheTick !== state.tick) {
    byKey = new Map();
    dangerCache.set(state, byKey);
    dangerCacheTick = state.tick;
  }
  let grid = byKey.get(key);
  if (!grid) {
    grid = computeDanger(state, me, tune.chainDepth, tune.suddenDeathLookahead, [], undefined, reactionSec);
    byKey.set(key, grid);
  }
  return grid;
}

const M = AI_SAFETY_MARGIN;
/** Shared read-only grid for a board with nothing burning or about to. */
const CALM: DangerGrid = {
  start: new Float64Array(TILE_COUNT).fill(Number.POSITIVE_INFINITY),
  end: new Float64Array(TILE_COUNT).fill(Number.NEGATIVE_INFINITY),
};

function lethal(d: DangerGrid, i: number, from: number, to: number): boolean {
  return d.start[i] - M <= to && d.end[i] + M >= from;
}

/** Whether standing on tile `i` from `arrival` onwards is safe forever (as far as the grid knows). */
function safeStay(d: DangerGrid, i: number, arrival: number): boolean {
  return d.start[i] === Number.POSITIVE_INFINITY || d.end[i] + M < arrival;
}

// --- Search --------------------------------------------------------------------------------------------

function passable(state: GameState, me: Bomber, i: number, avoidBad: boolean, blocked?: ReadonlySet<number>) {
  if (blocked?.has(i)) return false;
  const kind = state.tiles[i];
  if (kind !== 'floor' && !(kind === 'soft' && me.powers.wall_pass)) return false;
  const x = idxX(i);
  const y = idxY(i);
  const bomb = bombAt(state, x, y);
  if (bomb && !me.powers.bomb_pass && !bomb.passingIds.includes(me.id)) return false;
  if (avoidBad && state.pickups.some((p) => p.x === x && p.y === y && BAD_PICKUPS.includes(p.type)))
    return false;
  return true;
}

/** Time-aware BFS: every tile the bomber can reach without touching a flame on the way. */
function explore(
  state: GameState,
  me: Bomber,
  d: DangerGrid,
  avoidBad: boolean,
  blocked?: ReadonlySet<number>,
): Reach {
  const stepSec = 1 / Math.max(0.5, effectiveSpeed(me));
  const steps = new Int16Array(TILE_COUNT).fill(-1);
  const time = new Float64Array(TILE_COUNT);
  const parent = new Int16Array(TILE_COUNT).fill(-1);
  const teleport = new Uint8Array(TILE_COUNT);
  const tx = bomberTileX(me);
  const ty = bomberTileY(me);
  const startTile = idx(tx, ty);
  const offset = Math.abs(me.x - (tx + 0.5)) + Math.abs(me.y - (ty + 0.5));
  steps[startTile] = 0;
  time[startTile] = me.stunTimer + offset * stepSec;
  const order = [startTile];
  for (let q = 0; q < order.length; q++) {
    const cur = order[q];
    if (teleport[cur]) continue;
    const cx = idxX(cur);
    const cy = idxY(cur);
    for (const dir of DIRECTIONS) {
      const [dx, dy] = DIR_VEC[dir];
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inInterior(nx, ny)) continue;
      const n = idx(nx, ny);
      if (steps[n] >= 0 || !passable(state, me, n, avoidBad, blocked)) continue;
      const arrival = time[cur] + stepSec;
      if (lethal(d, n, arrival - 0.5 * stepSec, arrival + 0.5 * stepSec)) continue;
      steps[n] = steps[cur] + 1;
      time[n] = arrival;
      parent[n] = cur;
      order.push(n);
      const partner = warpPartner(state, nx, ny);
      if (partner && me.warpCooldown <= arrival) {
        teleport[n] = 1;
        const p = idx(partner.x, partner.y);
        if (steps[p] < 0 && !lethal(d, p, arrival, arrival + 0.5 * stepSec)) {
          steps[p] = steps[n];
          time[p] = arrival;
          parent[p] = n;
          order.push(p);
        }
      }
    }
  }
  return { steps, time, parent, teleport, order, stepSec };
}

function pathTo(reach: Reach, goal: number): number[] {
  const path: number[] = [];
  for (let i = goal; reach.steps[i] > 0; i = reach.parent[i]) path.push(i);
  return path.reverse();
}

/** The quickest path to a tile that will never burn, or null. */
function findEscape(reach: Reach, d: DangerGrid, strict: boolean): number[] | null {
  // Among the nearest never-burning tiles (within one extra step), prefer the one with the most safe
  // neighbours so the CPU doesn't hide in a dead end a rival can seal.
  let best = -1;
  let bestScore = Number.NEGATIVE_INFINITY;
  let firstSteps = -1;
  for (const i of reach.order) {
    if (reach.teleport[i] || d.start[i] !== Number.POSITIVE_INFINITY) continue;
    if (firstSteps < 0) firstSteps = reach.steps[i];
    if (reach.steps[i] > firstSteps + 1) break;
    let open = 0;
    for (const dir of DIRECTIONS) {
      const [dx, dy] = DIR_VEC[dir];
      const n = idx(idxX(i) + dx, idxY(i) + dy);
      if (reach.steps[n] >= 0 && d.start[n] === Number.POSITIVE_INFINITY) open++;
    }
    const score = open - (reach.steps[i] - firstSteps) * 1.5;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  if (best >= 0) return pathTo(reach, best);
  if (strict) return null;
  for (const i of reach.order) {
    if (!reach.teleport[i] && safeStay(d, i, reach.time[i] - 0.5 * reach.stepSec)) return pathTo(reach, i);
  }
  // Nowhere is safe: buy the most time.
  for (const i of reach.order) {
    if (reach.teleport[i]) continue;
    if (best < 0 || d.start[i] > d.start[best]) best = i;
  }
  return best < 0 ? null : pathTo(reach, best);
}

/** Escape search that steps on a bad pickup rather than die. */
function planEscape(
  state: GameState,
  me: Bomber,
  d: DangerGrid,
  tune: Tuning,
  strict: boolean,
  blocked?: ReadonlySet<number>,
): number[] | null {
  if (tune.avoidBadPickups) {
    const clean = findEscape(explore(state, me, d, true, blocked), d, true);
    if (clean) return clean;
  }
  return findEscape(explore(state, me, d, false, blocked), d, strict);
}

/** Whether walking `path` from where the bomber stands avoids every flame and ends somewhere safe. */
function pathStillSafe(me: Bomber, path: readonly number[], d: DangerGrid): boolean {
  if (path.length === 0) return false;
  const stepSec = 1 / Math.max(0.5, effectiveSpeed(me));
  const first = path[0];
  const offset = Math.abs(me.x - (idxX(first) + 0.5)) + Math.abs(me.y - (idxY(first) + 0.5));
  let t = me.stunTimer + offset * stepSec;
  for (let k = 0; k < path.length; k++) {
    if (k > 0) t += stepSec;
    if (lethal(d, path[k], t - 0.5 * stepSec, t + 0.5 * stepSec)) return false;
  }
  return safeStay(d, path[path.length - 1], t);
}

// --- Evaluation ----------------------------------------------------------------------------------------

/** Board facts shared by every evaluation in one `cpuInput` call. */
interface Context {
  /** Tiles that stop a blast: grounded bombs and pickups. */
  stoppers: Set<number>;
  /** Rivals that can be hurt, by the tile they stand on. */
  targets: Map<number, Bomber[]>;
  crumbling: Set<number>;
}

function buildContext(state: GameState, me: Bomber): Context {
  const stoppers = new Set<number>();
  for (const b of state.bombs)
    if (b.motion === null || b.motion.type === 'slide') stoppers.add(idx(b.tx, b.ty));
  for (const p of state.pickups) stoppers.add(idx(p.x, p.y));
  const targets = new Map<number, Bomber[]>();
  for (const o of rivals(state, me)) {
    if (o.invulnTimer > 0 || o.vestTimer > 0) continue;
    const t = idx(bomberTileX(o), bomberTileY(o));
    targets.set(t, [...(targets.get(t) ?? []), o]);
  }
  const crumbling = new Set(state.crumbles.map((c) => idx(c.x, c.y)));
  return { stoppers, targets, crumbling };
}

function rivals(state: GameState, me: Bomber): Bomber[] {
  return state.bombers.filter((o) => o.alive && o.id !== me.id);
}

/** How worthwhile a bomb dropped on `tile` would be: soft blocks it breaks plus rivals in its cross. */
function bombValue(
  state: GameState,
  me: Bomber,
  ctx: Context,
  tile: number,
  d: DangerGrid,
  tune: Tuning,
): number {
  const cross = blastTiles(state, tile, effectiveRange(me), me.bombKind === 'pierce', ctx.stoppers);
  let value = 0;
  for (const i of cross) {
    if (state.tiles[i] === 'soft' && d.start[i] === Number.POSITIVE_INFINITY && !ctx.crumbling.has(i))
      value += 1;
    for (const o of ctx.targets.get(i) ?? []) {
      value += 1 + 2 * tune.huntWeight + (state.mode === 'coin_rush' ? o.coins * 0.02 : 0);
    }
  }
  return value;
}

function pickupValue(state: GameState, me: Bomber, type: PowerUpType): number {
  if (BAD_PICKUPS.includes(type)) return 0.3;
  if (type === 'speed_up' && me.speed >= me.maxSpeed) return 0.2;
  if (type === 'bomb_up' && me.maxBombs >= me.capBombs) return 0.2;
  if ((type === 'fire_up' || type === 'full_fire') && me.range >= me.capRange) return 0.2;
  if (state.mode === 'coin_rush') return 1.5;
  return 2.5;
}

/** Picks the most valuable reachable safe tile and sets the brain's path toward it. */
function chooseGoal(
  state: GameState,
  me: Bomber,
  ctx: Context,
  brain: CpuBrain,
  tune: Tuning,
  d: DangerGrid,
  reach: Reach,
) {
  const cur = reach.order[0];
  brain.bombAt = null;
  const safeTiles = reach.order.filter((i) => !reach.teleport[i] && safeStay(d, i, reach.time[i]));
  if (safeTiles.length === 0) return;

  if (tune.wanderChance > 0 && random(state) < tune.wanderChance) {
    const near = safeTiles.filter((i) => reach.steps[i] <= 6);
    const target = near[randomInt(state, near.length)];
    setGoal(brain, reach, target, 'wander');
    return;
  }

  const canBomb = canDropBombs(me) && me.activeBombs < me.maxBombs && me.carryingBombId === null;
  let best = -1;
  let bestScore = 0;
  let bestGoal: CpuBrain['goal'] = 'idle';
  let bestBomb = false;
  for (const i of safeTiles) {
    const x = idxX(i);
    const y = idxY(i);
    const distCost = 1 + reach.steps[i] * 0.35;
    let value = 0;
    let goal: CpuBrain['goal'] = 'idle';
    let bomb = false;
    const pickup = state.pickups.find((p) => p.x === x && p.y === y);
    if (pickup) {
      value += pickupValue(state, me, pickup.type);
      goal = 'pickup';
    }
    if (state.mode === 'coin_rush') {
      for (const c of state.coins) if (c.tx === x && c.ty === y) value += 1 + c.value * 0.5;
      for (const p of state.parachutes) {
        if (p.x === x && p.y === y && p.timer <= reach.time[i] + 1) value += 1 + (p.kind === 'bag' ? 12 : 2);
      }
      if (value > 0 && goal === 'idle') goal = 'coin';
    }
    if (canBomb && i !== brain.avoidTile && !bombAt(state, x, y)) {
      const v = bombValue(state, me, ctx, i, d, tune);
      if (v > 0) {
        value += v;
        bomb = true;
        if (goal === 'idle') goal = 'block';
      }
    }
    const score = value / distCost;
    if (score > bestScore) {
      bestScore = score;
      best = i;
      bestGoal = goal;
      bestBomb = bomb;
    }
  }

  if (best >= 0) {
    setGoal(brain, reach, best, bestGoal);
    if (bestBomb) brain.bombAt = best;
    return;
  }

  // Nothing to grab or blow up: close in on the nearest rival (or idle near home).
  const targets = rivals(state, me);
  if (targets.length === 0 || random(state) >= Math.max(0.3, tune.huntWeight)) {
    const near = safeTiles.filter((i) => reach.steps[i] <= 4);
    setGoal(brain, reach, near[randomInt(state, near.length)], 'wander');
    return;
  }
  let target = cur;
  let targetScore = Number.POSITIVE_INFINITY;
  for (const i of safeTiles) {
    const x = idxX(i);
    const y = idxY(i);
    const gap = Math.min(...targets.map((o) => Math.abs(bomberTileX(o) - x) + Math.abs(bomberTileY(o) - y)));
    const score = gap + reach.steps[i] * 0.05;
    if (score < targetScore) {
      targetScore = score;
      target = i;
    }
  }
  setGoal(brain, reach, target, 'enemy');
}

function setGoal(brain: CpuBrain, reach: Reach, tile: number, goal: CpuBrain['goal']) {
  brain.path = pathTo(reach, tile);
  brain.goal = brain.path.length > 0 ? goal : 'idle';
  brain.goalTile = tile;
  brain.stuckTimer = 0;
}

// --- Actions -------------------------------------------------------------------------------------------

function ownBombSource(state: GameState, me: Bomber, tile: number): BlastSource {
  const kind = me.bombKind === 'remote' && me.curse?.type === 'short_fuse' ? 'standard' : me.bombKind;
  return {
    tile,
    range: effectiveRange(me),
    pierce: kind === 'pierce',
    time: kind === 'remote' ? AI_OWN_REMOTE_FUSE : effectiveFuse(me),
    linger: lingerOf(state, me.id),
  };
}

/** Drops a bomb on the current tile if the CPU can still get away afterwards. Returns true if it did. */
function tryBomb(state: GameState, me: Bomber, brain: CpuBrain, tune: Tuning, out: InputState): boolean {
  if (
    !canDropBombs(me) ||
    me.activeBombs >= Math.min(me.maxBombs, tune.bombsOut) ||
    me.carryingBombId !== null
  )
    return false;
  const tile = idx(bomberTileX(me), bomberTileY(me));
  if (bombAt(state, idxX(tile), idxY(tile))) return false;
  const hd = computeDanger(state, me, Number.POSITIVE_INFINITY, tune.suddenDeathLookahead, [
    ownBombSource(state, me, tile),
  ]);
  const route = planEscape(state, me, hd, tune, true);
  if (!route) return false;
  out.bombPressed = true;
  brain.path = route;
  brain.goal = 'escape';
  brain.goalTile = route.at(-1) ?? tile;
  brain.bombAt = null;
  brain.stuckTimer = 0;
  return true;
}

function rivalInLine(
  state: GameState,
  me: Bomber,
  fromX: number,
  fromY: number,
  dir: Direction,
  maxDist: number,
) {
  const [dx, dy] = DIR_VEC[dir];
  for (let k = 1; k <= maxDist; k++) {
    const x = fromX + dx * k;
    const y = fromY + dy * k;
    if (tileAt(state, x, y) !== 'floor') return false;
    const o = bomberAtTile(state, x, y, me.id);
    if (o) return true;
  }
  return false;
}

/** Hard/Normal: Line Bomb toward a rival in front while standing on your own bomb. */
function tryLineBomb(state: GameState, me: Bomber, brain: CpuBrain, tune: Tuning, out: InputState): boolean {
  if (!me.powers.line_bomb || me.activeBombs >= me.maxBombs || !canDropBombs(me)) return false;
  const tx = bomberTileX(me);
  const ty = bomberTileY(me);
  const under = bombAt(state, tx, ty);
  if (!under || under.motion !== null || under.ownerId !== me.id) return false;
  if (!rivalInLine(state, me, tx, ty, me.facing, 8)) return false;
  const [dx, dy] = DIR_VEC[me.facing];
  const extra: BlastSource[] = [];
  for (let k = 1; me.activeBombs + extra.length < me.maxBombs; k++) {
    const x = tx + dx * k;
    const y = ty + dy * k;
    if (tileAt(state, x, y) !== 'floor' || bombAt(state, x, y) || bomberAtTile(state, x, y)) break;
    extra.push(ownBombSource(state, me, idx(x, y)));
  }
  if (extra.length === 0) return false;
  const hd = computeDanger(state, me, Number.POSITIVE_INFINITY, tune.suddenDeathLookahead, extra);
  const route = planEscape(state, me, hd, tune, true, new Set(extra.map((e) => e.tile)));
  if (!route || random(state) >= tune.trickChance) return false;
  out.specialPressed = true;
  brain.path = route;
  brain.goal = 'escape';
  brain.goalTile = route.at(-1) ?? idx(tx, ty);
  return true;
}

/** Detonates the oldest remote bomb once the CPU is clear of it and it would hit something (or is stale). */
function tryDetonate(
  state: GameState,
  me: Bomber,
  ctx: Context,
  brain: CpuBrain,
  tune: Tuning,
  d: DangerGrid,
  out: InputState,
): void {
  if (!me.powers.remote_control) return;
  let oldest: Bomb | null = null;
  for (const bomb of state.bombs) {
    if (bomb.ownerId !== me.id || bomb.kind !== 'remote' || Number.isFinite(bomb.fuse)) continue;
    if (bomb.motion !== null && bomb.motion.type !== 'slide') continue;
    if (
      !oldest ||
      bomb.placedTick < oldest.placedTick ||
      (bomb.placedTick === oldest.placedTick && bomb.id < oldest.id)
    )
      oldest = bomb;
  }
  if (!oldest) return;
  const cross = blastTiles(state, idx(oldest.tx, oldest.ty), oldest.range, false, ctx.stoppers);
  const hitsRival = cross.some((t) => ctx.targets.has(t));
  const ready =
    oldest.age > AI_REMOTE_MAX_AGE || (hitsRival && random(state) < Math.max(0.3, tune.trickChance));
  if (!ready) return;
  // Every tile the bomber touches or is about to step into must stay out of the blast.
  const near = new Set<number>(brain.path.slice(0, 1));
  for (const ox of [-0.5, 0, 0.5]) {
    for (const oy of [-0.5, 0, 0.5]) near.add(idx(Math.floor(me.x + ox), Math.floor(me.y + oy)));
  }
  const after = computeDanger(state, me, Number.POSITIVE_INFINITY, false, [], { bombId: oldest.id, time: 0 });
  for (const t of near) {
    if (after.start[t] < d.start[t] - 1e-6 || after.start[t] < 1) return;
  }
  out.detonatePressed = true;
}

/** Normal/Hard: kick an adjacent bomb at a rival standing in line behind it. */
function tryKick(state: GameState, me: Bomber, brain: CpuBrain, tune: Tuning): boolean {
  if (!me.powers.bomb_kick || tune.trickChance <= 0) return false;
  const tx = bomberTileX(me);
  const ty = bomberTileY(me);
  for (const dir of DIRECTIONS) {
    const [dx, dy] = DIR_VEC[dir];
    const bomb = bombAt(state, tx + dx, ty + dy);
    if (!bomb || bomb.motion !== null || bomb.passingIds.includes(me.id)) continue;
    if (!rivalInLine(state, me, tx + dx, ty + dy, dir, 7)) continue;
    if (random(state) >= tune.trickChance) return false;
    brain.pushDir = dir;
    brain.path = [];
    brain.goal = 'kick';
    return true;
  }
  return false;
}

// --- Steering ------------------------------------------------------------------------------------------

function press(out: InputState, dir: Direction) {
  out[dir] = true;
}

function centerOn(me: Bomber, tile: number, out: InputState) {
  const ox = me.x - (idxX(tile) + 0.5);
  const oy = me.y - (idxY(tile) + 0.5);
  if (Math.abs(ox) >= Math.abs(oy) && Math.abs(ox) > 0.12) press(out, ox > 0 ? 'left' : 'right');
  else if (Math.abs(oy) > 0.12) press(out, oy > 0 ? 'up' : 'down');
}

/** Presses toward the next path tile; returns false if the path no longer makes sense. */
function steer(state: GameState, me: Bomber, cur: number, next: number, out: InputState): boolean {
  const cx = idxX(cur);
  const cy = idxY(cur);
  const nx = idxX(next);
  const ny = idxY(next);
  if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) {
    const partner = warpPartner(state, cx, cy);
    if (partner && idx(partner.x, partner.y) === next) {
      centerOn(me, cur, out);
      return true;
    }
    return false;
  }
  if (nx !== cx) {
    const offset = me.y - (cy + 0.5);
    if (Math.abs(offset) > 0.35) press(out, offset > 0 ? 'up' : 'down');
    else press(out, nx > cx ? 'right' : 'left');
  } else {
    const offset = me.x - (cx + 0.5);
    if (Math.abs(offset) > 0.35) press(out, offset > 0 ? 'left' : 'right');
    else press(out, ny > cy ? 'down' : 'up');
  }
  return true;
}

function applyReverse(me: Bomber, out: InputState): InputState {
  if (me.curse?.type !== 'reverse') return out;
  return { ...out, up: out.down, down: out.up, left: out.right, right: out.left };
}

// --- Entry point ---------------------------------------------------------------------------------------

/**
 * The CPU's controls for this tick. Call once per tick per CPU (it advances the brain's timers).
 * `difficulty` defaults to the bomber's own difficulty.
 */
export function cpuInput(state: GameState, id: BomberId, difficulty?: CpuDifficulty): InputState {
  const me = bomberById(state, id);
  const out: InputState = { ...EMPTY_INPUT };
  if (!me?.alive || state.phase !== 'playing') return out;
  const tier = difficulty ?? me.difficulty;
  const tune = AI_TUNING[tier];
  let brain = state.brains[id];
  if (!brain) {
    brain = createBrain();
    state.brains[id] = brain;
  }
  brain.thinkTimer -= FIXED_DT;
  if (brain.avoidTimer > 0) {
    brain.avoidTimer -= FIXED_DT;
    if (brain.avoidTimer <= 0) brain.avoidTile = null;
  }
  if (me.stunTimer > 0) return out;

  const cur = idx(bomberTileX(me), bomberTileY(me));
  while (brain.path.length > 0 && brain.path[0] === cur) brain.path.shift();
  if (brain.path.length > 0 && !me.moving) {
    brain.stuckTimer += FIXED_DT;
    if (brain.stuckTimer > AI_STUCK_SEC) {
      brain.path = [];
      brain.goal = 'idle';
      brain.thinkTimer = 0;
    }
  } else {
    brain.stuckTimer = 0;
  }
  if (brain.path.length === 0 && brain.goal !== 'kick')
    brain.goal = brain.goal === 'escape' ? 'escape' : 'idle';

  const thinking = brain.thinkTimer <= 0;
  const watching = thinking || tier !== 'easy' || brain.goal === 'escape';
  let replan = false;
  let busy = false;

  if (watching) {
    const d = baseDanger(state, me, tune);
    const inDanger = d.start[cur] < Number.POSITIVE_INFINITY;
    const stepSec = 1 / Math.max(0.5, effectiveSpeed(me));
    const next = brain.path[0];
    const nextLethal = next !== undefined && lethal(d, next, 0, 1.5 * stepSec);

    if (inDanger) {
      if (!pathStillSafe(me, brain.path, d)) {
        const route = planEscape(state, me, d, tune, false);
        brain.path = route ?? [];
        brain.goal = 'escape';
        brain.goalTile = route?.at(-1) ?? cur;
        brain.bombAt = null;
        brain.pushDir = null;
      }
      busy = brain.goal === 'escape';
    } else {
      if (brain.goal === 'escape') brain.goal = brain.path.length > 0 ? 'escape' : 'idle';
      if (nextLethal) {
        brain.path = [];
        brain.goal = 'idle';
        replan = true;
      }
    }

    if (thinking || replan) {
      const ctx = buildContext(state, me);
      brain.thinkTimer = tune.thinkInterval;
      tryDetonate(state, me, ctx, brain, tune, d, out);
      if (!busy && brain.pushDir) {
        const [dx, dy] = DIR_VEC[brain.pushDir];
        const bomb = bombAt(state, bomberTileX(me) + dx, bomberTileY(me) + dy);
        if (!bomb || bomb.motion !== null) {
          brain.pushDir = null;
          brain.goal = 'idle';
        }
      }
      if (!busy && !brain.pushDir) {
        if (tune.trickChance > 0 && tryLineBomb(state, me, brain, tune, out)) busy = true;
        else if (brain.bombAt === cur && brain.path.length === 0) {
          if (bombValue(state, me, ctx, cur, d, tune) <= 0 || !tryBomb(state, me, brain, tune, out)) {
            brain.avoidTile = cur;
            brain.avoidTimer = 2;
            brain.bombAt = null;
          } else {
            busy = true;
          }
        } else if (bombValue(state, me, ctx, cur, d, tune) > 0 && random(state) < tune.aggression) {
          busy = tryBomb(state, me, brain, tune, out);
        }
        if (!busy && tryKick(state, me, brain, tune)) busy = true;
        if (!busy && brain.goalTile !== null && brain.bombAt !== null && brain.path.length > 0) {
          if (bombValue(state, me, ctx, brain.bombAt, d, tune) <= 0) brain.path = [];
        }
        if (!busy && (brain.path.length === 0 || brain.goal === 'enemy' || brain.goal === 'wander')) {
          chooseGoal(state, me, ctx, brain, tune, d, explore(state, me, d, tune.avoidBadPickups));
        }
      }
    }
  }

  if (brain.pushDir) {
    press(out, brain.pushDir);
  } else if (brain.path.length > 0) {
    if (!steer(state, me, cur, brain.path[0], out)) {
      brain.path = [];
      brain.thinkTimer = 0;
      centerOn(me, cur, out);
    }
  } else {
    centerOn(me, cur, out);
  }
  return applyReverse(me, out);
}
