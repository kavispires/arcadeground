import { describe, expect, it } from 'vitest';
import {
  COIN_MAX,
  FEATHER_MULT,
  FIXED_DT,
  GREEN_SHELL_BOUNCES,
  HOP_PEAK,
  ITEM_BOX_RESPAWN,
  LIGHTNING_SHRINK_TIME,
  MUSHROOM_TIME,
  ROULETTE_TIME,
  SHRINK_SPEED_MULT,
  STAR_TIME,
} from './constants';
import { fireItem, ITEM_WEIGHTS, rankOnEightScale, stepPickups, stepProjectiles } from './items';
import { stepKart, topSpeed } from './physics';
import { drainEvents } from './simulation';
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
    expect(['mushroom', 'star', 'lightning']).toContain(me.heldItem);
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
