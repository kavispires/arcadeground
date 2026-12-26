import { applyItemInput, cpuInput, emptyInput, rubberBand, stepBoss } from './ai';
import {
  BOSS_PACE,
  CHECKPOINTS,
  COUNTDOWN_TIME,
  CPU_PACE_BONUS,
  DEFAULT_LAPS,
  FINISH_OUTRO,
  FIXED_DT,
  FUSION_SKIP_AFTER,
  FUSION_TIME,
  MAX_RACE_TIME,
  WRONG_WAY_DELAY,
} from './constants';
import { fireItem, paoWarningFor, stepHazards, stepPickups, stepProjectiles, stepWaves } from './items';
import { resolveBumps, stepKart } from './physics';
import { random, seedFrom } from './prng';
import { racerStats } from './racers';
import { getTrack, makeProbe, probeTrack, type Track } from './tracks';
import type {
  GameEvent,
  HudSnapshot,
  InputState,
  ItemType,
  KartState,
  RaceConfig,
  RacerId,
  RaceState,
} from './types';

const probe = makeProbe();
const cpuScratch = emptyInput();

function makeKart(
  id: string,
  racerId: RacerId,
  slot: { x: number; y: number; angle: number },
  opts: { isHuman: boolean; isRival: boolean; isBoss: boolean; equal: boolean; skill: number },
): KartState {
  return {
    id,
    racerId,
    isHuman: opts.isHuman,
    isRival: opts.isRival,
    isBoss: opts.isBoss,
    stats: racerStats(racerId, { boss: opts.isBoss, equal: opts.equal && !opts.isBoss }),
    x: slot.x,
    y: slot.y,
    z: 0,
    vz: 0,
    prevX: slot.x,
    prevY: slot.y,
    prevAngle: slot.angle,
    angle: slot.angle,
    speed: 0,
    vx: 0,
    vy: 0,
    steerVisual: 0,
    airTimer: 0,
    airDuration: 0,
    airPeak: 0,
    driftDir: 0,
    driftTimer: 0,
    driftSparked: false,
    boostTimer: 0,
    boostMult: 1,
    starTimer: 0,
    spinTimer: 0,
    shrinkTimer: 0,
    invulnTimer: 0,
    rescueTimer: 0,
    lastSafe: { x: slot.x, y: slot.y, angle: slot.angle },
    coins: 0,
    heldItem: null,
    itemCount: 0,
    rouletteTimer: 0,
    rouletteItem: null,
    rojaoTimer: 0,
    rojaoS: 0,
    rojaoLat: 0,
    rojaoAge: 0,
    lap: 0,
    checkpointIndex: CHECKPOINTS - 1,
    // A full lap's worth so crossing the start line begins lap 1.
    checkpointsPassed: CHECKPOINTS,
    trackS: 0,
    raceProgress: CHECKPOINTS - 1,
    finished: false,
    finishTimeMs: null,
    lapStartMs: 0,
    lapTimesMs: [],
    rank: 1,
    points: 0,
    wrongWayTimer: 0,
    aiLaneOffset: 0,
    aiLaneTimer: 0,
    aiItemTimer: 0,
    aiSkill: opts.skill,
    aiStuckTimer: 0,
    onBoostPad: false,
    bossAttackTimer: 4,
    bossTelegraph: null,
  };
}

/**
 * Builds a race on the grid, ready for the 3-2-1 countdown (the Rainbow Showdown first plays the boss
 * fusion). Deterministic for a given seed.
 */
export function createRace(config: RaceConfig): RaceState {
  const track = getTrack(config.trackId);
  const timeTrial = config.mode === 'time_trial';
  const boss = config.mode === 'boss_showdown';
  const state: RaceState = {
    config,
    laps: config.laps ?? track.def.laps ?? DEFAULT_LAPS,
    phase: boss ? 'fusion' : 'countdown',
    paused: false,
    fusionTimer: boss ? FUSION_TIME : 0,
    countdown: COUNTDOWN_TIME,
    time: 0,
    tick: 0,
    rngState: seedFrom(config.seed),
    karts: [],
    projectiles: [],
    nextId: 1,
    boxes: [],
    coins: [],
    waves: [],
    paoReadyAt: 0,
    finishOrder: [],
    endTimer: 0,
    events: [],
  };
  const cpus = timeTrial ? [] : boss ? (['kafladidristemarmaris'] as RacerId[]) : [...config.cpuRacers];
  const count = cpus.length + 1;
  // The player starts mid-pack (5th of 8), behind the boss in the showdown, alone in Time Trial.
  const humanSlot = timeTrial ? 0 : Math.min(count - 1, 4);
  let cpuIndex = 0;
  for (let slot = 0; slot < count; slot++) {
    const grid = track.grid[slot];
    if (slot === humanSlot) {
      state.karts.push(
        makeKart('p1', config.playerRacer, grid, {
          isHuman: true,
          isRival: false,
          isBoss: false,
          equal: config.equalStats,
          skill: 1,
        }),
      );
      continue;
    }
    const racerId = cpus[cpuIndex++];
    const isRival = racerId === track.def.ownerId;
    const skill = boss ? BOSS_PACE : (isRival ? 1 : 0.95 + random(state) * 0.04) * CPU_PACE_BONUS;
    state.karts.push(
      makeKart(boss ? 'boss' : `cpu${cpuIndex}`, racerId, grid, {
        isHuman: false,
        isRival,
        isBoss: boss,
        equal: config.equalStats,
        skill: config.cc === '50cc' ? skill * 0.97 : skill,
      }),
    );
  }
  const human = state.karts.find((k) => k.isHuman);
  if (human && timeTrial) {
    const n = config.mushrooms ?? 3;
    if (n > 0) {
      human.heldItem = 'mushroom';
      human.itemCount = n - 1;
    }
  }
  if (!timeTrial) {
    state.boxes = track.boxes.map((b) => ({ x: b.x, y: b.y, respawn: 0 }));
    state.coins = track.coins.map((c) => ({ x: c.x, y: c.y, taken: false }));
  }
  for (const k of state.karts) updateProgress(state, k, track);
  updateRanks(state);
  return state;
}

export function trackOf(state: RaceState): Track {
  return getTrack(state.config.trackId);
}

export function humanKart(state: RaceState): KartState | undefined {
  return state.karts.find((k) => k.isHuman);
}

export function setPaused(state: RaceState, paused: boolean): void {
  if (state.phase === 'finished') return;
  state.paused = paused;
}

export function drainEvents(state: RaceState): GameEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}

/** Checkpoint-gated lap counting and continuous progress for live ranking. */
function updateProgress(state: RaceState, k: KartState, track: Track): void {
  probeTrack(track, k.x, k.y, probe);
  const s = track.s[probe.sample];
  k.trackS = s;
  const seg = Math.min(CHECKPOINTS - 1, Math.floor(s / track.checkpointLen));
  let delta = (seg - k.checkpointIndex + CHECKPOINTS) % CHECKPOINTS;
  // Only move forward through the next few checkpoints: no skipping, no reverse laps.
  while (delta >= 1 && delta <= 3) {
    const prev = k.checkpointIndex;
    k.checkpointIndex = (k.checkpointIndex + 1) % CHECKPOINTS;
    k.checkpointsPassed++;
    delta--;
    if (k.checkpointIndex === 0 && prev === CHECKPOINTS - 1) {
      if (k.checkpointsPassed >= Math.ceil(CHECKPOINTS * 0.75)) crossLine(state, k);
      k.checkpointsPassed = 0;
    }
  }
  const frac = seg === k.checkpointIndex ? (s - seg * track.checkpointLen) / track.checkpointLen : 0;
  k.raceProgress = k.lap * CHECKPOINTS + k.checkpointIndex + Math.min(0.999, Math.max(0, frac));
}

function crossLine(state: RaceState, k: KartState): void {
  const nowMs = Math.round(state.time * 1000);
  if (k.lap >= 1) k.lapTimesMs.push(nowMs - k.lapStartMs);
  k.lap++;
  k.lapStartMs = nowMs;
  if (k.finished) return;
  if (k.lap > state.laps) {
    k.finished = true;
    k.finishTimeMs = nowMs;
    state.finishOrder.push(k.id);
    state.events.push({ type: 'finish', kartId: k.id, rank: state.finishOrder.length, timeMs: nowMs });
    if (k.isHuman) {
      state.phase = 'finishing';
      state.endTimer = 0;
    }
  } else if (k.lap >= 2) {
    state.events.push({
      type: 'lap',
      kartId: k.id,
      lap: k.lap,
      final: k.lap === state.laps,
      lapMs: k.lapTimesMs[k.lapTimesMs.length - 1] ?? 0,
    });
  }
}

function updateRanks(state: RaceState): void {
  const order = [...state.karts].sort((a, b) => {
    const fa = state.finishOrder.indexOf(a.id);
    const fb = state.finishOrder.indexOf(b.id);
    if (fa >= 0 || fb >= 0) return (fa < 0 ? 99 : fa) - (fb < 0 ? 99 : fb);
    return b.raceProgress - a.raceProgress;
  });
  order.forEach((k, i) => {
    k.rank = i + 1;
  });
}

function updateWrongWay(state: RaceState, k: KartState, track: Track): void {
  const i = probe.sample;
  const along = k.vx * track.tx[i] + k.vy * track.ty[i];
  const facing = Math.cos(k.angle) * track.tx[i] + Math.sin(k.angle) * track.ty[i];
  const wrong =
    k.rescueTimer <= 0 && k.spinTimer <= 0 && (along < -20 || (facing < -0.4 && Math.abs(k.speed) > 10));
  if (!wrong) {
    k.wrongWayTimer = 0;
    return;
  }
  const before = k.wrongWayTimer;
  k.wrongWayTimer += FIXED_DT;
  if (before < WRONG_WAY_DELAY && k.wrongWayTimer >= WRONG_WAY_DELAY) {
    state.events.push({ type: 'wrong_way', kartId: k.id });
  }
}

/** Ends the race: karts still out on track are placed by progress with an estimated time. */
function finalize(state: RaceState): void {
  const total = state.laps * CHECKPOINTS + 1;
  const rest = state.karts.filter((k) => !k.finished).sort((a, b) => b.raceProgress - a.raceProgress);
  for (const k of rest) {
    const covered = Math.max(1, k.raceProgress - (CHECKPOINTS - 1));
    k.finishTimeMs = Math.round(Math.max(state.time, (state.time * total) / covered) * 1000);
    state.finishOrder.push(k.id);
  }
  updateRanks(state);
  state.phase = 'finished';
  state.events.push({ type: 'race_end' });
}

function holdGrid(state: RaceState): void {
  for (const k of state.karts) {
    k.prevX = k.x;
    k.prevY = k.y;
    k.prevAngle = k.angle;
  }
}

function endFusion(state: RaceState, skipped: boolean): void {
  state.fusionTimer = 0;
  state.phase = 'countdown';
  state.events.push({ type: 'fusion_end', skipped });
  state.events.push({ type: 'countdown', count: Math.ceil(state.countdown) });
}

/**
 * Skips the boss fusion straight to the countdown once it has played `minElapsed` seconds. Returns false
 * outside the fusion, while paused, or too early.
 */
export function skipFusion(state: RaceState, minElapsed = FUSION_SKIP_AFTER): boolean {
  if (state.phase !== 'fusion' || state.paused) return false;
  if (FUSION_TIME - state.fusionTimer < minElapsed - 1e-9) return false;
  endFusion(state, true);
  return true;
}

/** Advances the race by one fixed tick. `input` drives the human kart. */
export function stepRace(state: RaceState, input: InputState): void {
  if (state.paused || state.phase === 'finished') return;
  const dt = FIXED_DT;
  const track = trackOf(state);
  state.tick++;

  if (state.phase === 'fusion') {
    if (state.tick === 1) state.events.push({ type: 'fusion' });
    state.fusionTimer -= dt;
    if (state.fusionTimer <= 1e-9) endFusion(state, false);
    holdGrid(state);
    return;
  }

  if (state.phase === 'countdown') {
    if (state.tick === 1) state.events.push({ type: 'countdown', count: Math.ceil(state.countdown) });
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (state.countdown <= 0) {
      state.countdown = 0;
      state.phase = 'racing';
      state.events.push({ type: 'go' });
    } else if (after < before) {
      state.events.push({ type: 'countdown', count: after });
    }
    holdGrid(state);
    return;
  }

  state.time += dt;
  const human = humanKart(state);
  for (const k of state.karts) {
    if (k.isBoss) stepBoss(state, k, track, dt);
    let kartInput: InputState;
    let scale = 1;
    if (k.isHuman && !k.finished && !state.config.autopilot) {
      kartInput = input;
    } else {
      kartInput = cpuInput(state, k, track, dt, cpuScratch);
      if (!k.isHuman) scale = k.aiSkill * rubberBand(state, k, human);
      if (k.finished) kartInput.itemPressed = false;
    }
    applyItemInput(state, k, kartInput, track);
    stepKart(state, k, kartInput, track, dt, scale);
  }
  resolveBumps(state);
  stepProjectiles(state, track, dt);
  stepPickups(state, dt);
  stepHazards(state, track);
  stepWaves(state, track, dt);
  for (const k of state.karts) {
    updateProgress(state, k, track);
    updateWrongWay(state, k, track);
  }
  updateRanks(state);

  if (state.phase === 'finishing') {
    state.endTimer += dt;
    if (state.endTimer >= FINISH_OUTRO) finalize(state);
  } else if (state.time >= MAX_RACE_TIME) {
    finalize(state);
  }
}

/** Debug only: puts `item` straight into the player's slot (no roulette, no rank or rule checks). */
export function debugGiveItem(state: RaceState, item: ItemType): boolean {
  const k = humanKart(state);
  if (!k || k.finished || state.config.mode === 'time_trial') return false;
  k.heldItem = item;
  k.itemCount = 0;
  k.rouletteTimer = 0;
  return true;
}

/** Debug only: kart `kartId` uses `item` right away (for poking at items from the console). */
export function debugFireItem(state: RaceState, kartId: string, item: ItemType): boolean {
  const k = state.karts.find((q) => q.id === kartId);
  if (!k || k.finished) return false;
  k.heldItem = item;
  k.itemCount = 0;
  k.rouletteTimer = 0;
  return fireItem(state, k, 0, trackOf(state));
}

/**
 * Debug SKIP / L R L R cheat: the player wins the current race on the spot. Returns false when there
 * is nothing to win (Time Trial, or the race is already over).
 */
export function cheatWin(state: RaceState): boolean {
  if (state.config.mode === 'time_trial') return false;
  if (state.phase === 'finished' || state.phase === 'finishing') return false;
  const human = humanKart(state);
  if (!human) return false;
  if (state.phase === 'fusion') {
    state.fusionTimer = 0;
    state.events.push({ type: 'fusion_end', skipped: true });
  }
  human.finished = true;
  human.lap = state.laps + 1;
  human.finishTimeMs = Math.round(state.time * 1000);
  state.finishOrder.unshift(human.id);
  state.phase = 'finishing';
  finalize(state);
  return true;
}

export type RaceResult = {
  kartId: string;
  racerId: RacerId;
  rank: number;
  timeMs: number;
  isHuman: boolean;
  bestLapMs: number | null;
};

export function raceResults(state: RaceState): RaceResult[] {
  return [...state.karts]
    .sort((a, b) => a.rank - b.rank)
    .map((k) => ({
      kartId: k.id,
      racerId: k.racerId,
      rank: k.rank,
      timeMs: k.finishTimeMs ?? Math.round(state.time * 1000),
      isHuman: k.isHuman,
      bestLapMs: k.lapTimesMs.length ? Math.min(...k.lapTimesMs) : null,
    }));
}

export function hudSnapshot(state: RaceState): HudSnapshot {
  const k = humanKart(state) ?? state.karts[0];
  const boss = state.karts.find((b) => b.isBoss);
  return {
    phase: state.phase,
    countdown: Math.ceil(state.countdown),
    rank: k.rank,
    kartCount: state.karts.length,
    lap: Math.min(state.laps, Math.max(1, k.lap)),
    laps: state.laps,
    coins: k.coins,
    item: k.rouletteTimer > 0 ? null : k.heldItem,
    itemCount: k.itemCount,
    rolling: k.rouletteTimer > 0,
    timeMs: Math.floor(((k.finished ? k.finishTimeMs : null) ?? state.time * 1000) / 100) * 100,
    wrongWay: k.wrongWayTimer >= WRONG_WAY_DELAY,
    rescuing: k.rescueTimer > 0,
    star: k.starTimer > 0,
    finished: k.finished,
    bossTelegraph: boss?.bossTelegraph?.type ?? null,
    paoWarning: paoWarningFor(state, k),
    rojao: k.rojaoTimer > 0,
  };
}
