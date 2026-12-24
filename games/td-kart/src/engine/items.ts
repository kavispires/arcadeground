import {
  BOOST_MULT,
  COIN_MAX,
  D20_SHELL_SPEED,
  FEATHER_MULT,
  GREEN_SHELL_BOUNCES,
  GREEN_SHELL_SPEED,
  HOP_DURATION,
  HOP_PEAK,
  ITEM_BOX_RESPAWN,
  KART_RADIUS,
  LIGHTNING_SHRINK_TIME,
  MUSHROOM_TIME,
  PICKUP_RADIUS,
  RED_SHELL_LOCK_DIST,
  RED_SHELL_SPEED,
  ROULETTE_TIME,
  SHELL_LIFE,
  STAR_TIME,
} from './constants';
import { applyBoost, hitKart, kartRadius, startAir } from './physics';
import { weightedPick } from './prng';
import { lanePoint, makeProbe, probeTrack, type Track } from './tracks';
import type { HazardDef, ItemType, KartState, Projectile, ProjectileKind, RaceState } from './types';

/**
 * Roulette weights for ranks 1..8 (a field of N karts is mapped onto this 8-kart scale). Each item only
 * appears inside its classic placement window: Coin 1st–2nd, Banana 1st–5th, Green Shell 2nd–6th,
 * Red Shell 3rd–7th, Feather 3rd–6th, Mushroom 3rd–8th, Star 6th–8th, Lightning 7th–8th.
 */
export const ITEM_WEIGHTS: readonly (readonly (readonly [ItemType, number])[])[] = [
  [
    ['coin', 4],
    ['banana', 4],
  ],
  [
    ['coin', 3],
    ['banana', 3],
    ['green_shell', 3],
  ],
  [
    ['banana', 2],
    ['green_shell', 3],
    ['red_shell', 2],
    ['feather', 1],
    ['mushroom', 2],
  ],
  [
    ['banana', 2],
    ['green_shell', 2],
    ['red_shell', 3],
    ['feather', 2],
    ['mushroom', 2],
  ],
  [
    ['banana', 1],
    ['green_shell', 2],
    ['red_shell', 3],
    ['feather', 2],
    ['mushroom', 3],
  ],
  [
    ['green_shell', 1],
    ['red_shell', 3],
    ['feather', 1],
    ['mushroom', 3],
    ['star', 2],
  ],
  [
    ['red_shell', 3],
    ['mushroom', 3],
    ['star', 2],
    ['lightning', 1],
  ],
  [
    ['mushroom', 3],
    ['star', 3],
    ['lightning', 2],
  ],
];

/** Maps a rank in a field of `count` karts onto the classic 1..8 scale. */
export function rankOnEightScale(rank: number, count: number): number {
  if (count <= 1) return 1;
  return Math.min(8, Math.max(1, Math.round(1 + ((rank - 1) * 7) / (count - 1))));
}

export function rollItem(state: RaceState, rank: number): ItemType {
  return weightedPick(state, ITEM_WEIGHTS[rankOnEightScale(rank, state.karts.length) - 1]);
}

const probe = makeProbe();

function spawn(
  state: RaceState,
  kind: ProjectileKind,
  owner: KartState,
  x: number,
  y: number,
  vx: number,
  vy: number,
  life: number,
  extra: Partial<Projectile> = {},
): Projectile {
  const p: Projectile = {
    id: state.nextId++,
    kind,
    ownerId: owner.id,
    x,
    y,
    vx,
    vy,
    s: 0,
    lat: 0,
    targetId: null,
    locked: false,
    bounces: 0,
    life,
    age: 0,
    ...extra,
  };
  state.projectiles.push(p);
  return p;
}

/** Uses the held item. `aim` is -1 (behind), 0 or +1 (ahead). Returns whether something was used. */
export function fireItem(state: RaceState, k: KartState, aim: -1 | 0 | 1, track: Track): boolean {
  const item = k.heldItem;
  if (!item || k.rouletteTimer > 0 || k.rescueTimer > 0 || k.spinTimer > 0) return false;
  if (k.itemCount > 0) k.itemCount--;
  else k.heldItem = null;
  k.aiItemTimer = 0;
  state.events.push({ type: 'item_use', kartId: k.id, item });
  const fx = Math.cos(k.angle);
  const fy = Math.sin(k.angle);
  const r = KART_RADIUS;
  switch (item) {
    case 'coin':
      k.coins = Math.min(COIN_MAX, k.coins + 2);
      break;
    case 'banana': {
      const d = aim > 0 ? r + 40 : -(r + 9);
      spawn(state, 'banana', k, k.x + fx * d, k.y + fy * d, 0, 0, 90);
      break;
    }
    case 'green_shell': {
      const dir = aim < 0 ? -1 : 1;
      spawn(
        state,
        'green_shell',
        k,
        k.x + fx * dir * (r + 8),
        k.y + fy * dir * (r + 8),
        fx * dir * GREEN_SHELL_SPEED,
        fy * dir * GREEN_SHELL_SPEED,
        SHELL_LIFE,
      );
      break;
    }
    case 'red_shell': {
      if (aim < 0) {
        // Thrown backward a Red Shell just flies straight like a Green one.
        spawn(
          state,
          'red_shell',
          k,
          k.x - fx * (r + 8),
          k.y - fy * (r + 8),
          -fx * RED_SHELL_SPEED,
          -fy * RED_SHELL_SPEED,
          SHELL_LIFE,
          {
            locked: true,
            bounces: GREEN_SHELL_BOUNCES,
          },
        );
        break;
      }
      probeTrack(track, k.x, k.y, probe);
      const target = state.karts.find((o) => o.rank === k.rank - 1 && !o.finished) ?? null;
      spawn(
        state,
        'red_shell',
        k,
        k.x + fx * (r + 8),
        k.y + fy * (r + 8),
        fx * RED_SHELL_SPEED,
        fy * RED_SHELL_SPEED,
        SHELL_LIFE,
        {
          s: track.s[probe.mainSample >= 0 ? probe.mainSample : probe.sample] + r + 8,
          lat: Math.max(-0.9, Math.min(0.9, probe.lateral)),
          targetId: target?.id ?? null,
        },
      );
      break;
    }
    case 'feather':
      startAir(k, HOP_DURATION * FEATHER_MULT, HOP_PEAK * FEATHER_MULT);
      k.driftDir = 0;
      state.events.push({ type: 'jump', kartId: k.id });
      break;
    case 'mushroom':
      applyBoost(k, MUSHROOM_TIME, BOOST_MULT);
      state.events.push({ type: 'boost', kartId: k.id });
      break;
    case 'star':
      k.starTimer = STAR_TIME;
      k.spinTimer = 0;
      state.events.push({ type: 'star', kartId: k.id });
      break;
    case 'lightning':
      for (const o of state.karts) {
        if (o === k || o.starTimer > 0 || o.rescueTimer > 0 || o.finished) continue;
        o.shrinkTimer = LIGHTNING_SHRINK_TIME;
        hitKart(state, o, 'lightning', { ignoreInvuln: true });
      }
      state.events.push({ type: 'lightning', kartId: k.id });
      break;
  }
  return true;
}

/** Boss chaos: a coffee-mug slick puddle. */
export function spawnSlick(state: RaceState, boss: KartState, x: number, y: number): Projectile {
  return spawn(state, 'slick', boss, x, y, 0, 0, 25);
}

/** Boss chaos: a d20 shell that homes on `target` with a limited turn rate. */
export function spawnD20Shell(state: RaceState, boss: KartState, target: KartState): Projectile {
  const a = Math.atan2(target.y - boss.y, target.x - boss.x);
  return spawn(
    state,
    'd20_shell',
    boss,
    boss.x + Math.cos(a) * 12,
    boss.y + Math.sin(a) * 12,
    Math.cos(a) * D20_SHELL_SPEED,
    Math.sin(a) * D20_SHELL_SPEED,
    6,
    { targetId: target.id },
  );
}

const HIT_RADIUS: Record<ProjectileKind, number> = {
  banana: 6,
  green_shell: 6,
  red_shell: 6,
  d20_shell: 8,
  slick: 12,
};

/** Moves shells (wall bounces, waypoint homing), then resolves hits on karts and on each other. */
export function stepProjectiles(state: RaceState, track: Track, dt: number): void {
  for (const p of state.projectiles) {
    p.age += dt;
    p.life -= dt;
    if (p.kind === 'banana' || p.kind === 'slick') continue;
    if (p.kind === 'd20_shell') {
      const target = state.karts.find((k) => k.id === p.targetId);
      if (target) {
        const want = Math.atan2(target.y - p.y, target.x - p.x);
        const cur = Math.atan2(p.vy, p.vx);
        let diff = want - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = Math.max(-2.2 * dt, Math.min(2.2 * dt, diff));
        p.vx = Math.cos(cur + turn) * D20_SHELL_SPEED;
        p.vy = Math.sin(cur + turn) * D20_SHELL_SPEED;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      continue;
    }
    if (p.kind === 'red_shell' && !p.locked) {
      const target = state.karts.find((k) => k.id === p.targetId);
      if (
        target &&
        target.rescueTimer <= 0 &&
        Math.hypot(target.x - p.x, target.y - p.y) < RED_SHELL_LOCK_DIST
      ) {
        p.locked = true;
      } else {
        // Follow the track's forward waypoint polyline instead of cutting through walls/infields.
        p.s += RED_SHELL_SPEED * dt;
        p.lat *= Math.exp(-2.5 * dt);
        const pt = lanePoint(track, p.s, p.lat);
        p.vx = (pt.x - p.x) / dt;
        p.vy = (pt.y - p.y) / dt;
        p.x = pt.x;
        p.y = pt.y;
        continue;
      }
    }
    if (p.kind === 'red_shell' && p.locked && p.targetId) {
      const target = state.karts.find((k) => k.id === p.targetId);
      if (target) {
        const d = Math.hypot(target.x - p.x, target.y - p.y) || 1;
        p.vx = ((target.x - p.x) / d) * RED_SHELL_SPEED;
        p.vy = ((target.y - p.y) / d) * RED_SHELL_SPEED;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        continue;
      }
    }
    // Straight flight: Green Shells (and backward Red Shells) bounce off walls and die over the void.
    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;
    const surface = probeTrack(track, nx, ny, probe).surface;
    if (surface === 'wall' || nx < 2 || ny < 2 || nx > 1022 || ny > 1022) {
      const c = probe.sample;
      let ox = nx - track.sx[c];
      let oy = ny - track.sy[c];
      const m = Math.hypot(ox, oy) || 1;
      ox /= m;
      oy /= m;
      const vn = p.vx * ox + p.vy * oy;
      if (vn > 0) {
        p.vx -= 2 * vn * ox;
        p.vy -= 2 * vn * oy;
      }
      p.bounces++;
      if (p.bounces > GREEN_SHELL_BOUNCES) {
        p.life = 0;
        state.events.push({ type: 'shell_break', x: p.x, y: p.y });
      } else {
        state.events.push({ type: 'shell_bounce', x: p.x, y: p.y });
      }
      continue;
    }
    p.x = nx;
    p.y = ny;
    if (surface === 'void') {
      p.life = 0;
      state.events.push({ type: 'shell_break', x: p.x, y: p.y });
    }
  }

  // Shells break bananas, slicks and each other.
  const ps = state.projectiles;
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    if (a.life <= 0) continue;
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      if (b.life <= 0) continue;
      const moving = a.kind.endsWith('shell') || b.kind.endsWith('shell');
      if (!moving || (a.kind === 'slick' && b.kind === 'slick')) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > HIT_RADIUS[a.kind] + HIT_RADIUS[b.kind] - 2) continue;
      if (a.age < 0.2 || b.age < 0.2) continue;
      a.life = 0;
      b.life = 0;
      state.events.push({ type: 'shell_break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }

  for (const p of ps) {
    if (p.life <= 0) continue;
    for (const k of state.karts) {
      if (k.rescueTimer > 0 || k.z > 8) continue;
      if (k.id === p.ownerId && (p.age < 0.6 || p.kind === 'slick' || p.kind === 'd20_shell')) continue;
      if (Math.hypot(k.x - p.x, k.y - p.y) > kartRadius(k) + HIT_RADIUS[p.kind]) continue;
      if (k.starTimer > 0) {
        p.life = 0;
        state.events.push({ type: 'shell_break', x: p.x, y: p.y });
        break;
      }
      if (k.invulnTimer > 0) {
        if (p.kind === 'banana' || p.kind === 'slick') continue;
        p.life = 0;
        break;
      }
      hitKart(state, k, p.kind, { loseCoins: p.kind !== 'slick' });
      p.life = 0;
      break;
    }
  }
  state.projectiles = ps.filter((p) => p.life > 0);
}

/** Item boxes (4 s respawn, 1.2 s roulette), track coins and roulette resolution. */
export function stepPickups(state: RaceState, dt: number): void {
  for (const box of state.boxes) {
    if (box.respawn > 0) {
      box.respawn = Math.max(0, box.respawn - dt);
      continue;
    }
    for (const k of state.karts) {
      if (k.isBoss || k.rescueTimer > 0 || k.z > 14) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) > PICKUP_RADIUS) continue;
      box.respawn = ITEM_BOX_RESPAWN;
      state.events.push({ type: 'item_box', kartId: k.id });
      if (!k.heldItem && k.rouletteTimer <= 0) {
        k.rouletteTimer = ROULETTE_TIME;
        k.rouletteItem = rollItem(state, k.rank);
      }
      break;
    }
  }
  for (const coin of state.coins) {
    if (coin.taken) continue;
    for (const k of state.karts) {
      if (k.rescueTimer > 0 || k.z > 14) continue;
      if (Math.hypot(k.x - coin.x, k.y - coin.y) > PICKUP_RADIUS) continue;
      coin.taken = true;
      k.coins = Math.min(COIN_MAX, k.coins + 1);
      state.events.push({ type: 'coin', kartId: k.id });
      break;
    }
  }
  for (const k of state.karts) {
    if (k.rouletteTimer <= 0) continue;
    k.rouletteTimer = Math.max(0, k.rouletteTimer - dt);
    if (k.rouletteTimer > 0 || !k.rouletteItem) continue;
    const item = k.rouletteItem;
    k.rouletteItem = null;
    state.events.push({ type: 'item_got', kartId: k.id, item });
    if (item === 'coin') {
      // Coin is instant: +2 straight away.
      k.coins = Math.min(COIN_MAX, k.coins + 2);
      state.events.push({ type: 'coin', kartId: k.id });
    } else {
      k.heldItem = item;
      k.itemCount = 0;
      k.aiItemTimer = 0;
    }
  }
}

/** Ping-pong position of a moving hazard (soccer ball, prism orb) at race time `time`. */
export function hazardPosition(h: HazardDef, time: number): { x: number; y: number } {
  const len = Math.hypot(h.x2 - h.x1, h.y2 - h.y1) || 1;
  const phase = (time * h.speed) % (2 * len);
  const d = phase < len ? phase : 2 * len - phase;
  return { x: h.x1 + ((h.x2 - h.x1) * d) / len, y: h.y1 + ((h.y2 - h.y1) * d) / len };
}

export function stepHazards(state: RaceState, track: Track): void {
  for (const h of track.hazards) {
    const p = hazardPosition(h, state.time);
    for (const k of state.karts) {
      if (k.z > h.radius || k.rescueTimer > 0) continue;
      if (Math.hypot(k.x - p.x, k.y - p.y) > h.radius + kartRadius(k)) continue;
      hitKart(state, k, h.kind);
    }
  }
}

/** Boss lane waves: harmless while telegraphing, then they spin anything inside their band. */
export function stepWaves(state: RaceState, track: Track, dt: number): void {
  for (const w of state.waves) {
    if (w.telegraph > 0) {
      w.telegraph = Math.max(0, w.telegraph - dt);
      continue;
    }
    w.life -= dt;
    for (const k of state.karts) {
      if (k.isBoss || k.z > 8 || k.rescueTimer > 0) continue;
      probeTrack(track, k.x, k.y, probe);
      const sample = probe.mainSample >= 0 ? probe.mainSample : probe.sample;
      if (!inSpan(track.s[sample], w.s0, w.s1, track.length)) continue;
      const lat =
        ((k.x - track.sx[sample]) * -track.ty[sample] + (k.y - track.sy[sample]) * track.tx[sample]) /
        track.hw[sample];
      if (lat < w.latMin || lat > w.latMax) continue;
      hitKart(state, k, `wave_${w.element}`);
    }
  }
  state.waves = state.waves.filter((w) => w.telegraph > 0 || w.life > 0);
}

/** Whether arc length `s` lies in [s0, s1] on a loop of length `L` (handles wrap-around). */
export function inSpan(s: number, s0: number, s1: number, L: number): boolean {
  const a = ((s0 % L) + L) % L;
  const b = ((s1 % L) + L) % L;
  return a <= b ? s >= a && s <= b : s >= a || s <= b;
}
