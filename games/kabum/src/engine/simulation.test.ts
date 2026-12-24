import { describe, expect, it } from 'vitest';
import { CHARACTER_IDS, CHARACTERS } from './characters';
import { CHAIN_DELAY, FIXED_DT, FLAME_SEC, SHORT_FUSE, SPEED_STEP, STUN_SEC, VEST_SEC } from './constants';
import { idx } from './grid';
import { applyCurse, POWERUP_TYPES } from './powerups';
import { createMatch, placeBomb, specOf, stepSimulation } from './simulation';
import { bomber, burn, eventsOf, place, playingMatch, run, setTile, testConfig } from './testkit';
import type { CharacterId, CurseType, PowerUpType } from './types';

describe('movement', () => {
  it('corner assist nudges a slightly misaligned bomber into the open lane', () => {
    const state = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(state, 'p1');
    p1.y = 1.85;
    run(state, 20, { right: true });
    expect(p1.y).toBeCloseTo(1.5);
    expect(p1.x).toBeGreaterThan(2);
  });

  it('a turn pressed just past a gap slides back into it', () => {
    // Walking right along row 1, the bomber overshoots column 3's gap; column 4 has a pillar below.
    const state = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(state, 'p1');
    p1.x = 4.05;
    run(state, 30, { down: true });
    expect(p1.x).toBeCloseTo(3.5);
    expect(p1.y).toBeGreaterThan(2);
  });

  it('a gap out of reach, or behind a wall, does not pull the bomber', () => {
    const far = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(far, 'p1');
    p1.x = 4.2;
    run(far, 30, { down: true });
    expect([p1.x, p1.y]).toEqual([4.2, 1.5]);

    const walled = playingMatch({}, { p1: [1, 1] });
    const p2 = bomber(walled, 'p1');
    p2.x = 4.05;
    setTile(walled, 3, 1, 'soft');
    run(walled, 30, { down: true });
    expect([p2.x, p2.y]).toEqual([4.05, 1.5]);
  });

  it('holding two directions in open space walks a diagonal staircase instead of jittering', () => {
    // Boxes Only has no pillars, so once cleared both directions stay open everywhere.
    const state = playingMatch({ layout: 'boxes' }, { p1: [3, 3] });
    const p1 = bomber(state, 'p1');
    run(state, 90, { right: true, down: true });
    expect(p1.x).toBeGreaterThan(5);
    expect(p1.y).toBeGreaterThan(5);
  });

  it('holding a diagonal along a pillar row turns into the next gap', () => {
    // Column 2 has a pillar below row 1; column 3 is the next opening.
    const state = playingMatch({}, { p1: [2, 1] });
    const p1 = bomber(state, 'p1');
    run(state, 40, { right: true, down: true });
    expect(p1.x).toBeCloseTo(3.5);
    expect(p1.y).toBeGreaterThan(2.5);
  });

  it('a bomber can walk off its fresh bomb but not back onto it', () => {
    const state = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(state, 'p1');
    run(state, 1, { bombPressed: true });
    expect(state.bombs).toHaveLength(1);
    run(state, 30, { right: true });
    expect(p1.x).toBeGreaterThan(2.5);
    expect(state.bombs[0].passingIds).toEqual([]);
    run(state, 40, { left: true });
    expect(p1.x).toBeCloseTo(2.5);
  });
});

describe('bombs and chains', () => {
  it('chains with a 60 ms delay and credits the first bomb owner', () => {
    const state = playingMatch({}, { p1: [1, 5], cpu2: [9, 1] });
    const a = placeBomb(state, bomber(state, 'p1'), 5, 1);
    const b = placeBomb(state, bomber(state, 'cpu1'), 7, 1);
    if (!a || !b) throw new Error('bombs not placed');
    a.fuse = 0.001;
    b.fuse = 10;
    const explodedAt: Record<number, number> = {};
    for (let i = 0; i < 20; i++) {
      stepSimulation(state);
      for (const e of eventsOf(state, 'bomb_exploded')) explodedAt[e.bombId] ??= state.tick;
    }
    const delay = (explodedAt[b.id] - explodedAt[a.id]) * FIXED_DT;
    expect(delay).toBeGreaterThanOrEqual(CHAIN_DELAY);
    expect(delay).toBeLessThan(CHAIN_DELAY + FIXED_DT + 1e-9);
    const chained = eventsOf(state, 'bomb_exploded').find((e) => e.bombId === b.id);
    expect(chained).toMatchObject({ chained: true, creditId: 'p1', ownerId: 'cpu1' });
    expect(eventsOf(state, 'bomber_ko')).toEqual([expect.objectContaining({ bomberId: 'cpu2', byId: 'p1' })]);
    expect(bomber(state, 'p1').kills).toBe(1);
  });

  it('flames stop at soft blocks unless the bomb pierces', () => {
    for (const pierce of [false, true]) {
      const state = playingMatch({}, { p1: [1, 9] });
      const p1 = bomber(state, 'p1');
      if (pierce) {
        p1.collected.push('pierce_bomb');
        p1.bombKind = 'pierce';
        p1.powers.pierce_bomb = true;
      }
      setTile(state, 6, 1, 'soft');
      setTile(state, 7, 1, 'soft');
      const bomb = placeBomb(state, p1, 5, 1);
      if (!bomb) throw new Error('bomb not placed');
      bomb.fuse = 0.001;
      run(state, 1);
      expect(eventsOf(state, 'block_destroyed')).toHaveLength(pierce ? 2 : 1);
    }
  });
});

describe('power-ups', () => {
  const collect = (type: PowerUpType, character: CharacterId = 'kavis') => {
    const state = playingMatch({ characters: [character, 'kavis'] }, { p1: [3, 1] });
    state.pickups.push({ id: 999, type, x: 3, y: 1, age: 0 });
    const before = { ...bomber(state, 'p1'), powers: { ...bomber(state, 'p1').powers } };
    run(state, 1);
    expect(eventsOf(state, 'powerup_collected')).toHaveLength(1);
    return { state, before, p1: bomber(state, 'p1') };
  };

  it('every power-up has its effect', () => {
    const abilities: PowerUpType[] = [
      'bomb_kick',
      'power_glove',
      'boxing_glove',
      'line_bomb',
      'bomb_pass',
      'wall_pass',
      'heart_armor',
    ];
    for (const type of POWERUP_TYPES) {
      const { state, before, p1 } = collect(type);
      switch (type) {
        case 'bomb_up':
          expect(p1.maxBombs).toBe(before.maxBombs + 1);
          break;
        case 'fire_up':
          expect(p1.range).toBe(before.range + 1);
          break;
        case 'full_fire':
          expect(p1.range).toBe(p1.capRange);
          break;
        case 'speed_up':
          expect(p1.speed).toBeCloseTo(before.speed + SPEED_STEP);
          break;
        case 'slow_down':
          expect(p1.speed).toBeCloseTo(before.speed - SPEED_STEP);
          break;
        case 'remote_control':
          expect(p1.bombKind).toBe('remote');
          break;
        case 'pierce_bomb':
          expect(p1.bombKind).toBe('pierce');
          break;
        case 'invincible_vest':
          expect(p1.vestTimer).toBeCloseTo(VEST_SEC);
          break;
        case 'skull_curse':
          expect(eventsOf(state, 'curse_applied')).toHaveLength(1);
          break;
        default:
          expect(abilities).toContain(type);
          expect(before.powers[type]).toBe(false);
          expect(p1.powers[type]).toBe(true);
      }
    }
  });

  it('Heart Armor absorbs one hit and grants brief invulnerability', () => {
    const { state, p1 } = collect('heart_armor');
    burn(state, 3, 1);
    run(state, 1);
    expect(eventsOf(state, 'heart_lost')).toHaveLength(1);
    expect(p1.alive).toBe(true);
    expect(p1.powers.heart_armor).toBe(false);
    run(state, 10);
    expect(p1.alive).toBe(true);
  });

  it('the Invincible Vest blocks flames and curses until it runs out', () => {
    const { state, p1 } = collect('invincible_vest');
    burn(state, 3, 1);
    state.pickups.push({ id: 998, type: 'skull_curse', x: 3, y: 1, age: 0 });
    run(state, 1);
    expect(p1.alive).toBe(true);
    expect(p1.curse).toBeNull();
    run(state, Math.ceil(VEST_SEC / FIXED_DT));
    expect(p1.vestTimer).toBe(0);
    expect(p1.powers.invincible_vest).toBe(false);
  });

  it('Remote Control and Pierce Bomb replace each other', () => {
    const { state, p1 } = collect('remote_control');
    state.pickups.push({ id: 997, type: 'pierce_bomb', x: 3, y: 1, age: 0 });
    run(state, 1);
    expect(p1.powers).toMatchObject({ pierce_bomb: true, remote_control: false });
    expect(p1.bombKind).toBe('pierce');
    state.pickups.push({ id: 996, type: 'remote_control', x: 3, y: 1, age: 0 });
    run(state, 1);
    expect(p1.powers).toMatchObject({ pierce_bomb: false, remote_control: true });
    expect(p1.bombKind).toBe('remote');
  });

  it('remote bombs wait for the detonator, oldest first', () => {
    const { state, p1 } = collect('remote_control');
    p1.maxBombs = 2;
    const first = placeBomb(state, p1, 7, 1);
    const second = placeBomb(state, p1, 7, 5);
    run(state, 300);
    expect(state.bombs).toHaveLength(2);
    run(state, 1, { detonatePressed: true });
    expect(eventsOf(state, 'remote_detonate')).toEqual([expect.objectContaining({ bombId: first?.id })]);
    expect(state.bombs.map((b) => b.id)).toEqual([second?.id]);
    run(state, 1, { specialPressed: true });
    expect(state.bombs).toHaveLength(0);
  });

  it('Line Bomb lays the remaining bombs ahead and wins Special over Remote', () => {
    const state = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(state, 'p1');
    p1.maxBombs = 4;
    p1.powers.line_bomb = true;
    p1.powers.remote_control = true;
    p1.bombKind = 'remote';
    run(state, 1, { bombPressed: true });
    p1.facing = 'right';
    run(state, 1, { specialPressed: true });
    expect(eventsOf(state, 'line_bomb')).toEqual([expect.objectContaining({ count: 3 })]);
    expect(state.bombs.map((b) => [b.tx, b.ty])).toEqual([
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
    ]);
  });

  it('Skulls bounce away from blasts; other pickups burn', () => {
    const state = playingMatch({}, { p1: [1, 9] });
    state.pickups.push({ id: 900, type: 'skull_curse', x: 7, y: 1, age: 0 });
    state.pickups.push({ id: 901, type: 'bomb_up', x: 5, y: 3, age: 0 });
    const bomb = placeBomb(state, bomber(state, 'p1'), 5, 1);
    if (!bomb) throw new Error('bomb not placed');
    bomb.fuse = 0.001;
    run(state, 1);
    expect(eventsOf(state, 'skull_bounced')).toHaveLength(1);
    expect(eventsOf(state, 'powerup_destroyed')).toEqual([expect.objectContaining({ powerUp: 'bomb_up' })]);
    const skull = state.pickups.find((p) => p.id === 900);
    expect(skull).toBeDefined();
    expect(state.flames.some((f) => f.x === skull?.x && f.y === skull?.y)).toBe(false);
  });

  it('a curse jumps to whoever the carrier bumps, curing the carrier', () => {
    const state = playingMatch({}, { p1: [5, 1], cpu1: [5, 1] });
    bomber(state, 'cpu1').x = 6;
    const p1 = bomber(state, 'p1');
    p1.curse = { type: 'snail', timer: 8, lockTimer: 0 };
    run(state, 1);
    expect(p1.curse).toBeNull();
    expect(bomber(state, 'cpu1').curse?.type).toBe('snail');
    expect(eventsOf(state, 'curse_transferred')).toEqual([
      expect.objectContaining({ fromId: 'p1', toId: 'cpu1', curse: 'snail' }),
    ]);
    // The fresh carrier can't pass it straight back.
    run(state, 1);
    expect(p1.curse).toBeNull();
  });

  describe('curses', () => {
    const cursed = (type: CurseType, characters: CharacterId[] = ['kavis', 'kavis', 'kavis', 'kavis']) => {
      const state = playingMatch({ characters }, { p1: [5, 1] });
      const p1 = bomber(state, 'p1');
      applyCurse(state, p1, type, specOf(state, p1));
      return { state, p1 };
    };

    it('No Bomb', () => {
      const { state } = cursed('no_bomb');
      run(state, 1, { bombPressed: true });
      expect(state.bombs).toHaveLength(0);
    });

    it('Auto Bomb drops bombs while walking', () => {
      const { state } = cursed('auto_bomb');
      run(state, 5, { right: true });
      expect(state.bombs.length).toBeGreaterThan(0);
    });

    it('Hyper Speed and Snail', () => {
      for (const [type, speed] of [
        ['hyper_speed', 6],
        ['snail', 1.8],
      ] as const) {
        const { state, p1 } = cursed(type);
        run(state, 10, { down: true });
        expect(p1.y - 1.5).toBeCloseTo(speed * 10 * FIXED_DT);
      }
    });

    it('Mini Blast', () => {
      const { state } = cursed('mini_blast');
      run(state, 1, { bombPressed: true });
      expect(state.bombs[0].range).toBe(1);
    });

    it('Reverse swaps the controls', () => {
      const { state, p1 } = cursed('reverse');
      run(state, 10, { right: true });
      expect(p1.x).toBeLessThan(5.5);
    });

    it('Short Fuse (remote bombs become standard)', () => {
      const { state, p1 } = cursed('short_fuse');
      p1.bombKind = 'remote';
      const bomb = placeBomb(state, p1, 5, 1);
      expect(bomb?.kind).toBe('standard');
      expect(bomb?.fuse).toBe(SHORT_FUSE);
    });

    it('Swap trades places instantly', () => {
      const state = playingMatch({ characters: ['kavis', 'kavis'] }, { p1: [5, 1] });
      const p1 = bomber(state, 'p1');
      applyCurse(state, p1, 'swap', specOf(state, p1));
      expect(p1.x).toBe(13.5);
      expect(p1.y).toBe(11.5);
      expect(bomber(state, 'cpu1').x).toBe(5.5);
      expect(p1.curse).toBeNull();
    });

    it('curses wear off, faster for Maris', () => {
      const { state, p1 } = cursed('snail', ['maris', 'kavis']);
      state.config.equalStats = false;
      applyCurse(state, p1, 'snail', specOf(state, p1));
      run(state, Math.ceil((8 * 0.65) / FIXED_DT) + 1);
      expect(p1.curse).toBeNull();
      expect(eventsOf(state, 'curse_ended')).toHaveLength(1);
    });
  });

  it('a KO scatters up to 3 of the victim’s pickups (Battle)', () => {
    const state = playingMatch({}, { p1: [5, 5] });
    const p1 = bomber(state, 'p1');
    p1.collected = ['bomb_up', 'fire_up', 'speed_up', 'bomb_kick', 'power_glove'];
    burn(state, 5, 5);
    run(state, 1);
    expect(p1.alive).toBe(false);
    const spawned = eventsOf(state, 'powerup_spawned');
    expect(spawned).toHaveLength(3);
    for (const e of spawned) expect(p1.collected).toContain(e.powerUp);
  });
});

describe('characters', () => {
  const start = (id: CharacterId, equalStats = false) =>
    bomber(createMatch(testConfig({ characters: [id, 'kavis'], equalStats })), 'p1');

  it('signature perks', () => {
    expect(start('marcelo').powers.bomb_kick).toBe(true);
    expect(start('astephanie').powers.bomb_pass).toBe(true);
    expect(start('didigo').maxBombs).toBe(2);
    expect(start('mariana').range).toBe(3);
    expect(start('flaviane').speed).toBe(4.2);
    expect(start('kavis').fuseSec).toBe(1.75);
  });

  it('caps differ per character', () => {
    const fill = (id: CharacterId, type: PowerUpType) => {
      const state = createMatch(testConfig({ characters: [id, 'kavis'], equalStats: false }));
      const p1 = bomber(state, 'p1');
      for (let i = 0; i < 12; i++) {
        state.pickups.push({ id: 500 + i, type, x: 1, y: 1, age: 0 });
        state.phase = 'playing';
        run(state, 1);
      }
      return p1;
    };
    expect(fill('flaviane', 'speed_up').speed).toBe(5.8);
    expect(fill('kavis', 'speed_up').speed).toBe(5.4);
    expect(fill('maris', 'bomb_up').maxBombs).toBe(6);
    expect(fill('astephanie', 'fire_up').range).toBe(6);
    expect(fill('bia', 'speed_up').speed).toBe(6);
    expect(fill('bia', 'bomb_up').maxBombs).toBe(5);
  });

  it('Bia is the fastest bomber, at the start and at the cap', () => {
    const others = CHARACTER_IDS.filter((id) => id !== 'bia');
    for (const id of others) {
      expect(start('bia').speed).toBeGreaterThan(start(id).speed);
      expect(CHARACTERS.bia.maxSpeed).toBeGreaterThan(CHARACTERS[id].maxSpeed);
    }
  });

  it("Maris's flames clear faster", () => {
    const state = playingMatch({ characters: ['maris', 'kavis'], equalStats: false }, { p1: [1, 9] });
    const bomb = placeBomb(state, bomber(state, 'p1'), 5, 1);
    if (!bomb) throw new Error('bomb not placed');
    bomb.fuse = 0.001;
    run(state, 1);
    expect(state.flames[0].duration).toBeCloseTo(FLAME_SEC * 0.7);
  });

  it("Drica's coin magnet pulls coins from a tile away", () => {
    for (const [id, expected] of [
      ['drica', 5],
      ['kavis', 0],
    ] as const) {
      const state = playingMatch(
        { mode: 'coin_rush', characters: [id, 'kavis'], equalStats: false },
        { p1: [5, 1] },
      );
      state.coins.push({ id: 1, kind: 'silver', value: 5, tx: 6, ty: 1, x: 6.5, y: 1.5, grace: 0 });
      run(state, 1);
      expect(bomber(state, 'p1').coins).toBe(expected);
    }
  });

  it('Equal Stats gives everyone the classic baseline and no perks', () => {
    const marcelo = start('marcelo', true);
    const mariana = start('mariana', true);
    expect(marcelo.powers.bomb_kick).toBe(false);
    expect([marcelo.speed, marcelo.fuseSec, marcelo.range]).toEqual([3.6, 2, 2]);
    expect([mariana.speed, mariana.fuseSec, mariana.range]).toEqual([3.6, 2, 2]);
  });
});

describe('throw, punch and kick', () => {
  const glove = () => {
    const state = playingMatch({}, { p1: [3, 1] });
    const p1 = bomber(state, 'p1');
    p1.powers.power_glove = true;
    p1.powers.boxing_glove = true;
    p1.powers.bomb_kick = true;
    return { state, p1 };
  };

  const throwFrom = (x: number) => {
    const { state, p1 } = glove();
    place(state, 'p1', x, 1);
    run(state, 1, { bombPressed: true });
    run(state, 1, { actionPressed: true });
    expect(eventsOf(state, 'bomb_lifted')).toHaveLength(1);
    const fuse = state.bombs[0].fuse;
    run(state, 30);
    expect(state.bombs[0].fuse).toBe(fuse);
    p1.facing = 'right';
    run(state, 1, { bombPressed: true });
    expect(eventsOf(state, 'bomb_thrown')).toHaveLength(1);
    return { state, p1 };
  };

  it('lifts (fuse paused) and throws 3 tiles', () => {
    const { state } = throwFrom(3);
    run(state, 30);
    expect(eventsOf(state, 'bomb_landed')).toEqual([expect.objectContaining({ x: 6, y: 1 })]);
  });

  it('bounces off blocks and wraps around the edge', () => {
    const { state } = throwFrom(11);
    setTile(state, 1, 1, 'soft');
    run(state, 50);
    expect(eventsOf(state, 'bomb_bounced')).toEqual([expect.objectContaining({ x: 1, y: 1 })]);
    expect(eventsOf(state, 'bomb_landed')).toEqual([expect.objectContaining({ x: 2, y: 1 })]);
  });

  it('stuns a bomber it lands on', () => {
    const { state } = throwFrom(3);
    place(state, 'cpu1', 6, 1);
    run(state, 40);
    expect(eventsOf(state, 'bomber_stunned')).toEqual([expect.objectContaining({ bomberId: 'cpu1' })]);
    expect(bomber(state, 'cpu1').stunTimer).toBeGreaterThan(STUN_SEC - 0.5);
    expect(eventsOf(state, 'bomb_landed')).toEqual([expect.objectContaining({ x: 7, y: 1 })]);
  });

  it('punches the bomb ahead', () => {
    const { state, p1 } = glove();
    placeBomb(state, bomber(state, 'cpu1'), 4, 1);
    p1.facing = 'right';
    run(state, 1, { actionPressed: true });
    expect(eventsOf(state, 'bomb_punched')).toHaveLength(1);
    run(state, 30);
    expect(eventsOf(state, 'bomb_landed')).toEqual([expect.objectContaining({ x: 7, y: 1 })]);
  });

  it('kicks a bomb until something stops it, or until Action stops it', () => {
    const { state } = glove();
    place(state, 'p1', 1, 1);
    placeBomb(state, bomber(state, 'cpu1'), 3, 1);
    run(state, 20, { right: true });
    expect(eventsOf(state, 'bomb_kicked')).toHaveLength(1);
    run(state, 1, { actionPressed: true });
    const stopped = eventsOf(state, 'bomb_stopped');
    expect(stopped).toHaveLength(1);
    expect(stopped[0].x).toBeGreaterThan(3);
    expect(stopped[0].x).toBeLessThan(12);
    expect(state.bombs[0].motion).toBeNull();

    const again = glove().state;
    place(again, 'p1', 1, 1);
    placeBomb(again, bomber(again, 'cpu1'), 3, 1);
    run(again, 20, { right: true });
    run(again, 90);
    expect(again.bombs[0]).toMatchObject({ tx: 12, ty: 1, motion: null });
  });
});

describe('arenas', () => {
  it('every corner keeps its safe L-shape clear and plain on every arena', () => {
    for (const arena of ['courtyard', 'factory', 'frost', 'temple'] as const) {
      for (let seed = 0; seed < 20; seed++) {
        const state = createMatch(testConfig({ arena, seed }));
        for (const [cx, cy, dx, dy] of [
          [1, 1, 1, 1],
          [13, 1, -1, 1],
          [13, 11, -1, -1],
          [1, 11, 1, -1],
        ]) {
          for (const [x, y] of [
            [cx, cy],
            [cx + dx, cy],
            [cx, cy + dy],
          ]) {
            expect(state.tiles[idx(x, y)]).toBe('floor');
            expect(state.floors[idx(x, y)]).toBe('plain');
          }
        }
        expect(state.tiles.filter((t) => t === 'soft').length).toBeGreaterThan(40);
      }
    }
  });

  it('conveyors carry bombers and bombs', () => {
    const state = playingMatch({ arena: 'factory' }, { p1: [5, 3] });
    const bomb = placeBomb(state, bomber(state, 'cpu1'), 5, 9);
    run(state, 30);
    expect(bomber(state, 'p1').x).toBeGreaterThan(6);
    expect(bomb?.tx).toBeLessThan(5);
  });

  it('ice keeps a bomber sliding after the stick is released', () => {
    const state = playingMatch({ arena: 'frost' }, { p1: [5, 5] });
    run(state, 8, { right: true });
    const released = bomber(state, 'p1').x;
    run(state, 8);
    expect(bomber(state, 'p1').x).toBeGreaterThan(released + 0.2);
  });

  it('warp pads teleport, then wait for the bomber to step off and the cooldown to pass', () => {
    const state = playingMatch({ arena: 'temple' }, { p1: [3, 5] });
    const p1 = bomber(state, 'p1');
    for (let i = 0; i < 60 && eventsOf(state, 'warp').length === 0; i++) run(state, 1, { down: true });
    expect(eventsOf(state, 'warp')).toHaveLength(1);
    expect([Math.floor(p1.x), Math.floor(p1.y)]).toEqual([11, 6]);
    p1.y = 6.5;
    run(state, 12, { up: true });
    run(state, 12, { down: true });
    run(state, 1);
    expect(eventsOf(state, 'warp')).toHaveLength(1);
    expect(p1.warpCooldown).toBeGreaterThan(0);
    run(state, 60);
    expect(eventsOf(state, 'warp')).toHaveLength(2);
    expect([Math.floor(p1.x), Math.floor(p1.y)]).toEqual([3, 6]);
  });

  it('kicked bombs warp too', () => {
    const state = playingMatch({ arena: 'temple' }, { p1: [3, 10] });
    bomber(state, 'p1').powers.bomb_kick = true;
    const bomb = placeBomb(state, bomber(state, 'cpu1'), 3, 8);
    run(state, 20, { up: true });
    run(state, 60);
    expect(eventsOf(state, 'warp')).toEqual([
      expect.objectContaining({ entity: 'bomb', id: bomb?.id, x: 11.5 }),
    ]);
    expect(bomb).toMatchObject({ tx: 11, ty: 1, motion: null });
  });
});
