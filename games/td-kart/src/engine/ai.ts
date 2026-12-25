import {
  BOSS_ATTACK_MAX,
  BOSS_ATTACK_MIN,
  BOSS_TELEGRAPH,
  LANE_WAVE_COVER,
  LANE_WAVE_LIFE,
  RUBBER_BAND_MAX,
  RUBBER_BAND_MIN,
  RUBBER_BAND_OFF_FRACTION,
} from './constants';
import { fireItem, spawnD20Shell, spawnSlick } from './items';
import { topSpeed } from './physics';
import { pick, random, randomRange } from './prng';
import { EDGES, lanePoint, makeProbe, probeTrack, sampleAhead, type Track } from './tracks';
import type { BossAttack, InputState, KartState, LaneWave, RaceState } from './types';

const probe = makeProbe();
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function emptyInput(): InputState {
  return {
    steer: 0,
    accel: false,
    brake: false,
    drift: false,
    driftPressed: false,
    itemPressed: false,
    aimDir: 0,
    pausePressed: false,
  };
}

/** Fraction (0..1) of the current lap a kart has covered, from its continuous progress. */
export function lapFraction(k: KartState): number {
  return clamp((k.raceProgress - k.lap * 16) / 16, 0, 1);
}

/**
 * Gentle rubber-banding for a CPU: within [0.92, 1.06] of normal pace depending on its gap to the
 * player, and exactly 1 once either of them is in the final 15% of the last lap.
 */
export function rubberBand(state: RaceState, cpu: KartState, human: KartState | undefined): number {
  if (!human || state.config.mode === 'time_trial' || cpu.isBoss) return 1;
  const finalStretch = (k: KartState) => k.lap >= state.laps && lapFraction(k) >= RUBBER_BAND_OFF_FRACTION;
  if (finalStretch(cpu) || finalStretch(human) || human.finished) return 1;
  const gapLaps = (human.raceProgress - cpu.raceProgress) / 16;
  return clamp(1 + gapLaps * 0.5, RUBBER_BAND_MIN, RUBBER_BAND_MAX);
}

type Obstacle = { x: number; y: number; r: number };

/** Things a CPU steers around: dropped items, oil/void patches, solid props, hazards and lane waves. */
function nearbyObstacles(state: RaceState, k: KartState, track: Track, range: number): Obstacle[] {
  const out: Obstacle[] = [];
  const near = (x: number, y: number) => Math.abs(x - k.x) < range && Math.abs(y - k.y) < range;
  for (const p of state.projectiles) {
    if ((p.kind === 'banana' || p.kind === 'slick') && near(p.x, p.y)) out.push({ x: p.x, y: p.y, r: 10 });
  }
  for (const f of track.features) {
    if ((f.surface === 'oil' || f.surface === 'void' || f.surface === 'offroad_light') && near(f.cx, f.cy)) {
      if (f.surface === 'void' && f.halfWid > 40) continue;
      out.push({ x: f.cx, y: f.cy, r: Math.max(f.halfWid, f.halfLen) });
    }
  }
  for (const o of track.obstacles) if (near(o.x, o.y)) out.push({ x: o.x, y: o.y, r: o.radius + 4 });
  for (const w of state.waves) {
    const mid = lanePoint(track, (w.s0 + w.s1) / 2, (w.latMin + w.latMax) / 2);
    if (near(mid.x, mid.y)) out.push({ x: mid.x, y: mid.y, r: ((w.latMax - w.latMin) / 2) * 44 + 6 });
  }
  return out;
}

/**
 * Lane-following CPU driver (also the player's autopilot and the bot in tests): aims at a lookahead
 * point on its lane, steers around hazards, eases off before sharp turns, recovers when stuck and uses
 * items on simple heuristics. Writes into and returns `out`.
 */
export function cpuInput(
  state: RaceState,
  k: KartState,
  track: Track,
  dt: number,
  out = emptyInput(),
): InputState {
  out.steer = 0;
  out.accel = true;
  out.brake = false;
  out.drift = false;
  out.driftPressed = false;
  out.itemPressed = false;
  out.aimDir = 0;
  out.pausePressed = false;

  probeTrack(track, k.x, k.y, probe);
  const onBranch = track.branch[probe.sample] >= 0 && (probe.mainSample < 0 || probe.mainEdgeDist > 6);
  const base = onBranch || probe.mainSample < 0 ? probe.sample : probe.mainSample;
  const speed = Math.max(Math.abs(k.speed), 40);
  const top = topSpeed(state, k);

  k.aiLaneTimer -= dt;
  if (k.aiLaneTimer <= 0) {
    k.aiLaneTimer = randomRange(state, 2, 5);
    k.aiLaneOffset = randomRange(state, -0.2, 0.2);
  }

  const look = 24 + speed * 0.3;
  const ti = sampleAhead(track, base, look);
  // Hug the centre where the edge is a drop.
  const voidEdge = EDGES[track.edge[ti]] === 'void' || EDGES[track.edge[base]] === 'void';
  const lane = onBranch ? 0 : voidEdge ? k.aiLaneOffset * 0.4 : k.aiLaneOffset;
  let tx = track.sx[ti] - track.ty[ti] * lane * track.hw[ti];
  let ty = track.sy[ti] + track.tx[ti] * lane * track.hw[ti];

  // Steer around hazards between the kart and its target.
  const dx = tx - k.x;
  const dy = ty - k.y;
  const dlen = Math.hypot(dx, dy) || 1;
  const ux = dx / dlen;
  const uy = dy / dlen;
  for (const o of nearbyObstacles(state, k, track, 120)) {
    const ox = o.x - k.x;
    const oy = o.y - k.y;
    const along = ox * ux + oy * uy;
    if (along < 0 || along > dlen + 40) continue;
    const across = -ox * uy + oy * ux;
    const clear = o.r + 9;
    if (Math.abs(across) >= clear) continue;
    const side = across >= 0 ? -1 : 1;
    const shift = clear - Math.abs(across) + 4;
    tx += -uy * side * shift;
    ty += ux * side * shift;
  }

  const desired = Math.atan2(ty - k.y, tx - k.x);
  const diff = wrapAngle(desired - k.angle);
  out.steer = clamp(diff * 2.8, -1, 1);

  const fi = sampleAhead(track, base, 50 + speed * 0.8);
  const farDiff = wrapAngle(Math.atan2(track.sy[fi] - k.y, track.sx[fi] - k.x) - k.angle);
  if (Math.abs(farDiff) > 1.1 && k.speed > top * 0.68) out.accel = false;
  if (voidEdge && Math.abs(probe.lateral) > 0.6 && k.speed > top * 0.5) {
    const outward = (k.vx * -track.ty[base] + k.vy * track.tx[base]) * Math.sign(probe.lateral);
    if (outward > 15) out.accel = false;
    if (outward > 40) out.brake = true;
  }
  if (Math.abs(diff) > 1.3 && k.speed > 60) {
    out.accel = false;
    out.brake = true;
  }

  // Stuck against something: back up while steering the other way, then try again.
  if (state.phase === 'racing' || state.phase === 'finishing') {
    if (k.aiStuckTimer < 0) {
      k.aiStuckTimer = Math.min(0, k.aiStuckTimer + dt);
      out.accel = false;
      out.brake = true;
      out.steer = -Math.sign(diff || 1);
      return out;
    }
    if (Math.abs(k.speed) < 14 && k.spinTimer <= 0 && k.rescueTimer <= 0) k.aiStuckTimer += dt;
    else k.aiStuckTimer = 0;
    if (k.aiStuckTimer > 1.2) k.aiStuckTimer = -0.8;
  }

  if (k.heldItem && k.rouletteTimer <= 0 && !k.isHuman) decideItem(state, k, dt, out, farDiff);
  return out;
}

function decideItem(state: RaceState, k: KartState, dt: number, out: InputState, farDiff: number) {
  k.aiItemTimer += dt;
  const t = k.aiItemTimer;
  const fx = Math.cos(k.angle);
  const fy = Math.sin(k.angle);
  let ahead: KartState | null = null;
  let behind: KartState | null = null;
  for (const o of state.karts) {
    if (o === k || o.rescueTimer > 0) continue;
    const dx = o.x - k.x;
    const dy = o.y - k.y;
    const d = Math.hypot(dx, dy);
    const along = (dx * fx + dy * fy) / (d || 1);
    if (along > 0.95 && d < 150) ahead = o;
    else if (along < -0.7 && d < 60) behind = o;
  }
  let use = false;
  let aim: -1 | 0 | 1 = 0;
  switch (k.heldItem) {
    case 'mushroom':
      use = (Math.abs(farDiff) < 0.35 && t > 0.3) || t > 2.5;
      break;
    case 'star':
    case 'lightning':
      use = t > 0.4;
      break;
    case 'feather':
      use = t > 2.5;
      break;
    case 'banana':
      if (behind && t > 0.3) use = true;
      else if (t > 4) use = true;
      aim = -1;
      break;
    case 'green_shell':
      if (ahead && t > 0.3) {
        use = true;
        aim = 1;
      } else if (behind && t > 0.3) {
        use = true;
        aim = -1;
      } else if (t > 5) use = true;
      break;
    case 'red_shell':
      if (k.rank > 1 && t > 0.4) use = true;
      else if (behind && t > 0.4) {
        use = true;
        aim = -1;
      } else if (t > 7) {
        use = true;
        aim = -1;
      }
      break;
    case 'coin':
    case 'rojao':
      use = t > 0.3;
      break;
    case 'pao_de_queijo': {
      // Fire it when the leader is clearly ahead (a quarter lap or more); a leader keeps it.
      const leader = state.karts.find((o) => o.rank === 1);
      const gap = leader ? leader.raceProgress - k.raceProgress : 0;
      if (k.rank > 1 && t > 0.6 && (gap >= 4 || t > 6)) use = true;
      break;
    }
  }
  if (use) {
    out.itemPressed = true;
    out.aimDir = aim;
  }
}

/** A lane band for a boss wave covering at most 40% of the road, so a clean lane always remains. */
export function laneWaveBand(state: RaceState): { latMin: number; latMax: number } {
  const center = pick(state, [-0.6, 0, 0.6]);
  const half = LANE_WAVE_COVER / 2;
  const latMin = clamp(center - half, -1, 1 - LANE_WAVE_COVER);
  return { latMin, latMax: latMin + LANE_WAVE_COVER };
}

/**
 * Kafladidristemarmaris's chaos items: each attack is announced with a 1.0 s telegraph (state +
 * `boss_telegraph` event) before it fires.
 */
export function stepBoss(state: RaceState, boss: KartState, track: Track, dt: number): void {
  const player = state.karts.find((k) => k.isHuman);
  if (!player || boss.finished || player.finished) return;
  if (!boss.bossTelegraph) {
    boss.bossAttackTimer -= dt;
    if (boss.bossAttackTimer > 0) return;
    const type = pick<BossAttack>(state, ['slick', 'd20_shell', 'lane_wave']);
    boss.bossTelegraph = { type, timer: BOSS_TELEGRAPH };
    state.events.push({ type: 'boss_telegraph', attack: type });
    if (type === 'lane_wave') {
      probeTrack(track, player.x, player.y, probe);
      const s = track.s[probe.mainSample >= 0 ? probe.mainSample : probe.sample];
      const band = laneWaveBand(state);
      const wave: LaneWave = {
        id: state.nextId++,
        element: pick(state, ['lightning', 'fire', 'ice'] as const),
        s0: (s + 200) % track.length,
        s1: (s + 260) % track.length,
        latMin: band.latMin,
        latMax: band.latMax,
        telegraph: BOSS_TELEGRAPH,
        life: LANE_WAVE_LIFE,
      };
      state.waves.push(wave);
    }
    return;
  }
  boss.bossTelegraph.timer -= dt;
  if (boss.bossTelegraph.timer > 0) return;
  const attack = boss.bossTelegraph.type;
  boss.bossTelegraph = null;
  boss.bossAttackTimer = randomRange(state, BOSS_ATTACK_MIN, BOSS_ATTACK_MAX);
  state.events.push({ type: 'boss_attack', attack });
  if (attack === 'slick') {
    if (boss.raceProgress > player.raceProgress) {
      spawnSlick(state, boss, boss.x - Math.cos(boss.angle) * 16, boss.y - Math.sin(boss.angle) * 16);
    } else {
      probeTrack(track, player.x, player.y, probe);
      const s = track.s[probe.mainSample >= 0 ? probe.mainSample : probe.sample];
      const p = lanePoint(track, s + 150, random(state) - 0.5);
      spawnSlick(state, boss, p.x, p.y);
    }
  } else if (attack === 'd20_shell') {
    spawnD20Shell(state, boss, player);
  }
}

/** Applies a CPU's item decision (shared with the human path in the simulation). */
export function applyItemInput(state: RaceState, k: KartState, input: InputState, track: Track): void {
  if (input.itemPressed && k.heldItem) fireItem(state, k, input.aimDir, track);
}
