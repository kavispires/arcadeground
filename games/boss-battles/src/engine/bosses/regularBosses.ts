/**
 * The nine regular bosses (spec §8): each has a themed arena and three escalating phases. Projectile
 * speeds scale with the rank curve; hop and jump targets stay anchored to arena coordinates.
 */
import { ARENA_LEFT, ARENA_RIGHT, ARENA_TOP, FLOOR_Y } from '../constants';
import { random, randomInt, randomRange } from '../prng';
import type { RegularId } from '../types';
import {
  aimVy,
  type BossScript,
  boomerangVy,
  burst,
  CENTER,
  type Ctx,
  chestY,
  clampX,
  dropFrom,
  every,
  floorShot,
  hazard,
  LEFT,
  lob,
  type MoveDef,
  RIGHT,
  shockwaves,
  slam,
  speed,
  startHop,
  type Target,
  teleport,
  towardPlayer,
  zone,
} from './kit';

const floorAt = (x: number): Target => ({ x, y: FLOOR_Y, peak: 50, time: 0.6 });

/** Where a moving platform will be after `time` seconds (bouncing between its limits). */
function predictPlatformX(c: Ctx, kind: string, time: number): { x: number; y: number } | null {
  const plat = c.s.platforms.find((pl) => pl.kind === kind);
  if (!plat) return null;
  let x = plat.x;
  let vx = plat.vx;
  for (let t = 0; t < time; t += 1 / 60) {
    x += vx / 60;
    if (x < plat.minX || x > plat.maxX) {
      vx = -vx;
      x = Math.max(plat.minX, Math.min(plat.maxX, x));
    }
  }
  return { x, y: plat.y };
}

// --- Didigo: Power Plant -----------------------------------------------------------------------

const CRATES = [110, 370];

const sparkBolts = (n: number): MoveDef => ({
  id: 'spark_bolts',
  telegraph: 0.6,
  duration: 0.3 * (n + 1) + 0.2,
  opening: 0.8,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.3, burst(c, n), () => floorShot(c, 'spark', c.b.facing, 175, 5));
    return undefined;
  },
});

const didigo: BossScript = {
  arena: 'power_plant',
  rest: 0.7,
  home: { x: RIGHT, y: FLOOR_Y },
  platforms: CRATES.map((x) => ({ kind: 'crate', x, y: 212, w: 48, vx: 0, minX: x, maxX: x })),
  phases: [
    [
      sparkBolts(1),
      {
        id: 'crate_hop',
        to: (c) => ({ x: c.b.x < CENTER ? CRATES[1] : CRATES[0], y: 212, peak: 60, time: 0.7 }),
        telegraph: 0.25,
        duration: 0.4,
        opening: 0.9,
        start: (c) => floorShot(c, 'spark', towardPlayer(c), 160, 5),
      },
    ],
    [
      {
        id: 'cable_slam',
        to: (c) => floorAt(clampX(c.p.x + (c.b.x < c.p.x ? -110 : 110), 40)),
        telegraph: 0.7,
        duration: 1.0,
        opening: 1.4,
        start: (c) => {
          slam(c);
          const strips = [40, 150, 260, 370];
          const first = randomInt(c.s, strips.length);
          const second = (first + 1 + randomInt(c.s, strips.length - 1)) % strips.length;
          for (const i of [first, second]) zone(c, 'electric', strips[i], 76, 8, 0.9, 2.2);
        },
      },
      sparkBolts(2),
    ],
    [
      {
        id: 'cable_swing',
        to: () => ({ x: CENTER, y: 118, peak: 30, time: 0.6 }),
        telegraph: 0.5,
        duration: 3.2,
        opening: 1.6,
        start: (c) => {
          c.b.memo.air = 1;
        },
        tick: (c, t, dt) => {
          const w = t * 1.7 * speed(c);
          c.b.x = CENTER + Math.sin(w) * 170;
          c.b.y = 118 + Math.abs(Math.sin(w)) * 22;
          c.b.facing = Math.cos(w) >= 0 ? 1 : -1;
          every(t, dt, 0.3, 0.45, burst(c, 6), () =>
            hazard(c, {
              kind: 'spark',
              behavior: 'bounce',
              x: c.b.x,
              y: c.b.y,
              vx: randomRange(c.s, -50, 50),
              vy: 0,
              gravity: 600,
              bounceVy: 210,
              bouncesLeft: 2,
              radius: 5,
              ttl: 4,
              isSpinBounceable: true,
            }),
          );
          return undefined;
        },
      },
      sparkBolts(3),
    ],
  ],
};

// --- Bia: Stadium Pitch ------------------------------------------------------------------------

const GOALS = [56, 424];

function soccerBall(c: Ctx, vx: number, vy: number, radius = 7): void {
  const s = speed(c);
  hazard(c, {
    kind: 'soccer',
    behavior: 'bounce',
    x: c.b.x + c.b.facing * 14,
    y: chestY(c.b) + 10,
    vx: vx * c.b.facing * s,
    vy: vy * s,
    gravity: 700 * s * s,
    bounceVy: 260 * s,
    bouncesLeft: 4,
    radius,
    ttl: 6,
    isSpinBounceable: true,
  });
}

const bia: BossScript = {
  arena: 'stadium',
  rest: 0.65,
  home: { x: 310, y: FLOOR_Y },
  platforms: GOALS.map((x) => ({ kind: 'goal', x, y: 176, w: 56, vx: 0, minX: x, maxX: x })),
  phases: [
    [
      {
        id: 'dribble_kick',
        telegraph: 0.55,
        duration: 0.6,
        opening: 0.8,
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.25, burst(c, 1), () => soccerBall(c, 120, -160));
          return undefined;
        },
      },
      {
        id: 'mid_hop',
        to: (c) => floorAt(c.b.x < CENTER ? 310 : 170),
        telegraph: 0.2,
        duration: 0.1,
        opening: 0.7,
      },
    ],
    [
      {
        id: 'corner_kick',
        to: (c) => ({ x: c.p.x < CENTER ? GOALS[1] : GOALS[0], y: 176, peak: 70, time: 0.8 }),
        telegraph: 0.7,
        duration: 0.9,
        opening: 0.5,
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.35, burst(c, 2), (i) =>
            lob(c, 'soccer', c.b.x, chestY(c.b), clampX(c.p.x + (i % 2 ? 40 : -40)), 110, {
              radius: 7,
              bouncesLeft: 1,
              bounceVy: 180,
            }),
          );
          return undefined;
        },
      },
      {
        id: 'turf_stomp',
        to: (c) => ({ x: clampX(c.p.x - towardPlayer(c) * 70, 40), y: FLOOR_Y, peak: 70, time: 0.7 }),
        telegraph: 0.15,
        duration: 0.2,
        opening: 1.4,
        start: (c) => c.s.events.push({ type: 'slam', x: c.b.x, y: c.b.y }),
      },
    ],
    [
      {
        id: 'bicycle_volley',
        telegraph: 0.6,
        duration: 0.9,
        opening: 0.7,
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.16, burst(c, 3), (i) => soccerBall(c, 170, -(100 + (i % 3) * 90)));
          return undefined;
        },
      },
      {
        id: 'golden_ball',
        telegraph: 0.8,
        duration: 0.5,
        opening: 1.3,
        start: (c) => {
          const ball = floorShot(c, 'golden_ball', c.b.facing, 150, 16, false);
          ball.bouncesLeft = 1;
        },
      },
      {
        id: 'mid_hop',
        to: (c) => floorAt(c.b.x < CENTER ? 330 : 150),
        telegraph: 0.2,
        duration: 0.1,
        opening: 0.5,
      },
    ],
  ],
};

// --- Marcelo: D&D Dungeon ----------------------------------------------------------------------

const groundSlam: MoveDef = {
  id: 'slam',
  to: (c) => ({ x: clampX(c.p.x, 40), y: FLOOR_Y, peak: 80, time: 0.8 }),
  telegraph: 0.25,
  duration: 0.3,
  opening: 1.3,
  start: (c) => slam(c),
};

const boulder = (twin: boolean): MoveDef => ({
  id: twin ? 'twin_d20' : 'd20_boulder',
  telegraph: twin ? 0.8 : 0.7,
  duration: 0.5,
  opening: 0.8,
  start: (c) => {
    for (const dir of twin ? [-1, 1] : [c.b.facing]) {
      const rock = floorShot(c, 'd20_boulder', dir, 150, 13, false);
      rock.bouncesLeft = 1;
    }
  },
});

const dmMoves: MoveDef[] = [
  {
    id: 'arrow_volley',
    telegraph: 0.9,
    duration: 1.0,
    opening: 1.0,
    tick: (c, t, dt) => {
      every(t, dt, 0, 0.25, burst(c, 3), (i) =>
        hazard(c, {
          kind: 'arrow',
          behavior: 'linear',
          x: c.b.x + c.b.facing * 16,
          y: FLOOR_Y - (i % 2 ? 34 : 8),
          vx: 220 * c.b.facing * speed(c),
          radius: 4,
          ttl: 4,
          isSpinBounceable: true,
        }),
      );
      return undefined;
    },
  },
  {
    id: 'slime_hop',
    telegraph: 0.9,
    duration: 1.65,
    opening: 1.2,
    start: (c) => {
      c.b.memo.x0 = c.b.x;
      c.b.memo.dir = towardPlayer(c);
    },
    tick: (c, t, dt) => {
      const k = Math.min(2, Math.floor(t / 0.55));
      const u = Math.min(1, (t - k * 0.55) / 0.55);
      c.b.x = clampX(c.b.memo.x0 + c.b.memo.dir * (k + u) * 70, 30);
      c.b.y = FLOOR_Y - 34 * 4 * u * (1 - u);
      every(t, dt, 0.55, 0.55, 3, () => {
        for (const dir of [-1, 1]) {
          hazard(c, {
            kind: 'slime',
            behavior: 'arc',
            x: c.b.x,
            y: FLOOR_Y - 8,
            vx: dir * 70,
            vy: -150,
            gravity: 600,
            radius: 5,
            ttl: 2,
            isSpinBounceable: true,
          });
        }
      });
      return undefined;
    },
  },
  {
    id: 'mimic_drop',
    telegraph: 0.9,
    duration: 0.8,
    opening: 1.2,
    start: (c) => {
      dropFrom(c, 'mimic', c.p.x, 0, { radius: 11 });
    },
  },
];

const marcelo: BossScript = {
  arena: 'dungeon',
  rest: 0.7,
  home: { x: RIGHT, y: FLOOR_Y },
  platforms: [150, 330].map((x) => ({ kind: 'book', x, y: 184, w: 52, vx: 0, minX: x, maxX: x })),
  phases: [
    [boulder(false), groundSlam],
    [groundSlam],
    [
      boulder(true),
      {
        id: 'triple_slam',
        telegraph: 0.5,
        duration: 1.85,
        opening: 1.4,
        start: (c) => {
          c.b.memo.x0 = c.b.x;
          c.b.memo.dir = towardPlayer(c);
        },
        tick: (c, t, dt) => {
          const k = Math.min(2, Math.floor(t / 0.6));
          const u = Math.min(1, (t - k * 0.6) / 0.6);
          c.b.x = clampX(c.b.memo.x0 + c.b.memo.dir * (k + u) * 60, 30);
          c.b.y = FLOOR_Y - 60 * 4 * u * (1 - u);
          every(t, dt, 0.6, 0.6, 3, () => {
            slam(c);
            shockwaves(c);
          });
          return undefined;
        },
      },
    ],
  ],
  /** Phase 2 is the DM Roll: a d20 flash picks arrow volley, slime hop or mimic drop. */
  pick: (c, phase) => {
    const list = marcelo.phases[phase - 1];
    if (phase === 2 && c.b.attackIndex++ % 2 === 0) {
      const roll = 1 + randomInt(c.s, 20);
      const move = roll <= 7 ? dmMoves[0] : roll <= 14 ? dmMoves[1] : dmMoves[2];
      c.b.lastRoll = roll;
      c.s.events.push({ type: 'dm_roll', roll, move: move.id });
      return move;
    }
    const move = list[(phase === 2 ? 0 : c.b.attackIndex++) % list.length];
    return move;
  },
};

// --- Kavis: Concert Stage ----------------------------------------------------------------------

const SPEAKERS = [70, 410];

const soundwave: MoveDef = {
  id: 'soundwave',
  telegraph: 0.6,
  duration: 0.7,
  opening: 0.7,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.5, burst(c, 1), () =>
      hazard(c, {
        kind: 'soundwave',
        behavior: 'grow',
        x: c.b.x + c.b.facing * 18,
        y: Math.min(c.b.y, FLOOR_Y) - 34,
        vx: 120 * c.b.facing * speed(c),
        vy: aimVy(c, c.b.x, Math.min(c.b.y, FLOOR_Y) - 34, 120 * speed(c)),
        radius: 5,
        amp: 14,
        ttl: 5,
      }),
    );
    return undefined;
  },
};

const kavis: BossScript = {
  arena: 'concert',
  rest: 0.65,
  home: { x: SPEAKERS[1], y: 200 },
  platforms: [
    ...SPEAKERS.map((x) => ({ kind: 'speaker', x, y: 200, w: 44, vx: 0, minX: x, maxX: x })),
    { kind: 'staff', x: CENTER, y: 166, w: 80, vx: 0, minX: CENTER, maxX: CENTER },
  ],
  phases: [
    [
      soundwave,
      {
        id: 'speaker_hop',
        to: (c) => ({ x: c.b.x < CENTER ? SPEAKERS[1] : SPEAKERS[0], y: 200, peak: 60, time: 0.75 }),
        telegraph: 0.2,
        duration: 0.2,
        opening: 0.9,
      },
    ],
    [
      {
        id: 'bass_drop',
        to: (c) => floorAt(clampX(CENTER + randomRange(c.s, -90, 90))),
        telegraph: 0.6,
        duration: 1.3,
        opening: 1.2,
        start: (c) => slam(c),
        tick: (c, t, dt) => {
          every(t, dt, 0.1, 0.22, burst(c, 4), () =>
            dropFrom(c, 'eighth_note', ARENA_LEFT + 30 + random(c.s) * (ARENA_RIGHT - ARENA_LEFT - 60), 0, {
              radius: 6,
            }),
          );
          return undefined;
        },
      },
      soundwave,
    ],
    [
      {
        id: 'chorus_beams',
        telegraph: 0.7,
        duration: 0.9,
        opening: 0.8,
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.35, burst(c, 2), (i) =>
            hazard(c, {
              kind: 'chorus',
              behavior: 'wave',
              x: c.b.x,
              y: FLOOR_Y - 40,
              baseY: FLOOR_Y - 40 - (i % 2) * 24,
              amp: 18,
              vx: 150 * c.b.facing * speed(c),
              radius: 6,
              ttl: 5,
            }),
          );
          return undefined;
        },
      },
      {
        id: 'spotlight_dash',
        to: (c) => ({ x: c.p.x < CENTER ? SPEAKERS[1] : SPEAKERS[0], y: 200, peak: 50, time: 0.6 }),
        telegraph: 0.5,
        duration: 1.4,
        opening: 1.2,
        start: (c) => {
          const target = c.b.x < CENTER ? SPEAKERS[1] : SPEAKERS[0];
          zone(
            c,
            'spotlight',
            c.b.x - 20,
            40,
            FLOOR_Y - ARENA_TOP,
            0,
            1.0 / speed(c),
            (target - c.b.x) * speed(c),
            ARENA_TOP,
          );
          startHop(c, { x: target, y: 200, peak: 22, time: 1.0 });
        },
        tick: (c) => c.b.hop === null,
      },
    ],
  ],
};

// --- Drica: Witch Conservatory -----------------------------------------------------------------

const PERCHES = [
  { x: 120, y: 198 },
  { x: 360, y: 198 },
  { x: CENTER, y: 158 },
];

function potion(c: Ctx): void {
  lob(c, 'potion', c.b.x, chestY(c.b), clampX(c.p.x), 60, { radius: 6 });
}

const teleportPotion: MoveDef = {
  id: 'teleport_potion',
  telegraph: 0.7,
  duration: 0.7,
  opening: 1.1,
  start: (c) => {
    const here = PERCHES.findIndex((p) => Math.abs(p.x - c.b.x) < 2 && Math.abs(p.y - c.b.y) < 2);
    const dest = here === 0 ? PERCHES[1] : PERCHES[0];
    teleport(c, dest.x, dest.y);
  },
  tick: (c, t, dt) => {
    every(t, dt, 0.3, 1, burst(c, 1), () => potion(c));
    return undefined;
  },
};

const drica: BossScript = {
  arena: 'conservatory',
  rest: 0.6,
  home: PERCHES[1],
  platforms: PERCHES.map((p) => ({ kind: 'lantern', x: p.x, y: p.y, w: 56, vx: 0, minX: p.x, maxX: p.x })),
  phases: [
    [teleportPotion],
    [
      {
        id: 'broom_swoop',
        to: (c) => ({ x: c.p.x < CENTER ? RIGHT : LEFT, y: 120, peak: 30, time: 0.6 }),
        telegraph: 0.6,
        duration: 2.4,
        opening: 1.3,
        start: (c) => {
          c.b.memo.air = 1;
          c.b.memo.x0 = c.b.x;
          c.b.memo.x1 = c.b.x < CENTER ? RIGHT : LEFT;
        },
        tick: (c, t) => {
          const u = Math.min(1, (t * speed(c)) / 1.8);
          c.b.x = c.b.memo.x0 + (c.b.memo.x1 - c.b.memo.x0) * u;
          c.b.y = 120 + (FLOOR_Y - 6 - 120) * Math.sin(Math.PI * u);
          c.b.facing = c.b.memo.x1 > c.b.memo.x0 ? 1 : -1;
          return u >= 1;
        },
      },
      teleportPotion,
    ],
    [
      {
        id: 'teleport3',
        telegraph: 0.5,
        duration: 1.3,
        opening: 0.4,
        start: (c) => {
          c.b.memo.k = randomInt(c.s, 3);
        },
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.42, 3, (i) => {
            const dest = PERCHES[(c.b.memo.k + i + 1) % 3];
            teleport(c, dest.x, dest.y);
            potion(c);
          });
          return undefined;
        },
      },
      {
        id: 'cauldron',
        telegraph: 0.6,
        duration: 1.3,
        opening: 1.2,
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.25, burst(c, 4), (i) =>
            lob(
              c,
              i % 2 ? 'pumpkin' : 'star',
              CENTER,
              FLOOR_Y - 20,
              ARENA_LEFT + 30 + random(c.s) * 400,
              randomRange(c.s, 100, 160),
            ),
          );
          return undefined;
        },
      },
    ],
  ],
};

// --- Mariana: Blazing Sunny Beach --------------------------------------------------------------

const parasolGlide: MoveDef = {
  id: 'parasol_glide',
  to: (c) => ({ x: clampX(c.p.x - towardPlayer(c) * 120), y: 110, peak: 30, time: 0.6 }),
  telegraph: 0.4,
  duration: 4,
  opening: 1.2,
  start: (c) => {
    c.b.memo.air = 1;
  },
  tick: (c, t, dt) => {
    c.b.y += 45 * speed(c) * dt;
    c.b.x = clampX(c.b.x + towardPlayer(c) * 40 * speed(c) * dt);
    every(t, dt, 0.3, 0.6, 5, () => lob(c, 'splash', c.b.x, chestY(c.b), clampX(c.p.x), 30, { radius: 6 }));
    if (c.b.y >= FLOOR_Y) {
      c.b.y = FLOOR_Y;
      c.b.memo.air = 0;
      return true;
    }
    return undefined;
  },
};

const splashToss: MoveDef = {
  id: 'splash_toss',
  telegraph: 0.55,
  duration: 0.8,
  opening: 0.9,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.3, burst(c, 2), (i) =>
      lob(c, 'splash', c.b.x, chestY(c.b), clampX(c.p.x + (i % 2 ? 30 : -30)), 70, { radius: 6 }),
    );
    return undefined;
  },
};

const mariana: BossScript = {
  arena: 'beach',
  rest: 0.7,
  home: { x: RIGHT, y: FLOOR_Y },
  platforms: [],
  phases: [
    [
      parasolGlide,
      {
        id: 'umbrella_toss',
        telegraph: 0.6,
        duration: 0.9,
        opening: 0.9,
        start: (c) => {
          hazard(c, {
            kind: 'umbrella',
            behavior: 'boomerang',
            x: c.b.x,
            y: chestY(c.b),
            vx: 260 * c.b.facing * speed(c),
            vy: boomerangVy(c, c.b.x, chestY(c.b), 260 * speed(c)),
            radius: 8,
            ttl: 3.5,
            isSpinBounceable: true,
          });
        },
      },
    ],
    [splashToss, parasolGlide],
    [
      {
        id: 'tidal_wave',
        telegraph: 0.9,
        duration: 1.5,
        opening: 1.1,
        start: (c) => {
          const fromLeft = c.p.x > CENTER;
          zone(
            c,
            'wave',
            fromLeft ? ARENA_LEFT - 40 : ARENA_RIGHT,
            40,
            30,
            0,
            3.2,
            (fromLeft ? 180 : -180) * speed(c),
          );
        },
      },
      {
        id: 'coconuts',
        telegraph: 0.6,
        duration: 1.5,
        opening: 1.0,
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.25, burst(c, 5), (i) =>
            dropFrom(c, i % 2 ? 'beach_ball' : 'coconut', ARENA_LEFT + 30 + random(c.s) * 400, 0, {
              radius: 7,
            }),
          );
          return undefined;
        },
      },
      splashToss,
    ],
  ],
  enterPhase: (c, phase) => {
    if (phase === 2) {
      c.s.platforms.push(
        { id: c.s.nextId++, kind: 'surfboard', x: 140, y: 200, w: 60, vx: 28, minX: 90, maxX: 210 },
        { id: c.s.nextId++, kind: 'towel', x: 340, y: 200, w: 60, vx: -28, minX: 270, maxX: 390 },
      );
      c.b.memo.tideT = 0;
    }
    if (phase === 3) c.s.tide.target = FLOOR_Y + 12;
  },
  /** Phase 2 "High Tide": the water rises for a while then ebbs, forcing you onto the drifting boards. */
  passive: (c, dt) => {
    if (c.b.phase !== 2 || c.s.phase !== 'fighting') return;
    c.b.memo.tideT = ((c.b.memo.tideT ?? 0) + dt) % 9;
    c.s.tide.target = c.b.memo.tideT < 5.5 ? FLOOR_Y - 14 : FLOOR_Y + 12;
  },
};

// --- AStephanie: The Hoard Vault ---------------------------------------------------------------

const STACKS = [100, 380];

const boomerangCard: MoveDef = {
  id: 'boomerang_card',
  telegraph: 0.5,
  duration: 0.8,
  opening: 0.8,
  start: (c) => {
    hazard(c, {
      kind: 'card',
      behavior: 'boomerang',
      x: c.b.x,
      y: chestY(c.b),
      vx: 280 * c.b.facing * speed(c),
      vy: boomerangVy(c, c.b.x, chestY(c.b), 280 * speed(c)),
      radius: 5,
      ttl: 3.5,
      isSpinBounceable: true,
    });
  },
};

const stackShuffle: MoveDef = {
  id: 'stack_shuffle',
  to: (c) => ({ x: c.b.x < CENTER ? STACKS[1] : STACKS[0], y: 206, peak: 50, time: 0.6 }),
  telegraph: 0.2,
  duration: 0.2,
  opening: 0.8,
};

const astephanie: BossScript = {
  arena: 'vault',
  rest: 0.65,
  home: { x: STACKS[1], y: 206 },
  platforms: STACKS.map((x) => ({ kind: 'stack', x, y: 206, w: 48, vx: 0, minX: x, maxX: x })),
  phases: [
    [boomerangCard, stackShuffle],
    [
      {
        id: 'card_fan',
        telegraph: 0.6,
        duration: 0.4,
        opening: 0.8,
        start: (c) => {
          const n = burst(c, 3);
          for (let i = 0; i < n; i++) {
            const spread = n === 1 ? 0 : -70 + (140 * i) / (n - 1);
            hazard(c, {
              kind: 'card',
              behavior: 'linear',
              x: c.b.x,
              y: chestY(c.b),
              vx: 220 * c.b.facing * speed(c),
              vy: spread * speed(c),
              radius: 5,
              ttl: 3,
              isSpinBounceable: true,
            });
          }
        },
      },
      {
        id: 'mystery_box',
        telegraph: 0.7,
        duration: 0.7,
        opening: 1.0,
        start: (c) => {
          lob(c, random(c.s) < 0.5 ? 'plushie_box' : 'coin_box', c.b.x, chestY(c.b), clampX(c.p.x), 90, {
            radius: 8,
          });
        },
      },
      stackShuffle,
    ],
    [
      {
        id: 'snuggie_glide',
        to: (c) => ({ x: c.b.x < CENTER ? LEFT : RIGHT, y: 92, peak: 30, time: 0.6 }),
        telegraph: 0.5,
        duration: 3.5,
        opening: 1.4,
        start: (c) => {
          c.b.memo.air = 1;
          c.b.memo.x0 = c.b.x;
          c.b.memo.x1 = c.b.x < CENTER ? RIGHT : LEFT;
        },
        tick: (c, t, dt) => {
          const u = Math.min(1, (t * speed(c)) / 2.6);
          c.b.x = c.b.memo.x0 + (c.b.memo.x1 - c.b.memo.x0) * u;
          c.b.facing = c.b.memo.x1 > c.b.memo.x0 ? 1 : -1;
          every(t, dt, 0.1, 0.32, burst(c, 8), () =>
            hazard(c, {
              kind: 'card',
              behavior: 'arc',
              x: c.b.x,
              y: c.b.y,
              vx: randomRange(c.s, -30, 30),
              vy: 120,
              gravity: 200,
              radius: 5,
              ttl: 3,
              isSpinBounceable: true,
            }),
          );
          return u >= 1;
        },
      },
      boomerangCard,
      stackShuffle,
    ],
  ],
};

// --- Maris: Pilates Studio ---------------------------------------------------------------------

function stabilityBall(c: Ctx, dir: number): void {
  const s = speed(c);
  hazard(c, {
    kind: 'stability_ball',
    behavior: 'bounce',
    x: c.b.x + dir * 16,
    y: chestY(c.b),
    vx: 120 * dir * s,
    vy: -120 * s,
    gravity: 600 * s * s,
    bounceVy: 210 * s,
    bouncesLeft: 3,
    radius: 12,
    ttl: 6,
    isSpinBounceable: true,
  });
}

function ring(c: Ctx, airborne: boolean): void {
  const s = speed(c);
  hazard(c, {
    kind: 'ring',
    behavior: airborne ? 'bounce' : 'skim',
    x: c.b.x + c.b.facing * 16,
    y: airborne ? FLOOR_Y - 30 : FLOOR_Y - 5,
    vx: 230 * c.b.facing * s,
    vy: airborne ? -200 * s : 0,
    gravity: airborne ? 700 * s * s : 0,
    bounceVy: 200 * s,
    bouncesLeft: airborne ? 2 : 0,
    radius: 5,
    ttl: 4,
    isSpinBounceable: true,
  });
}

const maris: BossScript = {
  arena: 'studio',
  rest: 0.65,
  home: { x: RIGHT, y: FLOOR_Y },
  platforms: [{ kind: 'reformer', x: CENTER, y: 216, w: 72, vx: 45, minX: 150, maxX: 330 }],
  phases: [
    [
      {
        id: 'stability_ball',
        telegraph: 0.6,
        duration: 0.5,
        opening: 0.8,
        start: (c) => {
          for (let i = 0; i < burst(c, 1); i++) stabilityBall(c, c.b.facing);
        },
      },
      {
        id: 'reformer_hop',
        to: (c) => {
          const at = predictPlatformX(c, 'reformer', 0.7 / speed(c));
          return at ? { ...at, peak: 50, time: 0.7 } : floorAt(CENTER);
        },
        telegraph: 0.2,
        duration: 0.6,
        opening: 0.9,
        start: (c) => stabilityBall(c, c.b.facing),
      },
      {
        id: 'floor_hop',
        to: (c) => floorAt(c.p.x < CENTER ? RIGHT : LEFT),
        telegraph: 0.2,
        duration: 0.1,
        opening: 0.6,
      },
    ],
    [
      {
        id: 'ring_volley',
        telegraph: 0.5,
        duration: 0.9,
        opening: 0.8,
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.3, burst(c, 2), () => ring(c, false));
          return undefined;
        },
      },
      {
        id: 'band_barrier',
        telegraph: 0.6,
        duration: 0.5,
        opening: 1.1,
        start: (c) => {
          const dir = c.b.facing;
          zone(c, 'band', clampX(c.b.x + dir * 50, 20), 6, 24, 0.35, 2.6, dir * 35 * speed(c));
        },
      },
      {
        id: 'floor_hop',
        to: (c) => floorAt(c.p.x < CENTER ? RIGHT : LEFT),
        telegraph: 0.2,
        duration: 0.1,
        opening: 0.6,
      },
    ],
    [
      {
        id: 'double_balls',
        telegraph: 0.6,
        duration: 0.5,
        opening: 0.7,
        start: (c) => {
          stabilityBall(c, -1);
          stabilityBall(c, 1);
          if (burst(c, 0) > 0) stabilityBall(c, c.b.facing);
        },
      },
      {
        id: 'reformer_dash',
        to: (c) => floorAt(c.p.x < CENTER ? RIGHT : LEFT),
        telegraph: 0.5,
        duration: 2.5,
        opening: 1.1,
        start: (c) => {
          c.b.memo.x1 = c.b.x < CENTER ? RIGHT : LEFT;
        },
        tick: (c, _t, dt) => {
          const dir = c.b.memo.x1 > c.b.x ? 1 : -1;
          c.b.facing = dir;
          c.b.x += dir * 280 * speed(c) * dt;
          if ((dir > 0 && c.b.x >= c.b.memo.x1) || (dir < 0 && c.b.x <= c.b.memo.x1)) {
            c.b.x = c.b.memo.x1;
            return true;
          }
          return undefined;
        },
      },
      {
        id: 'ring_wave',
        telegraph: 0.5,
        duration: 0.9,
        opening: 0.9,
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.22, burst(c, 3), (i) => ring(c, i % 2 === 1));
          return undefined;
        },
      },
    ],
  ],
};

// --- Flaviane: Velvet Glam Café ----------------------------------------------------------------

function kissHeart(c: Ctx, vx: number, vy: number): void {
  hazard(c, {
    kind: 'heart',
    behavior: 'homing',
    x: c.b.x + c.b.facing * 12,
    y: chestY(c.b),
    vx: vx * speed(c),
    vy: vy * speed(c),
    amp: 0.9,
    radius: 6,
    ttl: 4,
    isSpinBounceable: true,
  });
}

const kissHearts: MoveDef = {
  id: 'kiss_hearts',
  telegraph: 0.6,
  duration: 0.8,
  opening: 0.6,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.35, burst(c, 2), (i) => kissHeart(c, 65 * c.b.facing, i % 2 ? 20 : -30));
    return undefined;
  },
};

const winkPose: MoveDef = { id: 'wink_pose', telegraph: 0.4, duration: 0.5, opening: 1.8 };

const flaviane: BossScript = {
  arena: 'cafe',
  rest: 0.7,
  home: { x: 410, y: 208 },
  platforms: [
    { kind: 'chandelier', x: CENTER, y: 142, w: 56, vx: 24, minX: 210, maxX: 270 },
    { kind: 'stage', x: 410, y: 208, w: 72, vx: 0, minX: 410, maxX: 410 },
  ],
  phases: [
    [
      kissHearts,
      winkPose,
      { ...winkPose, id: 'stage_step', to: (c) => floorAt(clampX(c.p.x + towardPlayer(c) * -100)) },
    ],
    [
      {
        id: 'espresso_spill',
        telegraph: 0.6,
        duration: 0.9,
        opening: 0.9,
        tick: (c, t, dt) => {
          every(t, dt, 0, 0.25, burst(c, 3), (i) =>
            lob(c, 'espresso', c.b.x, chestY(c.b), clampX(c.p.x + (i - 1) * 50), 60, { radius: 5 }),
          );
          return undefined;
        },
      },
      {
        id: 'spotlight_sweep',
        telegraph: 0.6,
        duration: 0.6,
        opening: 1.0,
        start: (c) => {
          const fromLeft = c.p.x > CENTER;
          zone(
            c,
            'spotlight',
            fromLeft ? ARENA_LEFT : ARENA_RIGHT - 50,
            50,
            FLOOR_Y - ARENA_TOP,
            0.3,
            4.5,
            (fromLeft ? 85 : -85) * speed(c),
            ARENA_TOP,
          );
        },
      },
      kissHearts,
    ],
    [
      {
        id: 'chandelier_hop',
        to: (c) => {
          const at = predictPlatformX(c, 'chandelier', 0.8 / speed(c));
          return at ? { ...at, peak: 50, time: 0.8 } : null;
        },
        telegraph: 0.3,
        duration: 0.6,
        opening: 0.4,
        start: (c) => {
          const n = burst(c, 6);
          for (let i = 0; i < n; i++) {
            const a = (Math.PI * 2 * i) / n;
            hazard(c, {
              kind: 'heart',
              behavior: 'linear',
              x: c.b.x,
              y: chestY(c.b),
              vx: Math.cos(a) * 90 * speed(c),
              vy: Math.sin(a) * 90 * speed(c),
              radius: 6,
              ttl: 3,
              isSpinBounceable: true,
            });
          }
        },
      },
      {
        id: 'steam_dash',
        to: (c) => floorAt(c.p.x < CENTER ? RIGHT : LEFT),
        telegraph: 0.5,
        duration: 2.5,
        opening: 1.2,
        start: (c) => {
          c.b.memo.x1 = c.b.x < CENTER ? RIGHT : LEFT;
        },
        tick: (c, t, dt) => {
          const dir = c.b.memo.x1 > c.b.x ? 1 : -1;
          c.b.facing = dir;
          c.b.x += dir * 270 * speed(c) * dt;
          every(t, dt, 0, 0.15, 12, () =>
            hazard(c, {
              kind: 'steam',
              behavior: 'linear',
              x: c.b.x,
              y: FLOOR_Y - 10,
              vy: -30,
              radius: 6,
              ttl: 0.7,
            }),
          );
          if ((dir > 0 && c.b.x >= c.b.memo.x1) || (dir < 0 && c.b.x <= c.b.memo.x1)) {
            c.b.x = c.b.memo.x1;
            return true;
          }
          return undefined;
        },
      },
      kissHearts,
    ],
  ],
};

export const REGULAR_BOSSES: Record<RegularId, BossScript> = {
  didigo,
  bia,
  marcelo,
  kavis,
  drica,
  mariana,
  astephanie,
  maris,
  flaviane,
};

/** Every move id a regular boss can use, per phase (for tests and the Sprite Inspector). */
export function moveIds(id: RegularId, phase: number): string[] {
  const script = REGULAR_BOSSES[id];
  const ids = script.phases[phase - 1].map((m) => m.id);
  if (id === 'marcelo' && phase === 2) ids.push(...dmMoves.map((m) => m.id));
  return ids;
}
