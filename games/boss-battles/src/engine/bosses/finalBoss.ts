/**
 * Kafladidristemarmaris, the secret final boss (spec §9): five phases on the Chaos Castle bridge,
 * a Franken-Clown-Car in Phase 4 (retry checkpoint) and the Fúria Total medley with the Axe.
 */
import { ARENA_LEFT, ARENA_TOP, FLOOR_Y } from '../constants';
import { pick, random, randomRange } from '../prng';
import {
  aimVy,
  type BossScript,
  boomerangVy,
  burst,
  CENTER,
  type Ctx,
  chain,
  chestY,
  clampX,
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
  teleport,
  towardPlayer,
  zone,
} from './kit';

/** Final boss Phase 5 geometry: lava eats the left edge, the barrier guards the Axe on the right. */
export const LAVA_WIDTH = 44;
export const BARRIER_X = 424;
export const AXE_X = 446;
export const CAR_HOVER_Y = 118;
const PERCHES = [
  { x: 110, y: 186 },
  { x: 370, y: 186 },
];

function soccer(c: Ctx, vy: number): void {
  const s = speed(c);
  hazard(c, {
    kind: 'soccer',
    behavior: 'bounce',
    x: c.b.x + c.b.facing * 18,
    y: chestY(c.b) + 12,
    vx: 140 * c.b.facing * s,
    vy: vy * s,
    gravity: 700 * s * s,
    bounceVy: 260 * s,
    bouncesLeft: 4,
    radius: 7,
    ttl: 6,
    isSpinBounceable: true,
  });
}

const soccerVolley: MoveDef = {
  id: 'soccer_volley',
  telegraph: 0.6,
  duration: 0.7,
  opening: 0.3,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.3, burst(c, 2), (i) => soccer(c, i % 2 ? -220 : -150));
    return undefined;
  },
};

const sparkDouble: MoveDef = {
  id: 'spark_double',
  telegraph: 0.5,
  duration: 0.7,
  opening: 1.1,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.3, burst(c, 2), () => {
      const spark = floorShot(c, 'spark', c.b.facing, 190, 5);
      spark.bouncesLeft = 1;
    });
    return undefined;
  },
};

const lumber: MoveDef = {
  id: 'lumber',
  to: (c) => ({ x: clampX(c.p.x - towardPlayer(c) * 110, 50), y: c.s.floorY, peak: 20, time: 0.8 }),
  telegraph: 0.1,
  duration: 0.1,
  opening: 0.2,
};

const soundwave: MoveDef = {
  id: 'soundwave',
  telegraph: 0.5,
  duration: 0.6,
  opening: 0.6,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.45, burst(c, 1), () =>
      hazard(c, {
        kind: 'soundwave',
        behavior: 'grow',
        x: c.b.x + c.b.facing * 20,
        y: Math.min(c.b.y, c.s.floorY) - 34,
        vx: 125 * c.b.facing * speed(c),
        vy: aimVy(c, c.b.x, Math.min(c.b.y, c.s.floorY) - 34, 125 * speed(c)),
        radius: 5,
        amp: 14,
        ttl: 5,
      }),
    );
    return undefined;
  },
};

const hatTeleport: MoveDef = {
  id: 'hat_teleport',
  telegraph: 0.6,
  duration: 0.8,
  opening: 0.6,
  start: (c) => {
    const dest = c.p.x < CENTER ? PERCHES[1] : PERCHES[0];
    teleport(c, dest.x, dest.y);
  },
  tick: (c, t, dt) => {
    if (t >= 0.25 && t - dt < 0.25) soundwave.tick?.(c, 0, dt);
    return undefined;
  },
};

const d20Pound: MoveDef = {
  id: 'd20_pound',
  to: (c) => ({ x: clampX(c.p.x, 60), y: c.s.floorY, peak: 90, time: 0.9 }),
  telegraph: 0.3,
  duration: 0.3,
  opening: 1.3,
  start: (c) => {
    slam(c);
    shockwaves(c);
  },
};

const parasolSplash: MoveDef = {
  id: 'parasol_splash',
  to: (c) => ({ x: clampX(c.p.x - towardPlayer(c) * 120, 50), y: 104, peak: 30, time: 0.6 }),
  telegraph: 0.4,
  duration: 4,
  opening: 1.2,
  start: (c) => {
    c.b.memo.air = 1;
  },
  tick: (c, t, dt) => {
    c.b.y += 48 * speed(c) * dt;
    c.b.x = clampX(c.b.x + towardPlayer(c) * 36 * speed(c) * dt, 50);
    every(t, dt, 0.3, 0.55, 6, () => lob(c, 'splash', c.b.x, chestY(c.b), clampX(c.p.x), 30, { radius: 6 }));
    if (c.b.y >= c.s.floorY) {
      c.b.y = c.s.floorY;
      c.b.memo.air = 0;
      return true;
    }
    return undefined;
  },
};

const ballsAndRings: MoveDef = {
  id: 'balls_rings',
  telegraph: 0.6,
  duration: 1.2,
  opening: 1.0,
  tick: (c, t, dt) => {
    const s = speed(c);
    every(t, dt, 0, 0.4, burst(c, 3), (i) => {
      if (i % 2 === 0) {
        hazard(c, {
          kind: 'stability_ball',
          behavior: 'bounce',
          x: c.b.x + c.b.facing * 18,
          y: chestY(c.b),
          vx: 110 * c.b.facing * s,
          vy: -140 * s,
          gravity: 600 * s * s,
          bounceVy: 220 * s,
          bouncesLeft: 3,
          radius: 12,
          ttl: 6,
          isSpinBounceable: true,
        });
      } else {
        hazard(c, {
          kind: 'ring',
          behavior: 'skim',
          x: c.b.x + c.b.facing * 18,
          y: c.s.floorY - 5,
          vx: 220 * c.b.facing * s,
          radius: 5,
          ttl: 4,
          isSpinBounceable: true,
        });
      }
    });
    return undefined;
  },
};

// --- Phase 4: the Franken-Clown-Car hovers, then swoops low to be stomped ------------------------

const carCards: MoveDef = {
  id: 'car_cards',
  telegraph: 0.5,
  duration: 0.8,
  opening: 0,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.35, burst(c, 2), (i) =>
      hazard(c, {
        kind: 'card',
        behavior: 'boomerang',
        x: c.b.x,
        y: chestY(c.b),
        vx: 250 * towardPlayer(c) * speed(c),
        vy: (i % 2 ? 60 : 110) * speed(c),
        radius: 5,
        ttl: 3.5,
        isSpinBounceable: true,
      }),
    );
    return undefined;
  },
};

const carBoxesHearts: MoveDef = {
  id: 'car_boxes_hearts',
  telegraph: 0.5,
  duration: 1.0,
  opening: 0,
  tick: (c, t, dt) => {
    every(t, dt, 0, 1, 1, () =>
      hazard(c, {
        kind: random(c.s) < 0.5 ? 'plushie_box' : 'coin_box',
        behavior: 'arc',
        x: c.b.x,
        y: c.b.y,
        vx: (c.p.x - c.b.x) * 0.8,
        vy: -60,
        gravity: 500,
        radius: 8,
        ttl: 4,
        isSpinBounceable: true,
      }),
    );
    every(t, dt, 0.3, 0.3, burst(c, 2), () =>
      hazard(c, {
        kind: 'heart',
        behavior: 'homing',
        x: c.b.x,
        y: chestY(c.b),
        vx: 60 * towardPlayer(c) * speed(c),
        vy: 30,
        amp: 0.9,
        radius: 6,
        ttl: 4,
        isSpinBounceable: true,
      }),
    );
    return undefined;
  },
};

const carPuddles: MoveDef = {
  id: 'car_puddles',
  telegraph: 0.5,
  duration: 1.0,
  opening: 0,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.3, burst(c, 3), (i) =>
      hazard(c, {
        kind: 'espresso',
        behavior: 'arc',
        x: c.b.x + (i - 1) * 14,
        y: c.b.y,
        vx: (i - 1) * 50 + towardPlayer(c) * 30,
        vy: 0,
        gravity: 500,
        radius: 5,
        ttl: 4,
        isSpinBounceable: true,
      }),
    );
    return undefined;
  },
};

const swoop: MoveDef = {
  id: 'swoop',
  telegraph: 0.5,
  duration: 1.5,
  opening: 1.4,
  start: (c) => {
    c.b.memo.swoopX = clampX(c.p.x, 60);
  },
  tick: (c, _t, dt) => {
    const b = c.b;
    b.x += Math.sign(b.memo.swoopX - b.x) * Math.min(Math.abs(b.memo.swoopX - b.x), 160 * speed(c) * dt);
    b.y = Math.min(c.s.floorY - 4, b.y + 260 * speed(c) * dt);
    return b.y >= c.s.floorY - 4;
  },
};

// --- Phase 5: Fúria Total medley ------------------------------------------------------------------

const MEDLEY: MoveDef[] = [
  soccerVolley,
  sparkDouble,
  soundwave,
  { ...d20Pound, to: (c) => ({ x: clampX(c.p.x, 90), y: c.s.floorY, peak: 90, time: 0.9 }) },
  {
    id: 'splash_burst',
    telegraph: 0.4,
    duration: 0.7,
    opening: 0.5,
    tick: (c, t, dt) => {
      every(t, dt, 0, 0.25, burst(c, 2), (i) =>
        lob(c, 'splash', c.b.x, chestY(c.b), clampX(c.p.x + (i % 2 ? 30 : -30)), 70, { radius: 6 }),
      );
      return undefined;
    },
  },
  ballsAndRings,
  {
    id: 'card_flick',
    telegraph: 0.4,
    duration: 0.6,
    opening: 0.5,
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
  },
  {
    id: 'potion_stars',
    telegraph: 0.4,
    duration: 0.8,
    opening: 0.5,
    tick: (c, t, dt) => {
      every(t, dt, 0, 0.2, burst(c, 3), (i) =>
        lob(c, i % 2 ? 'potion' : 'star', c.b.x, chestY(c.b), clampX(c.p.x + randomRange(c.s, -60, 60)), 110),
      );
      return undefined;
    },
  },
  {
    id: 'note_rain',
    telegraph: 0.4,
    duration: 0.9,
    opening: 0.5,
    start: (c) => slam(c),
    tick: (c, t, dt) => {
      every(t, dt, 0.1, 0.2, burst(c, 3), () =>
        hazard(c, {
          kind: 'eighth_note',
          behavior: 'arc',
          x: clampX(c.p.x + randomRange(c.s, -80, 80), 80),
          y: ARENA_TOP - 10,
          vy: 40,
          gravity: 420,
          radius: 6,
          ttl: 4,
          isSpinBounceable: true,
        }),
      );
      return undefined;
    },
  },
];

export const FINAL_BOSS: BossScript = {
  arena: 'chaos_castle',
  rest: 0.55,
  home: { x: RIGHT, y: FLOOR_Y },
  platforms: [],
  phases: [
    [lumber, soccerVolley, sparkDouble],
    [hatTeleport, d20Pound, lumber],
    [parasolSplash, ballsAndRings],
    [carCards, swoop, carBoxesHearts, swoop, carPuddles, swoop],
    MEDLEY,
  ],
  pick: (c, phase) => {
    if (phase === 5) {
      const a = pick(c.s, MEDLEY);
      let b = pick(c.s, MEDLEY);
      if (b === a) b = MEDLEY[(MEDLEY.indexOf(a) + 1) % MEDLEY.length];
      return { ...chain(a, b), opening: 1.0 };
    }
    const list = FINAL_BOSS.phases[phase - 1];
    return list[c.b.attackIndex++ % list.length];
  },
  enterPhase: (c, phase) => setupFinalPhase(c, phase),
  passive: (c, dt) => {
    const b = c.b;
    if (b.phase === 3 && c.s.phase === 'fighting') {
      b.memo.tideT = ((b.memo.tideT ?? 0) + dt) % 10;
      c.s.tide.target = b.memo.tideT < 6.5 ? c.s.floorY - 14 : c.s.floorY + 12;
    }
    if (b.phase === 5 && s5(c)) b.x = Math.max(c.s.lavaRight + 24, Math.min(BARRIER_X - 24, b.x));
    if (
      b.inClownCar &&
      (b.state === 'idle' || b.state === 'telegraph' || (b.state === 'attack' && b.moveId !== 'swoop'))
    ) {
      b.y = Math.max(CAR_HOVER_Y, b.y - 120 * dt);
      const want = clampX(c.p.x + Math.sin(c.s.time * 0.9) * 90, 60);
      b.x += Math.sign(want - b.x) * Math.min(Math.abs(want - b.x), 70 * speed(c) * dt);
    }
  },
};

const s5 = (c: Ctx) => c.s.barrierX !== null;

/** Arena and boss setup for each final phase (also used to start the Phase 4 checkpoint retry). */
export function setupFinalPhase(c: Ctx, phase: number): void {
  const { s, b } = c;
  if (phase === 2) {
    s.platforms = PERCHES.map((p) => ({
      id: s.nextId++,
      kind: 'book',
      x: p.x,
      y: p.y,
      w: 56,
      vx: 0,
      minX: p.x,
      maxX: p.x,
    }));
  }
  if (phase === 3) {
    s.platforms = [
      { id: s.nextId++, kind: 'surfboard', x: 150, y: 204, w: 60, vx: 36, minX: 80, maxX: 220 },
      { id: s.nextId++, kind: 'reformer', x: 330, y: 204, w: 60, vx: -36, minX: 260, maxX: 400 },
    ];
    b.memo.tideT = 0;
  }
  if (phase === 4) {
    s.platforms = [];
    s.tide.target = c.s.floorY + 12;
    b.inClownCar = true;
    b.memo.fly = 1;
    b.memo.air = 0;
    b.width = 50;
    b.height = 44;
    s.events.push({ type: 'checkpoint' });
  }
  if (phase === 5) {
    s.platforms = [];
    s.tide.target = c.s.floorY + 12;
    s.tide.level = c.s.floorY + 12;
    b.inClownCar = false;
    b.memo.fly = 0;
    b.width = 38;
    b.height = 52;
    b.memo.air = b.y < c.s.floorY - 0.5 ? 1 : 0;
    s.lavaRight = ARENA_LEFT + LAVA_WIDTH;
    s.barrierX = BARRIER_X;
    s.axe = { x: AXE_X, y: c.s.floorY };
    zone(c, 'lava', ARENA_LEFT, LAVA_WIDTH, 10, 0, Number.POSITIVE_INFINITY);
    b.x = Math.max(LEFT + 20, Math.min(BARRIER_X - 40, b.x));
  }
}
