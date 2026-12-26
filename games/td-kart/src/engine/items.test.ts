import { describe, expect, it } from 'vitest';
import {
  BASE_TOP_SPEED,
  CHECKPOINTS,
  COIN_MAX,
  FEATHER_MULT,
  FIXED_DT,
  GREEN_SHELL_BOUNCES,
  HOP_PEAK,
  ITEM_BOX_RESPAWN,
  LIGHTNING_SHRINK_TIME,
  MUSHROOM_TIME,
  PAO_COINS_LOST,
  PAO_COOLDOWN,
  PAO_MIN_RACE_TIME,
  ROJAO_RELEASE_BOOST,
  ROJAO_TIME,
  ROULETTE_TIME,
  SHRINK_SPEED_MULT,
  STAR_TIME,
} from './constants';
import {
  fireItem,
  ITEM_WEIGHTS,
  paoAllowed,
  rankOnEightScale,
  rollItem,
  stepPickups,
  stepProjectiles,
} from './items';
import { hitKart, resolveBumps, stepKart, topSpeed } from './physics';
import { drainEvents, stepRace } from './simulation';
import { human, input, makeRace, placeAt, racing } from './testHelpers';
import { getTrack, isRoadSurface, makeProbe, probeTrack } from './tracks';
import type { GameEvent, ItemType, KartState, RaceState } from './types';

/** An 8-kart race on Espresso Boulevard (walled) with everyone parked far apart. */
function setup(trackId: 'espresso_boulevard' | 'bias_pitch' = 'espresso_boulevard') {
  const state = racing(makeRace({ trackId }));
  const track = getTrack(trackId);
  state.karts.forEach((k, i) => {
    placeAt(track, k, 60 + i * 260);
  });
  return { state, track, me: human(state) };
}

function give(k: KartState, item: ItemType) {
  k.heldItem = item;
  k.itemCount = 0;
}

function runProjectiles(state: RaceState, seconds: number): GameEvent[] {
  const track = getTrack(state.config.trackId);
  const events: GameEvent[] = [];
  for (let t = 0; t < seconds / FIXED_DT; t++) {
    stepProjectiles(state, track, FIXED_DT);
    events.push(...drainEvents(state));
  }
  return events;
}

describe('roulette', () => {
  it('only offers each item inside its placement window', () => {
    const windows: Record<ItemType, [number, number]> = {
      coin: [1, 2],
      banana: [1, 5],
      green_shell: [2, 6],
      red_shell: [3, 7],
      feather: [3, 6],
      mushroom: [3, 8],
      star: [6, 8],
      lightning: [7, 8],
      pao_de_queijo: [6, 8],
      rojao: [8, 8],
    };
    ITEM_WEIGHTS.forEach((row, i) => {
      const rank = i + 1;
      for (const [item] of row) {
        expect(rank).toBeGreaterThanOrEqual(windows[item][0]);
        expect(rank).toBeLessThanOrEqual(windows[item][1]);
      }
    });
    for (const item of Object.keys(windows) as ItemType[]) {
      const [lo, hi] = windows[item];
      for (let r = lo; r <= hi; r++) expect(ITEM_WEIGHTS[r - 1].some(([it]) => it === item)).toBe(true);
    }
    expect(rankOnEightScale(2, 2)).toBe(8);
    expect(rankOnEightScale(1, 8)).toBe(1);
  });

  it('item boxes spin a 1.2 s roulette and respawn after 4 s', () => {
    const { state, me } = setup();
    me.rank = 8;
    const box = state.boxes[0];
    me.x = box.x;
    me.y = box.y;
    stepPickups(state, FIXED_DT);
    expect(box.respawn).toBeCloseTo(ITEM_BOX_RESPAWN);
    expect(me.rouletteTimer).toBeGreaterThan(ROULETTE_TIME - 0.02);
    me.x += 500;
    for (let t = 0; t < ROULETTE_TIME / FIXED_DT + 2; t++) stepPickups(state, FIXED_DT);
    expect(me.rouletteTimer).toBe(0);
    // Too early in the race for a Pão de Queijo; a Rojão can come up.
    expect(['mushroom', 'star', 'lightning', 'rojao']).toContain(me.heldItem);
    for (let t = 0; t < ITEM_BOX_RESPAWN / FIXED_DT; t++) stepPickups(state, FIXED_DT);
    expect(box.respawn).toBe(0);
  });
});

describe('the 8 items', () => {
  it('Coin: the roulette leaves it in the slot instead of paying out on the spot', () => {
    const { state, me } = setup();
    me.coins = 3;
    me.rouletteItem = 'coin';
    me.rouletteTimer = FIXED_DT;
    stepPickups(state, FIXED_DT);
    expect(me.heldItem).toBe('coin');
    expect(me.coins).toBe(3);
  });

  it('Coin: using it adds +2 coins, capped at 10', () => {
    const { state, track, me } = setup();
    me.coins = 9;
    give(me, 'coin');
    expect(fireItem(state, me, 0, track)).toBe(true);
    expect(me.coins).toBe(COIN_MAX);
    expect(me.heldItem).toBeNull();
  });

  it('Banana: dropped behind, spins whoever drives into it', () => {
    const { state, track, me } = setup();
    give(me, 'banana');
    fireItem(state, me, 0, track);
    const peel = state.projectiles[0];
    expect(peel.kind).toBe('banana');
    const back = (peel.x - me.x) * Math.cos(me.angle) + (peel.y - me.y) * Math.sin(me.angle);
    expect(back).toBeLessThan(0);
    const victim = state.karts[1];
    victim.x = peel.x;
    victim.y = peel.y;
    victim.coins = 4;
    runProjectiles(state, 0.1);
    expect(victim.spinTimer).toBeGreaterThan(0);
    expect(victim.coins).toBe(2);
    expect(state.projectiles).toHaveLength(0);
  });

  it('Banana: held forward it is tossed ahead', () => {
    const { state, track, me } = setup();
    give(me, 'banana');
    fireItem(state, me, 1, track);
    const peel = state.projectiles[0];
    const ahead = (peel.x - me.x) * Math.cos(me.angle) + (peel.y - me.y) * Math.sin(me.angle);
    expect(ahead).toBeGreaterThan(20);
  });

  it('Green Shell: bounces off walls up to 5 times, then breaks', () => {
    const { state, track, me } = setup();
    // Fire across the road into the wall.
    me.angle += Math.PI / 2;
    give(me, 'green_shell');
    fireItem(state, me, 1, track);
    // Out of the way: a ricochet can hit its owner too.
    placeAt(track, me, 1900);
    const events = runProjectiles(state, 8);
    expect(events.filter((e) => e.type === 'shell_bounce')).toHaveLength(GREEN_SHELL_BOUNCES);
    expect(events.filter((e) => e.type === 'shell_break')).toHaveLength(1);
    expect(state.projectiles).toHaveLength(0);
  });

  it('Red Shell: follows the waypoints around corners, then locks onto the racer ahead', () => {
    const { state, track, me } = setup();
    const target = state.karts[1];
    placeAt(track, me, 100);
    placeAt(track, target, 700);
    for (const k of state.karts)
      if (k !== me && k !== target) placeAt(track, k, 1400 + state.karts.indexOf(k) * 40);
    me.rank = 4;
    target.rank = 3;
    give(me, 'red_shell');
    fireItem(state, me, 1, track);
    const shell = state.projectiles[0];
    expect(shell.targetId).toBe(target.id);
    const probe = makeProbe();
    let hit = false;
    for (let t = 0; t < 6 / FIXED_DT && !hit; t++) {
      stepProjectiles(state, track, FIXED_DT);
      if (state.projectiles.length === 0) hit = true;
      else expect(isRoadSurface(probeTrack(track, shell.x, shell.y, probe).surface)).toBe(true);
    }
    expect(hit).toBe(true);
    expect(target.spinTimer).toBeGreaterThan(0);
  });

  it('Feather: a 2.2x high hop that clears shells', () => {
    const { state, track, me } = setup();
    give(me, 'feather');
    fireItem(state, me, 0, track);
    let peak = 0;
    for (let t = 0; t < 40; t++) {
      stepKart(state, me, input({ accel: true }), track, FIXED_DT);
      peak = Math.max(peak, me.z);
    }
    expect(peak).toBeGreaterThan(HOP_PEAK * FEATHER_MULT * 0.95);
  });

  it('Mushroom: a 1.1 s burst at 1.35x that ignores off-road', () => {
    const { state, track, me } = setup();
    give(me, 'mushroom');
    const normal = topSpeed(state, me);
    fireItem(state, me, 0, track);
    expect(me.boostTimer).toBeCloseTo(MUSHROOM_TIME);
    expect(topSpeed(state, me)).toBeCloseTo(normal * 1.35);
  });

  it('Super Star: invincible, faster, and shells break on it', () => {
    const { state, track, me } = setup();
    give(me, 'star');
    const normal = topSpeed(state, me);
    fireItem(state, me, 0, track);
    expect(me.starTimer).toBeCloseTo(STAR_TIME);
    expect(topSpeed(state, me)).toBeCloseTo(normal * 1.2);
    const rival = state.karts[1];
    give(rival, 'banana');
    fireItem(state, rival, 0, track);
    const peel = state.projectiles[0];
    me.x = peel.x;
    me.y = peel.y;
    runProjectiles(state, 0.1);
    expect(me.spinTimer).toBe(0);
  });

  it('Lightning: spins and shrinks every rival for 4.5 s, dropping 2 coins', () => {
    const { state, track, me } = setup();
    for (const k of state.karts) k.coins = 3;
    give(me, 'lightning');
    fireItem(state, me, 0, track);
    for (const k of state.karts) {
      if (k === me) {
        expect(k.shrinkTimer).toBe(0);
        continue;
      }
      expect(k.shrinkTimer).toBeCloseTo(LIGHTNING_SHRINK_TIME);
      expect(k.spinTimer).toBeGreaterThan(0);
      expect(k.coins).toBe(1);
      const shrunk = topSpeed(state, k);
      k.shrinkTimer = 0;
      expect(shrunk).toBeCloseTo(topSpeed(state, k) * SHRINK_SPEED_MULT);
    }
  });
});

/** Puts a kart on lap `lap` at arc length `s` with matching race progress (what ranking and the Pão use). */
function progressAt(state: RaceState, k: KartState, s: number, lap = 1, lateral = 0) {
  const track = getTrack(state.config.trackId);
  placeAt(track, k, s, lateral);
  k.lap = lap;
  k.checkpointIndex = Math.floor(s / track.checkpointLen);
  k.raceProgress = lap * CHECKPOINTS + s / track.checkpointLen;
}

/** Ranks the karts by race progress, as the race does every tick. */
function rank(state: RaceState) {
  [...state.karts]
    .sort((a, b) => b.raceProgress - a.raceProgress)
    .forEach((k, i) => {
      k.rank = i + 1;
    });
}

function rolls(state: RaceState, r: number, n = 400): Set<ItemType> {
  const out = new Set<ItemType>();
  for (let i = 0; i < n; i++) {
    const item = rollItem(state, r);
    if (item) out.add(item);
  }
  return out;
}

describe('catch-up items', () => {
  it('Pão de Queijo: rolled only after 20 s, never with one in flight, then 12 s after it lands', () => {
    const { state, track, me } = setup();
    state.time = PAO_MIN_RACE_TIME - 1;
    expect(rolls(state, 8).has('pao_de_queijo')).toBe(false);
    expect(rolls(state, 8).has('rojao')).toBe(true);
    state.time = PAO_MIN_RACE_TIME;
    expect(rolls(state, 6).has('pao_de_queijo')).toBe(true);
    expect(rolls(state, 6).has('rojao')).toBe(false);
    expect(rolls(state, 5).has('pao_de_queijo')).toBe(false);

    give(me, 'pao_de_queijo');
    expect(fireItem(state, me, 0, track)).toBe(true);
    expect(paoAllowed(state)).toBe(false);
    expect(rolls(state, 8).has('pao_de_queijo')).toBe(false);
    state.projectiles.length = 0;
    state.paoReadyAt = state.time + PAO_COOLDOWN;
    state.time += PAO_COOLDOWN - 0.1;
    expect(paoAllowed(state)).toBe(false);
    state.time += 0.1;
    expect(paoAllowed(state)).toBe(true);
  });

  it('1st place never gets either, even when only they are enabled or after taking the lead mid-roulette', () => {
    const { state, me } = setup();
    const leaderNever: ItemType[] = ['pao_de_queijo', 'rojao'];
    state.time = 60;
    state.config.items = ['pao_de_queijo', 'rojao', 'mushroom'];
    for (const item of leaderNever) expect(rolls(state, 1).has(item)).toBe(false);
    state.config.items = ['pao_de_queijo', 'rojao'];
    expect(rolls(state, 1).size).toBe(0);

    state.config.items = undefined;
    me.rank = 1;
    me.rouletteItem = 'rojao';
    me.rouletteTimer = FIXED_DT;
    stepPickups(state, FIXED_DT);
    expect(me.heldItem).not.toBeNull();
    expect(leaderNever).not.toContain(me.heldItem);
  });

  it('neither is ever rolled in Time Trial', () => {
    const state = racing(makeRace({ mode: 'time_trial', cpuRacers: [], trackId: 'espresso_boulevard' }));
    state.time = 60;
    const got = rolls(state, 8);
    expect(got.has('pao_de_queijo')).toBe(false);
    expect(got.has('rojao')).toBe(false);
  });

  /** Me in last, the leader well ahead with a kart beside it and one a little behind. */
  function paoScene() {
    const { state, track, me } = setup();
    state.time = 40;
    const [, leader, beside, behind, ...rest] = state.karts;
    progressAt(state, me, 200);
    progressAt(state, leader, 1400);
    progressAt(state, beside, 1400, 1, 0.35);
    progressAt(state, behind, 1300);
    rest.forEach((k, i) => {
      progressAt(state, k, 300 + i * 40, 1, 0.6);
    });
    // The beside kart is a hair behind the leader in progress, so the leader stays 1st.
    beside.raceProgress -= 0.01;
    rank(state);
    expect(leader.rank).toBe(1);
    expect(Math.hypot(beside.x - leader.x, beside.y - leader.y)).toBeLessThan(24);
    return { state, track, me, leader, beside, behind };
  }

  it('Pão de Queijo: flies to the leader, warns them, and the blast also hits karts close by', () => {
    const { state, track, me, leader, beside, behind } = paoScene();
    leader.coins = 5;
    give(me, 'pao_de_queijo');
    fireItem(state, me, 0, track);
    const events = runProjectiles(state, 8);
    const warn = events.findIndex((e) => e.type === 'pao_warning' && e.kartId === leader.id);
    const blast = events.findIndex((e) => e.type === 'pao_blast');
    expect(warn).toBeGreaterThanOrEqual(0);
    expect(blast).toBeGreaterThan(warn);
    expect(state.projectiles).toHaveLength(0);
    expect(leader.spinTimer).toBeGreaterThan(1.2);
    expect(leader.coins).toBe(5 - PAO_COINS_LOST);
    expect(beside.spinTimer).toBeGreaterThan(0);
    expect(behind.spinTimer).toBe(0);
    expect(me.spinTimer).toBe(0);
    expect(state.paoReadyAt).toBeCloseTo(state.time + PAO_COOLDOWN);
  });

  it('Pão de Queijo: retargets whoever is 1st when it arrives, and goes through post-hit invulnerability', () => {
    const { state, track, me, leader, behind } = paoScene();
    give(me, 'pao_de_queijo');
    fireItem(state, me, 0, track);
    runProjectiles(state, 0.3);
    // The kart behind takes the lead (and has just been hit) while it is in the air.
    progressAt(state, behind, 1600);
    behind.invulnTimer = 1;
    rank(state);
    runProjectiles(state, 8);
    expect(behind.spinTimer).toBeGreaterThan(1.2);
    expect(leader.spinTimer).toBe(0);
  });

  it('Pão de Queijo: a Super Brigadeiro blocks it (the cooldown still starts)', () => {
    const { state, track, me, leader, beside } = paoScene();
    leader.starTimer = 5;
    leader.coins = 5;
    give(me, 'pao_de_queijo');
    fireItem(state, me, 0, track);
    const events = runProjectiles(state, 8);
    expect(events.some((e) => e.type === 'pao_blast')).toBe(true);
    expect(leader.spinTimer).toBe(0);
    expect(leader.coins).toBe(5);
    expect(beside.spinTimer).toBeGreaterThan(0);
    expect(paoAllowed(state)).toBe(false);
  });

  it('Rojão: an invincible autopilot well above top speed that shoves karts aside, then lets go', () => {
    const { state, track, me } = setup();
    const other = state.karts[1];
    progressAt(state, me, 200, 1, 0.5);
    progressAt(state, other, 2000);
    give(me, 'rojao');
    expect(fireItem(state, me, 0, track)).toBe(true);
    const startS = me.rojaoS;
    const steerLeft = input({ steer: -1, brake: true });
    for (let t = 0; t < 1 / FIXED_DT; t++) stepKart(state, me, steerLeft, track, FIXED_DT);
    expect(me.rojaoTimer).toBeGreaterThan(0);
    expect(me.speed).toBeGreaterThan(topSpeed(state, me) * 1.5);
    expect(me.rojaoS - startS).toBeGreaterThan(BASE_TOP_SPEED);
    expect(hitKart(state, me, 'test')).toBe(false);
    give(me, 'banana');
    expect(fireItem(state, me, 0, track)).toBe(false);

    other.x = me.x + Math.cos(me.angle) * 6;
    other.y = me.y + Math.sin(me.angle) * 6;
    resolveBumps(state);
    expect(other.spinTimer).toBeGreaterThan(0);
    expect(me.spinTimer).toBe(0);

    drainEvents(state);
    const events: GameEvent[] = [];
    for (let t = 0; t < (ROJAO_TIME + 2.5) / FIXED_DT && me.rojaoTimer > 0; t++) {
      stepKart(state, me, steerLeft, track, FIXED_DT);
      events.push(...drainEvents(state));
    }
    expect(me.rojaoTimer).toBe(0);
    expect(events.some((e) => e.type === 'rojao_end')).toBe(true);
    expect(me.boostTimer).toBeGreaterThan(ROJAO_RELEASE_BOOST - 0.05);
    expect(me.invulnTimer).toBeGreaterThan(0.9);
    const surface = probeTrack(track, me.x, me.y, makeProbe()).surface;
    expect(isRoadSurface(surface)).toBe(true);
  });

  it('Rojão: lets go before the finish line on the final lap', () => {
    const { state, track, me } = setup();
    const finalLap = state.laps;
    progressAt(state, me, track.length - 500, finalLap);
    give(me, 'rojao');
    fireItem(state, me, 0, track);
    let rodeTo = 0;
    for (let t = 0; t < ROJAO_TIME / FIXED_DT && me.rojaoTimer > 0; t++) {
      stepRace(state, input());
      rodeTo = me.rojaoS;
    }
    expect(me.rojaoTimer).toBe(0);
    expect(me.finished).toBe(false);
    expect(me.lap).toBe(finalLap);
    expect(track.length - (rodeTo % track.length)).toBeLessThan(200);
  });
});

describe('item selection (Settings)', () => {
  it('only rolls enabled items, falling back to any enabled item when the rank has none', () => {
    const { state } = setup();
    state.time = 100;
    state.config = { ...state.config, items: ['coin', 'lightning'] };
    expect(state.karts).toHaveLength(8);
    for (let r = 1; r <= 8; r++) {
      for (const item of rolls(state, r, 200)) expect(['coin', 'lightning']).toContain(item);
    }
    // 1st place's row has the Coin only; 3rd place's row has neither, so both come up evenly.
    expect(rolls(state, 1)).toEqual(new Set(['coin']));
    expect(rolls(state, 3)).toEqual(new Set(['coin', 'lightning']));
  });

  it('gives nothing when no enabled item can come up right now', () => {
    const { state } = setup();
    state.time = 0;
    state.config = { ...state.config, items: ['pao_de_queijo'] };
    expect(rollItem(state, state.karts.length)).toBeNull();
  });
});
