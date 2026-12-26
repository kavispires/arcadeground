/** Shared building blocks for boss scripts: move definitions, hops, hazards and zones. */
import { ARENA_LEFT, ARENA_RIGHT, PROJECTILE_GRAVITY } from '../constants';
import { makeProjectile, type ProjectileInit } from '../projectiles';
import { extraBurst } from '../scaling';
import type {
  ArenaId,
  BattleState,
  BossState,
  Platform,
  PlayerState,
  Projectile,
  Zone,
  ZoneKind,
} from '../types';

export type Ctx = { s: BattleState; b: BossState; p: PlayerState };

export type Target = { x: number; y: number; peak?: number; time?: number };

/**
 * One boss move: optional reposition hop, telegraph wind-up, the attack itself, then a stomp
 * opening. Times are baseline seconds; the rank curve scales them.
 */
export type MoveDef = {
  id: string;
  to?: (c: Ctx) => Target | null;
  telegraph: number;
  duration: number;
  opening: number;
  start?: (c: Ctx) => void;
  /** Runs every step of the attack; `t` is seconds since the attack began. Return true to end early. */
  tick?: (c: Ctx, t: number, dt: number) => boolean | undefined;
};

export type BossScript = {
  arena: ArenaId;
  /** Baseline idle seconds between moves (scaled by the cooldown multiplier). */
  rest: number;
  home: Target;
  /** Static platforms for the arena. */
  platforms: Omit<Platform, 'id'>[];
  phases: MoveDef[][];
  /** Chooses the next move; defaults to cycling the phase's list in order. */
  pick?: (c: Ctx, phase: number) => MoveDef;
  enterPhase?: (c: Ctx, phase: number) => void;
  passive?: (c: Ctx, dt: number) => void;
};

export const LEFT = ARENA_LEFT + 60;
export const RIGHT = ARENA_RIGHT - 60;
export const CENTER = (ARENA_LEFT + ARENA_RIGHT) / 2;

export const clampX = (x: number, margin = 30) =>
  Math.max(ARENA_LEFT + margin, Math.min(ARENA_RIGHT - margin, x));

export const speed = (c: Ctx) => c.b.scaling.speedMult;

/** Base count plus the rank curve's extra projectile for this phase. */
export const burst = (c: Ctx, base: number) => base + extraBurst(c.b.scaling, Math.min(3, c.b.phase));

export const towardPlayer = (c: Ctx): 1 | -1 => (c.p.x >= c.b.x ? 1 : -1);

/** Boss hand/mouth height. */
export const chestY = (b: BossState) => b.y - b.height * 0.6;

export function hazard(c: Ctx, init: Omit<ProjectileInit, 'owner'>): Projectile {
  return makeProjectile(c.s, { owner: 'boss', ...init });
}

/** Vertical speed for a straight shot from (x, y) moving at `vx` to cross the player's chest. */
export function aimVy(c: Ctx, x: number, y: number, vx: number): number {
  const time = Math.max(0.25, Math.abs(c.p.x - x) / Math.max(1, Math.abs(vx)));
  const dy = c.p.y - 14 - y;
  return Math.max(-160, Math.min(160, dy / time));
}

/**
 * Vertical speed for a boomerang thrown from (x, y) at horizontal speed `vx`. Both axes slow down
 * together on the way out, so the card flies a straight line toward the player's chest.
 */
export function boomerangVy(c: Ctx, x: number, y: number, vx: number): number {
  const dx = Math.max(24, Math.abs(c.p.x - x));
  return Math.max(-0.8, Math.min(0.8, (c.p.y - 14 - y) / dx)) * Math.abs(vx);
}

/** A floor-hugging, spin-bounceable spark or ball that travels toward `dir`. */
export function floorShot(
  c: Ctx,
  kind: string,
  dir: number,
  vx: number,
  radius = 5,
  bounceable = true,
): Projectile {
  return hazard(c, {
    kind,
    behavior: 'roll',
    x: c.b.x + dir * (c.b.width / 2),
    y: c.s.floorY - radius,
    vx: vx * dir * speed(c),
    radius,
    ttl: 6,
    isSpinBounceable: bounceable,
  });
}

/** Lobs an arcing hazard from (x, y) to land near `targetX` with the given apex rise. */
export function lob(
  c: Ctx,
  kind: string,
  x: number,
  y: number,
  targetX: number,
  rise: number,
  extra: Partial<Projectile> = {},
): Projectile {
  const g = PROJECTILE_GRAVITY * 0.7;
  const vy = -Math.sqrt(2 * g * Math.max(10, rise));
  const up = -vy / g;
  const down = Math.sqrt((2 * Math.max(1, c.s.floorY - (y - rise))) / g);
  const flight = (up + down) / speed(c);
  return hazard(c, {
    kind,
    behavior: 'arc',
    x,
    y,
    vx: (targetX - x) / Math.max(0.3, flight),
    vy: vy * speed(c),
    gravity: g * speed(c) * speed(c),
    radius: 6,
    ttl: 5,
    isSpinBounceable: true,
    ...extra,
  });
}

/** Something dropping straight down from the ceiling at x. */
export function dropFrom(
  c: Ctx,
  kind: string,
  x: number,
  delay = 0,
  extra: Partial<Projectile> = {},
): Projectile {
  return hazard(c, {
    kind,
    behavior: 'arc',
    x: clampX(x, 20),
    y: 20 - delay * 160,
    vy: 30,
    gravity: 420 * speed(c),
    radius: 7,
    ttl: 5,
    isSpinBounceable: true,
    ...extra,
  });
}

export function zone(
  c: Ctx,
  kind: ZoneKind,
  x: number,
  w: number,
  h: number,
  warn: number,
  ttl: number,
  vx = 0,
  y = c.s.floorY - h,
): Zone {
  const z: Zone = { id: c.s.nextId++, kind, x, y, w, h, warn, ttl, vx, age: 0 };
  c.s.zones.push(z);
  return z;
}

/** A ground slam: a brief floor tremor (stuns grounded players) and a screen-shake event. */
export function slam(c: Ctx): void {
  zone(c, 'tremor', ARENA_LEFT, ARENA_RIGHT - ARENA_LEFT, 6, 0, 0.22);
  c.s.events.push({ type: 'slam', x: c.b.x, y: c.b.y });
}

/** Shockwaves running out along the floor both ways (jump over them). */
export function shockwaves(c: Ctx, vx = 190): void {
  for (const dir of [-1, 1]) {
    hazard(c, {
      kind: 'shockwave',
      behavior: 'shockwave',
      x: c.b.x + dir * (c.b.width / 2 + 4),
      y: c.s.floorY - 6,
      vx: vx * dir * speed(c),
      radius: 6,
      ttl: 3,
    });
  }
}

/** Starts an anchored hop: the landing point never moves; the speed multiplier only shortens the flight. */
export function startHop(c: Ctx, to: Target): void {
  const b = c.b;
  const duration = (to.time ?? 0.55) / speed(c);
  b.hop = {
    fromX: b.x,
    fromY: b.y,
    toX: clampX(to.x),
    toY: to.y,
    time: 0,
    duration,
    peak: to.peak ?? 46,
  };
  b.facing = to.x >= b.x ? 1 : -1;
  b.memo.ride = 0;
}

/** Advances a hop; returns true on landing. */
export function stepHop(b: BossState, dt: number): boolean {
  const hop = b.hop;
  if (!hop) return true;
  hop.time = Math.min(hop.duration, hop.time + dt);
  const u = hop.time / hop.duration;
  b.x = hop.fromX + (hop.toX - hop.fromX) * u;
  b.y = hop.fromY + (hop.toY - hop.fromY) * u - hop.peak * 4 * u * (1 - u);
  if (hop.time >= hop.duration) {
    b.x = hop.toX;
    b.y = hop.toY;
    b.hop = null;
    b.memo.air = 0;
    return true;
  }
  return false;
}

/** Finds the static/moving platform whose top is at `y` under `x`, if any. */
export function platformAt(s: BattleState, x: number, y: number): Platform | undefined {
  return s.platforms.find((pl) => Math.abs(pl.y - y) < 1 && x >= pl.x - pl.w / 2 && x <= pl.x + pl.w / 2);
}

/** Teleports the boss, reporting both ends for the sparkle effect. */
export function teleport(c: Ctx, x: number, y: number): void {
  c.s.events.push({ type: 'teleport', fromX: c.b.x, fromY: c.b.y, x, y });
  c.b.x = x;
  c.b.y = y;
  c.b.memo.air = 0;
  c.b.memo.ride = 0;
}

/** Repeats `fire` every `every` seconds of attack time, `count` times, starting at `delay`. */
export function every(
  t: number,
  dt: number,
  delay: number,
  gap: number,
  count: number,
  fire: (i: number) => void,
): void {
  for (let i = 0; i < count; i++) {
    const at = delay + i * gap;
    // `t` is measured after the step, so a shot due at 0 fires on the first tick.
    if (t >= at && (t - dt < at || (at <= 0 && t - dt <= 0))) fire(i);
  }
}

/** Chains two moves into one back-to-back combo (final boss Phase 5 medley). */
export function chain(a: MoveDef, b: MoveDef): MoveDef {
  return {
    id: `${a.id}+${b.id}`,
    to: a.to,
    telegraph: a.telegraph,
    duration: a.duration + b.duration,
    opening: Math.max(a.opening, b.opening),
    start: a.start,
    tick: (c, t, dt) => {
      if (t < a.duration) {
        a.tick?.(c, t, dt);
        return false;
      }
      const tb = t - a.duration;
      if (tb - dt < 0) {
        c.s.events.push({ type: 'telegraph', move: b.id });
        b.start?.(c);
      }
      return b.tick?.(c, tb, dt) ?? false;
    },
  };
}

/** Lands the boss on the floor when an attack leaves it airborne. */
export function floorTarget(c: Ctx): Target {
  return { x: clampX(c.b.x), y: c.s.floorY, peak: 10, time: 0.45 };
}
