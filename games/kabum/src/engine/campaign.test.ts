import { describe, expect, it } from 'vitest';
import { buildArena, isSafeZone, SPAWN_TILES, spiralOrder } from './arenas';
import {
  campaignFighters,
  campaignUnlocks,
  cursePool,
  GENTLE_CURSES,
  newUnlocks,
  powerUpPool,
  recruitedFriends,
  rivalOrder,
  STAGE_COUNT,
  STAGES,
  stageConfig,
  stageRivals,
  stageStatus,
} from './campaign';
import { CHARACTER_IDS, CHARACTERS } from './characters';
import {
  BASE_BOMBS,
  BASE_RANGE,
  BASE_SPEED,
  BOSS_HIT_INVULN_SEC,
  BOSS_HP,
  BOSS_WARP_MIN_DIST,
  BOSS_WARP_TELEGRAPH_SEC,
  FIXED_DT,
  FUSION_INTRO_SEC,
  ROUND_INTRO_SEC,
} from './constants';
import { idx, inInterior, isPillarCoord } from './grid';
import { applyPowerUp, rollPowerUp } from './powerups';
import {
  bossWarpTarget,
  createMatch,
  inBlastLine,
  nextRound,
  placeBomb,
  specOf,
  toHudSnapshot,
} from './simulation';
import { bomber, burn, eventsOf, place, playingMatch, run, setTile, testConfig } from './testkit';
import type { GameState } from './types';

const ticks = (sec: number) => Math.ceil(sec / FIXED_DT) + 1;

/** Skips straight to the next round (nobody scores). */
const nextRoundOf = (state: GameState) => {
  state.phase = 'round_end';
  nextRound(state);
};

describe('per-bomber equal stats', () => {
  it('normalizes only the listed bombers; the others keep their stats and perks', () => {
    const state = createMatch(
      testConfig({ characters: ['marcelo', 'marcelo'], equalStats: false, normalizedIds: ['p1'] }),
    );
    const p1 = bomber(state, 'p1');
    const cpu = bomber(state, 'cpu1');
    expect(p1.speed).toBe(BASE_SPEED);
    expect(p1.maxBombs).toBe(BASE_BOMBS);
    expect(p1.range).toBe(BASE_RANGE);
    expect(p1.powers.bomb_kick).toBe(false);
    expect(specOf(state, p1).startingPowers).toEqual([]);
    expect(cpu.speed).toBe(CHARACTERS.marcelo.baseSpeed);
    expect(cpu.powers.bomb_kick).toBe(true);
  });

  it('stage 1 is always the starting character, normalized; later stages use the fighter at full stats', () => {
    expect(stageConfig(1, 'kavis', 's', 'flaviane')).toMatchObject({
      characters: ['kavis', expect.anything()],
      equalStats: false,
      normalizedIds: ['p1'],
    });
    expect(stageConfig(2, 'kavis', 's', 'flaviane')).toMatchObject({ normalizedIds: [] });
    expect(stageConfig(2, 'kavis', 's', 'flaviane').characters[0]).toBe('flaviane');
  });

  it('offers the starting character plus recruits, who swap with the player when they would be a rival', () => {
    expect(campaignFighters('kavis', 0)).toEqual(['kavis']);
    expect(campaignFighters('kavis', 2)).toEqual(['kavis', ...recruitedFriends('kavis', 2)]);
    const recruit = recruitedFriends('kavis', 1)[0];
    for (let seed = 0; seed < 20; seed++) {
      const { characters } = stageConfig(5, 'kavis', seed, recruit);
      expect(characters[0]).toBe(recruit);
      expect(new Set(characters).size).toBe(characters.length);
      if (stageRivals(5, 'kavis', seed).includes(recruit)) expect(characters).toContain('kavis');
    }
  });
});

describe('stage power-up pool', () => {
  it('only drops introduced power-ups', () => {
    const holder = { rngState: 7 };
    const pool = powerUpPool(1);
    expect(pool.sort()).toEqual(['bomb_up', 'fire_up', 'speed_up']);
    for (let i = 0; i < 500; i++) expect(pool).toContain(rollPowerUp(holder, pool));
  });

  it('boxes broken in a stage only drop from its pool', () => {
    const state = createMatch(stageConfig(2, 'kavis', 'pool'));
    const pool = powerUpPool(2);
    state.phase = 'playing';
    for (let i = 0; i < state.tiles.length; i++) {
      if (state.tiles[i] === 'soft')
        state.crumbles.push({ x: i % 15, y: Math.floor(i / 15), timer: 0, creditId: 'p1' });
    }
    run(state, 1);
    const drops = eventsOf(state, 'powerup_spawned');
    expect(drops.length).toBeGreaterThan(5);
    for (const d of drops) expect(pool).toContain(d.powerUp);
  });

  it('skulls stick to the gentle curses until all of them are introduced', () => {
    expect(cursePool(7)).toEqual([]);
    expect(cursePool(8)).toEqual(GENTLE_CURSES);
    expect(cursePool(11)).toHaveLength(8);
    const state = playingMatch({ cursePool: ['snail'] });
    const p1 = bomber(state, 'p1');
    for (let i = 0; i < 20; i++) {
      p1.curse = null;
      applyPowerUp(state, p1, 'skull_curse', specOf(state, p1));
      expect(bomber(state, 'p1').curse?.type).toBe('snail');
    }
  });

  it('every power-up is introduced by the end; later stages add none', () => {
    expect(powerUpPool(STAGE_COUNT)).toHaveLength(16);
    expect(STAGES.filter((s) => s.id >= 12).every((s) => s.newPowerUps.length === 0)).toBe(true);
  });
});

describe('Boxes Only layout', () => {
  it('has no interior pillars and keeps every spawn corner clear', () => {
    const layout = buildArena('courtyard', { rngState: 3 }, { layout: 'boxes' });
    for (let y = 0; y < 13; y++) {
      for (let x = 0; x < 15; x++) {
        if (!inInterior(x, y)) continue;
        const kind = layout.tiles[idx(x, y)];
        expect(kind).not.toBe('hard');
        expect(kind).toBe(isSafeZone(x, y) ? 'floor' : 'soft');
      }
    }
    for (const spawn of Object.values(SPAWN_TILES)) expect(layout.tiles[idx(spawn.x, spawn.y)]).toBe('floor');
  });

  it('keeps the arena gimmick floors walkable', () => {
    const layout = buildArena('temple', { rngState: 3 }, { layout: 'boxes' });
    const pads = layout.floors.flatMap((f, i) => (f === 'warp_a' || f === 'warp_b' ? [i] : []));
    expect(pads).toHaveLength(2);
    for (const i of pads) expect(layout.tiles[i]).toBe('floor');
  });

  it('a boxes match uses that layout and its sudden death covers the former pillar spots', () => {
    const state = createMatch(testConfig({ layout: 'boxes' }));
    expect(state.tiles.includes('hard')).toBe(false);
    expect(state.suddenDeath.order).toHaveLength(spiralOrder(false).length);
    expect(state.suddenDeath.order).toContain(idx(2, 2));
    expect(isPillarCoord(2, 2)).toBe(true);
  });
});

describe('boss', () => {
  const bossMatch = (at: Parameters<typeof playingMatch>[1] = {}) =>
    playingMatch({ ...stageConfig(16, 'kavis', 'boss'), equalStats: false }, at);

  it('the last stage is a boss fight in a sealed temple', () => {
    const state = createMatch(stageConfig(16, 'kavis', 'boss'));
    const boss = bomber(state, 'cpu1');
    expect(boss.characterId).toBe('kafladidristemarmaris');
    expect(boss.hp).toBe(BOSS_HP);
    expect(boss.difficulty).toBe('hard');
    expect(state.floors.every((f) => f === 'plain')).toBe(true);
    const soft = state.tiles.filter((t) => t === 'soft').length;
    const normal = createMatch(testConfig({ arena: 'temple' })).tiles.filter((t) => t === 'soft').length;
    expect(soft).toBeLessThan(normal);
  });

  it('opens with the friends fusing into the boss before Round 1, and only once', () => {
    const state = createMatch(stageConfig(16, 'kavis', 'boss'));
    expect(eventsOf(state, 'fusion_intro')).toHaveLength(1);
    expect(eventsOf(state, 'round_intro')).toHaveLength(0);
    expect(toHudSnapshot(state).fusionReveal).toBe(true);

    state.events = [];
    run(state, ticks(FUSION_INTRO_SEC));
    expect(toHudSnapshot(state)).toMatchObject({ fusionReveal: false, phase: 'round_intro' });
    expect(eventsOf(state, 'round_intro')).toHaveLength(1);
    run(state, ticks(ROUND_INTRO_SEC));
    expect(state.phase).toBe('playing');

    nextRoundOf(state);
    expect([state.round, state.phase]).toEqual([2, 'round_intro']);
    expect(toHudSnapshot(state).fusionReveal).toBe(false);
    expect(toHudSnapshot(createMatch(testConfig())).fusionReveal).toBe(false);
  });

  it('shimmers before vanishing, then lands on a safe, reachable tile away from the player', () => {
    const state = bossMatch({ p1: [1, 1], cpu1: [13, 11] });
    // Wall off a pocket the player can't reach and drop a bomb whose cross must be avoided.
    for (let y = 1; y <= 11; y++) setTile(state, 9, y, y % 2 === 0 ? 'hard' : 'soft');
    const p1 = bomber(state, 'p1');
    placeBomb(state, p1, 5, 5);
    const boss = bomber(state, 'cpu1');
    boss.bossWarpTimer = FIXED_DT / 2;
    run(state, 1);
    expect(eventsOf(state, 'boss_shimmer')).toHaveLength(1);
    expect(boss.bossTelegraph).toBeGreaterThan(0);
    expect([boss.x, boss.y]).toEqual([13.5, 11.5]);
    state.events = [];
    run(state, ticks(BOSS_WARP_TELEGRAPH_SEC) - 2);
    expect(eventsOf(state, 'boss_warp')).toHaveLength(0);
    run(state, 2);
    const [warp] = eventsOf(state, 'boss_warp');
    expect(warp).toBeDefined();
    const tx = Math.floor(boss.x);
    const ty = Math.floor(boss.y);
    expect([tx, ty]).toEqual([warp.x, warp.y]);
    expect(tx).toBeLessThan(9);
    expect(Math.abs(tx - 1) + Math.abs(ty - 1)).toBeGreaterThanOrEqual(BOSS_WARP_MIN_DIST);
    expect(state.tiles[idx(tx, ty)]).toBe('floor');
  });

  it('never picks a tile in a blast line or next to the player', () => {
    for (let seed = 0; seed < 40; seed++) {
      const state: GameState = playingMatch(
        { ...stageConfig(16, 'kavis', seed), equalStats: false },
        {
          p1: [7, 5],
        },
      );
      placeBomb(state, bomber(state, 'p1'), 7, 5);
      const target = bossWarpTarget(state, bomber(state, 'cpu1'));
      expect(target).not.toBeNull();
      if (!target) continue;
      expect(inBlastLine(state, target.x, target.y)).toBe(false);
      expect(Math.abs(target.x - 7) + Math.abs(target.y - 5)).toBeGreaterThanOrEqual(BOSS_WARP_MIN_DIST);
      expect(state.tiles[idx(target.x, target.y)]).toBe('floor');
    }
  });

  it('a blast costs 1 HP, grants a short invulnerability and makes him warp; 3 hits defeat him', () => {
    const state = bossMatch({ p1: [1, 1], cpu1: [7, 7] });
    const boss = bomber(state, 'cpu1');
    burn(state, 7, 7, 'p1');
    run(state, 1);
    expect(boss.alive).toBe(true);
    expect(boss.hp).toBe(BOSS_HP - 1);
    expect(boss.invulnTimer).toBeCloseTo(BOSS_HIT_INVULN_SEC - FIXED_DT, 1);
    expect(eventsOf(state, 'boss_hit')).toEqual([{ type: 'boss_hit', bomberId: 'cpu1', hp: BOSS_HP - 1 }]);
    expect(eventsOf(state, 'boss_shimmer')).toHaveLength(1);
    run(state, 5);
    expect(boss.hp).toBe(BOSS_HP - 1);
    for (let hit = 1; hit < BOSS_HP; hit++) {
      run(state, ticks(BOSS_HIT_INVULN_SEC));
      state.flames = [];
      place(state, 'cpu1', 7, 7);
      boss.bossTelegraph = 0;
      burn(state, 7, 7, 'p1');
      run(state, 1);
    }
    expect(boss.alive).toBe(false);
    run(state, ticks(0.5));
    expect(state.lastRound?.winnerId).toBe('p1');
  });

  it('a boss stage ends as a loss when the player goes down', () => {
    const state = bossMatch({ p1: [1, 1] });
    burn(state, 1, 1, 'cpu1');
    run(state, ticks(0.6));
    expect(state.lastRound?.winnerId).toBe('cpu1');
  });
});

describe('campaign progress', () => {
  it('has 16 stages with a Boxes Only stage for every arena and the boss last', () => {
    expect(STAGES).toHaveLength(16);
    expect(
      STAGES.filter((s) => s.layout === 'boxes')
        .map((s) => s.arena)
        .sort(),
    ).toEqual(['courtyard', 'factory', 'frost', 'temple']);
    expect(STAGES.at(-1)?.boss).toBe(true);
  });

  it('stages 1–8 each introduce a new friend; later stages only use recruited friends', () => {
    const order = rivalOrder('drica');
    expect(order).toHaveLength(8);
    expect(order.at(-1)).toBe('bia');
    expect(order).not.toContain('drica');
    for (let id = 1; id <= 8; id++) {
      const rivals = stageRivals(id, 'drica', 'x');
      expect(rivals[0]).toBe(order[id - 1]);
      expect(rivals).toHaveLength(STAGES[id - 1].rivals);
      for (const r of rivals.slice(1)) expect(order.slice(0, id - 1)).toContain(r);
    }
    for (let id = 9; id <= 15; id++) {
      const rivals = stageRivals(id, 'drica', id);
      expect(new Set(rivals).size).toBe(rivals.length);
      for (const r of rivals) expect(order).toContain(r);
    }
    expect(stageRivals(16, 'drica', 'x')).toEqual(['kafladidristemarmaris']);
  });

  it('unlocks free play step by step', () => {
    const fresh = campaignUnlocks('kavis', 0, []);
    expect(fresh.modes).toEqual([]);
    expect(fresh.characters).toEqual(['kavis']);
    expect(fresh.powerUps).toEqual([]);

    const two = campaignUnlocks('kavis', 2, ['courtyard', 'factory']);
    expect(two.modes).toEqual(['battle']);
    expect(two.characters).toEqual(['kavis', ...recruitedFriends('kavis', 2)]);
    expect(two.arenas).toEqual(['courtyard', 'factory']);
    expect(two.boxesArenas).toEqual([]);
    expect(two.hard).toBe(false);

    const four = campaignUnlocks('kavis', 4, ['courtyard', 'factory', 'frost']);
    expect(four.modes).toEqual(['battle', 'coin_rush']);
    expect(four.boxesArenas).toEqual(['courtyard']);
    expect(four.powerUps).toContain('pierce_bomb');
    expect(four.powerUps).not.toContain('power_glove');
    expect(newUnlocks(two, four)).toMatchObject({
      modes: ['coin_rush'],
      arenas: ['frost'],
      boxesArenas: ['courtyard'],
    });

    const done = campaignUnlocks('kavis', STAGE_COUNT, []);
    expect(done).toMatchObject({ complete: true, hard: true, equalStats: true });
    expect(done.characters).toEqual(CHARACTER_IDS);
    expect(campaignUnlocks('kavis', 0, [], true).complete).toBe(true);
  });

  it('stage status: cleared, the next one, the rest locked (debug opens all)', () => {
    expect(stageStatus(1, 1)).toBe('cleared');
    expect(stageStatus(2, 1)).toBe('next');
    expect(stageStatus(3, 1)).toBe('locked');
    expect(stageStatus(16, 1, true)).toBe('next');
  });
});
