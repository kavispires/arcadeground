/**
 * Projectile physics (spec §7). Player shots are the nine signature projectiles plus Chaos Shot;
 * boss hazards reuse the same behaviours. Pure: callers pass the battle state and an id source.
 */
import type { ProjectileKind } from './characters';
import { CHARACTERS } from './characters';
import {
  ARENA_LEFT,
  ARENA_RIGHT,
  D20_CRIT_CHANCE,
  FLOOR_Y,
  PROJECTILE_GRAVITY,
  SHOT_DAMAGE,
} from './constants';
import { pick, random } from './prng';
import type { BattleState, CharacterId, Facing, Projectile, ProjectileBehavior } from './types';

/** The nine single-hero kinds Chaos Shot draws from. */
export const CHAOS_POOL: readonly Exclude<ProjectileKind, 'chaos'>[] = [
  'bolt',
  'soccer',
  'd20',
  'note',
  'star',
  'splash',
  'card',
  'ring',
  'mug',
];

export type ProjectileInit = Partial<Projectile> &
  Pick<Projectile, 'owner' | 'kind' | 'behavior' | 'x' | 'y'>;

export function makeProjectile(s: BattleState, init: ProjectileInit): Projectile {
  const projectile: Projectile = {
    id: s.nextId++,
    vx: 0,
    vy: 0,
    radius: 5,
    damage: SHOT_DAMAGE,
    bouncesLeft: 0,
    age: 0,
    ttl: 3,
    gravity: 0,
    isSpinBounceable: false,
    angle: 0,
    dead: false,
    ...init,
  };
  s.projectiles.push(projectile);
  return projectile;
}

/** Spawns a hero's projectile from the hand at (x, y). Returns the kind actually thrown. */
export function spawnPlayerShot(
  s: BattleState,
  heroId: CharacterId,
  x: number,
  y: number,
  facing: Facing,
  grounded: boolean,
): ProjectileKind {
  let kind = CHARACTERS[heroId].projectile;
  if (kind === 'chaos') kind = pick(s, CHAOS_POOL);
  const base = { owner: 'player' as const, kind, x, y };
  switch (kind) {
    case 'bolt':
      makeProjectile(s, {
        ...base,
        behavior: 'ricochet',
        vx: 330 * facing,
        radius: 4,
        bouncesLeft: 2,
        ttl: 2.2,
      });
      break;
    case 'soccer':
      makeProjectile(s, {
        ...base,
        behavior: 'bounce',
        vx: 210 * facing,
        vy: -110,
        gravity: PROJECTILE_GRAVITY,
        radius: 5,
        bouncesLeft: 5,
        bounceVy: 250,
        ttl: 3,
      });
      break;
    case 'd20': {
      const crit = random(s) < D20_CRIT_CHANCE;
      makeProjectile(s, {
        ...base,
        behavior: 'arc',
        vx: 120 * facing,
        vy: -360,
        gravity: PROJECTILE_GRAVITY,
        radius: 6,
        damage: crit ? 2 : SHOT_DAMAGE,
        crit,
        ttl: 3,
      });
      break;
    }
    case 'note':
      makeProjectile(s, {
        ...base,
        behavior: 'wave',
        vx: 160 * facing,
        baseY: y,
        amp: 6,
        radius: 4,
        ttl: 2.6,
      });
      break;
    case 'star':
      makeProjectile(s, { ...base, behavior: 'homing', vx: 125 * facing, vy: -20, radius: 5, ttl: 3.2 });
      break;
    case 'splash':
      makeProjectile(s, {
        ...base,
        behavior: 'split',
        vx: 150 * facing,
        vy: -210,
        gravity: PROJECTILE_GRAVITY,
        radius: 6,
      });
      break;
    case 'card':
      makeProjectile(s, {
        ...base,
        behavior: 'boomerang',
        vx: 340 * facing,
        radius: 5,
        ttl: 3,
        returnPhase: false,
        hasHitOut: false,
        hasHitBack: false,
      });
      break;
    case 'ring':
      if (grounded) {
        makeProjectile(s, {
          ...base,
          y: FLOOR_Y - 4,
          behavior: 'skim',
          vx: 260 * facing,
          radius: 5,
          ttl: 2.2,
        });
      } else {
        makeProjectile(s, {
          ...base,
          behavior: 'skim',
          vx: 220 * facing,
          vy: 160,
          gravity: PROJECTILE_GRAVITY,
          radius: 5,
          bouncesLeft: 1,
          bounceVy: 260,
          ttl: 2.4,
        });
      }
      break;
    case 'mug':
      makeProjectile(s, { ...base, behavior: 'flutter', vx: 120 * facing, vy: -95, radius: 6, ttl: 2.4 });
      break;
  }
  return kind;
}

/** Where a homing/returning projectile is steering this step. */
/** Outbound slowdown of boomerangs; total outbound travel is the launch speed / drag. */
export const BOOMERANG_DRAG = 3.4;

export type Steer = { targetX: number; targetY: number; ownerX: number; ownerY: number };

/**
 * Advances one projectile by dt. Returns droplets to spawn when a splash glob bursts on the floor.
 * Floor-landing effects for boss hazards are reported through `onLand`.
 */
export function stepProjectile(
  s: BattleState,
  p: Projectile,
  dt: number,
  steer: Steer,
  onLand?: (p: Projectile) => void,
): void {
  p.age += dt;
  p.angle += dt * (p.behavior === 'roll' ? p.vx / Math.max(4, p.radius) : 10);
  if (p.age >= p.ttl) {
    p.dead = true;
    return;
  }
  const behavior: ProjectileBehavior = p.behavior;
  switch (behavior) {
    case 'wave': {
      p.x += p.vx * dt;
      const amp = (p.amp ?? 6) + (p.owner === 'player' ? p.age * 14 : 0);
      p.y = (p.baseY ?? p.y) + Math.sin(p.age * 8) * amp;
      if (p.owner === 'player') p.radius = Math.min(10, 4 + p.age * 4);
      break;
    }
    case 'grow':
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.radius = Math.min(p.amp ?? 18, p.radius + dt * 14);
      break;
    case 'homing': {
      const speed = Math.hypot(p.vx, p.vy) || 120;
      const want = Math.atan2(steer.targetY - p.y, steer.targetX - p.x);
      const have = Math.atan2(p.vy, p.vx);
      let delta = want - have;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      const rate = p.owner === 'player' ? 2.6 : (p.amp ?? 1.2);
      const turn = Math.max(-rate * dt, Math.min(rate * dt, delta));
      p.vx = Math.cos(have + turn) * speed;
      p.vy = Math.sin(have + turn) * speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      break;
    }
    case 'boomerang': {
      if (!p.returnPhase) {
        p.vx *= Math.exp(-BOOMERANG_DRAG * dt);
        p.vy *= Math.exp(-BOOMERANG_DRAG * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (Math.abs(p.vx) < 30) p.returnPhase = true;
      } else {
        const dx = steer.ownerX - p.x;
        const dy = steer.ownerY - p.y;
        const dist = Math.hypot(dx, dy);
        const speed = Math.min(p.owner === 'player' ? 320 : 240, 80 + (p.age - 0.4) * 420);
        if (dist < 10 && p.age > 0.5) {
          p.dead = true;
          return;
        }
        p.vx = (dx / (dist || 1)) * speed;
        p.vy = (dy / (dist || 1)) * speed;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      break;
    }
    case 'flutter': {
      if (p.age < 0.8) {
        p.vx *= Math.exp(-1.2 * dt);
        p.vy *= Math.exp(-1.2 * dt);
      } else if (p.age < 1.4) {
        p.vx *= Math.exp(-6 * dt);
        p.vy *= Math.exp(-6 * dt);
      } else {
        p.vy = Math.min(p.vy + 40 * dt, 30);
      }
      p.x += p.vx * dt + Math.sin(p.age * 11) * 12 * dt;
      p.y += p.vy * dt + Math.cos(p.age * 9) * 8 * dt;
      break;
    }
    default: {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const floor = FLOOR_Y - p.radius;
      if (
        p.y >= floor &&
        (p.gravity > 0 || behavior === 'roll' || behavior === 'shockwave' || behavior === 'walker')
      ) {
        p.y = floor;
        if (behavior === 'split') {
          p.dead = true;
          for (const dir of [-1, 1]) {
            makeProjectile(s, {
              owner: p.owner,
              kind: 'droplet',
              behavior: 'arc',
              x: p.x,
              y: floor - 2,
              vx: 110 * dir,
              vy: -170,
              gravity: PROJECTILE_GRAVITY,
              radius: 4,
              damage: p.damage,
              ttl: 1.2,
              isSpinBounceable: p.isSpinBounceable,
            });
          }
          return;
        }
        if (p.bouncesLeft > 0 && p.vy > 0) {
          p.bouncesLeft--;
          p.vy = -(p.bounceVy ?? Math.abs(p.vy) * 0.7);
        } else if (
          behavior === 'skim' ||
          behavior === 'roll' ||
          behavior === 'walker' ||
          behavior === 'shockwave'
        ) {
          p.vy = 0;
          p.gravity = 0;
        } else if (p.vy >= 0) {
          p.dead = true;
          onLand?.(p);
          return;
        }
      }
      break;
    }
  }
  const left = ARENA_LEFT + p.radius;
  const right = ARENA_RIGHT - p.radius;
  if (p.x < left || p.x > right) {
    if ((behavior === 'ricochet' || behavior === 'roll') && p.bouncesLeft > 0) {
      p.bouncesLeft--;
      p.vx = -p.vx;
      p.x = Math.max(left, Math.min(right, p.x));
    } else if (behavior !== 'boomerang' && behavior !== 'homing') {
      p.dead = true;
    } else if (p.x < left - 40 || p.x > right + 40) {
      p.dead = true;
    }
  }
  if (p.y > FLOOR_Y + 30 || p.y < -60) p.dead = true;
}

/**
 * Whether a player projectile may damage the boss now. The Holo Card can hit once on the way out
 * and once on the way back (spec §12.2); everything else hits once and dies.
 */
export function canHitBoss(p: Projectile): boolean {
  if (p.dead || p.owner !== 'player') return false;
  if (p.behavior === 'boomerang') return p.returnPhase ? !p.hasHitBack : !p.hasHitOut;
  return true;
}

/** Records a boss hit. Returns true when the projectile is used up. */
export function markBossHit(p: Projectile): boolean {
  if (p.behavior === 'boomerang') {
    if (p.returnPhase) p.hasHitBack = true;
    else p.hasHitOut = true;
    return false;
  }
  p.dead = true;
  return true;
}

export function activePlayerShots(s: BattleState): number {
  return s.projectiles.filter((p) => p.owner === 'player' && !p.dead && p.kind !== 'droplet').length;
}
