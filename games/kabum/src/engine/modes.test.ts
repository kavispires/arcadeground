import { describe, expect, it } from 'vitest';
import { spiralOrder } from './arenas';
import {
  FIXED_DT,
  PARACHUTE_INTERVAL,
  PARACHUTE_TELEGRAPH_SEC,
  RESPAWN_INVULN_SEC,
  ROUND_END_SEC,
  ROUND_INTRO_SEC,
  SUDDEN_DEATH_AT,
  SUDDEN_DEATH_INTERVAL,
  TIEBREAK_SECONDS,
} from './constants';
import { idx, idxX, idxY } from './grid';
import { stepMatch } from './runner';
import { createMatch, nextRound, placeBomb, setPaused, toHudSnapshot } from './simulation';
import { bomber, burn, eventsOf, playingMatch, press, run, testConfig } from './testkit';
import type { BomberId, GameState } from './types';

const ticks = (sec: number) => Math.ceil(sec / FIXED_DT) + 1;

function koAllBut(state: GameState, survivor: BomberId | null) {
  for (const b of state.bombers) {
    if (b.id !== survivor) burn(state, Math.floor(b.x), Math.floor(b.y), survivor ?? 'p1');
  }
}

describe('phase machine', () => {
  it('round_intro → playing → round_end → next round, keeping trophies', () => {
    const state = createMatch(testConfig({ trophiesToWin: 3 }));
    expect(state.phase).toBe('round_intro');
    run(state, ticks(ROUND_INTRO_SEC));
    expect(state.phase).toBe('playing');
    expect(eventsOf(state, 'round_start')).toHaveLength(1);

    koAllBut(state, 'p1');
    run(state, ticks(0.5));
    expect(state.phase).toBe('round_end');
    expect(eventsOf(state, 'round_end')).toEqual([
      { type: 'round_end', round: 1, winnerId: 'p1', draw: false },
    ]);
    expect(toHudSnapshot(state).lastRoundWinnerId).toBe('p1');

    run(state, ticks(ROUND_END_SEC));
    expect(state.phase).toBe('round_intro');
    expect(state.round).toBe(2);
    expect(bomber(state, 'p1').trophies).toBe(1);
    expect(state.bombers.every((b) => b.alive)).toBe(true);
  });

  it('nextRound skips the result screen; the match ends at the trophy target', () => {
    const state = playingMatch({ trophiesToWin: 1 });
    koAllBut(state, 'cpu2');
    run(state, ticks(0.5));
    nextRound(state);
    expect(state.phase).toBe('match_end');
    expect(eventsOf(state, 'match_end')).toEqual([{ type: 'match_end', winnerId: 'cpu2', draw: false }]);
    run(state, 100);
    expect(state.phase).toBe('match_end');
  });

  it('a double KO inside the settle window is a draw', () => {
    const state = playingMatch({ characters: ['kavis', 'kavis'] });
    koAllBut(state, null);
    run(state, ticks(0.5));
    expect(state.lastRound).toMatchObject({ winnerId: null, draw: true, guessed: false });
    expect(state.bombers.every((b) => b.trophies === 0)).toBe(true);
  });

  it('pausing freezes everything', () => {
    const state = playingMatch();
    placeBomb(state, bomber(state, 'p1'), 1, 1);
    setPaused(state, true);
    run(state, 600, { right: true });
    expect(state.bombs).toHaveLength(1);
    expect(bomber(state, 'p1').x).toBe(1.5);
    setPaused(state, false);
    expect(state.phase).toBe('playing');
  });

  it('the human going out with 2+ CPUs left ends the round at once with a seeded random order', () => {
    const results = ['a', 'b', 'c', 'd', 'e', 'f'].map((seed) => {
      const state = playingMatch({ seed });
      burn(state, 13, 1, 'cpu1');
      run(state, 1);
      expect(bomber(state, 'cpu2').alive).toBe(false);
      burn(state, 1, 1, 'cpu1');
      run(state, 1);
      expect(state.phase).toBe('round_end');
      expect(state.settleTimer).toBeNull();
      expect(state.lastRound?.guessed).toBe(true);
      const ranking = state.lastRound?.ranking ?? [];
      // Survivors in a random order above the human, then the real elimination order.
      expect(ranking.slice(2)).toEqual(['p1', 'cpu2']);
      expect([...ranking.slice(0, 2)].sort()).toEqual(['cpu1', 'cpu3']);
      expect(state.lastRound?.winnerId).toBe(ranking[0]);
      expect(bomber(state, ranking[0] as BomberId).trophies).toBe(1);
      expect(eventsOf(state, 'round_end')).toEqual([
        { type: 'round_end', round: 1, winnerId: ranking[0], draw: false },
      ]);
      const again = playingMatch({ seed });
      burn(again, 13, 1, 'cpu1');
      run(again, 1);
      burn(again, 1, 1, 'cpu1');
      run(again, 1);
      expect(again.lastRound?.ranking).toEqual(ranking);
      return ranking[0];
    });
    expect(new Set(results).size).toBe(2);
  });

  it('with one CPU left the round plays out as usual and that CPU wins', () => {
    const state = playingMatch({ characters: ['kavis', 'kavis', 'kavis'] });
    burn(state, 13, 1, 'cpu1');
    run(state, 1);
    burn(state, 1, 1, 'cpu1');
    run(state, 1);
    expect(state.phase).toBe('playing');
    run(state, ticks(0.5));
    expect(state.lastRound).toEqual({
      winnerId: 'cpu1',
      draw: false,
      ranking: ['cpu1', 'p1', 'cpu2'],
      guessed: false,
    });
  });

  it('Coin Rush keeps respawning the human instead of guessing', () => {
    const state = playingMatch({ mode: 'coin_rush' });
    burn(state, 1, 1);
    run(state, 2);
    expect(state.phase).toBe('playing');
  });
});

describe('Battle sudden death', () => {
  it('HURRY UP at 0:45, then pressure blocks spiral clockwise inward and crush', () => {
    const state = playingMatch({}, { p1: [3, 1] });
    state.timeRemaining = SUDDEN_DEATH_AT + FIXED_DT / 2;
    run(state, 1);
    expect(eventsOf(state, 'hurry_up')).toHaveLength(1);
    expect(toHudSnapshot(state).hurryUp).toBe(true);
    run(state, ticks(SUDDEN_DEATH_INTERVAL * 3));
    const drops = eventsOf(state, 'pressure_block').map((e) => [e.x, e.y]);
    expect(drops.slice(0, 3)).toEqual([
      [1, 1],
      [2, 1],
      [3, 1],
    ]);
    expect(eventsOf(state, 'bomber_ko')).toEqual([
      expect.objectContaining({ bomberId: 'p1', cause: 'crush', byId: null }),
    ]);
  });

  it('the spiral runs right, down, left, up, then the next ring, skipping pillars', () => {
    const order = spiralOrder().map((i) => [idxX(i), idxY(i)]);
    expect(order[12]).toEqual([13, 1]);
    expect(order[13]).toEqual([13, 2]);
    expect(order[22]).toEqual([13, 11]);
    expect(order[34]).toEqual([1, 11]);
    expect(order[43]).toEqual([1, 2]);
    expect(order[44]).toEqual([3, 2]);
    expect(order.every(([x, y]) => x % 2 === 1 || y % 2 === 1)).toBe(true);
    expect(new Set(order.map(([x, y]) => idx(x, y))).size).toBe(order.length);
  });

  it('the last bomber crushed wins; the spiral fills the whole board before time runs out', () => {
    const order = spiralOrder();
    const last = order[order.length - 1];
    const idle = playingMatch({ roundSeconds: 90 }, { p1: [idxX(last), idxY(last)] });
    for (let i = 0; i < ticks(90) && idle.phase === 'playing'; i++) run(idle, 1);
    expect(idle.lastRound).toMatchObject({ winnerId: 'p1', ranking: ['p1', 'cpu3', 'cpu1', 'cpu2'] });

    const state = playingMatch(
      { roundSeconds: 90, characters: ['kavis', 'kavis'] },
      { p1: [idxX(last), idxY(last)], cpu1: [idxX(last), idxY(last)] },
    );
    for (let i = 0; i < ticks(90) && state.phase === 'playing'; i++) run(state, 1);
    expect(state.phase).toBe('round_end');
    expect(state.suddenDeath.index).toBe(order.length);
    expect(state.timeRemaining).toBeGreaterThan(0);
    expect(state.lastRound).toMatchObject({ winnerId: null, draw: true, guessed: false });
  });
});

describe('Coin Rush', () => {
  const rush = (at: Partial<Record<BomberId, [number, number]>> = {}) =>
    playingMatch({ mode: 'coin_rush', roundSeconds: 120 }, at);

  it('parachutes are telegraphed for 1.5 s, then land as coins', () => {
    const state = rush();
    state.parachuteTimer = FIXED_DT / 2;
    run(state, 1);
    const [incoming] = eventsOf(state, 'parachute_incoming');
    expect(incoming).toBeDefined();
    expect(state.parachuteTimer).toBeCloseTo(PARACHUTE_INTERVAL, 1);
    run(state, ticks(PARACHUTE_TELEGRAPH_SEC) - 3);
    expect(eventsOf(state, 'parachute_landed')).toHaveLength(0);
    run(state, 3);
    const [landed] = eventsOf(state, 'parachute_landed');
    expect(landed).toMatchObject({ parachuteId: incoming.parachuteId, x: incoming.x, y: incoming.y });
    expect(state.coins.find((c) => c.id === landed.coinId)?.kind).toBe(incoming.kind);
  });

  it('Fever in the last 30 s doubles drops and adds 25-coin bags', () => {
    const state = rush();
    state.timeRemaining = 30 + FIXED_DT / 2;
    state.parachuteTimer = FIXED_DT;
    run(state, 1);
    expect(eventsOf(state, 'fever_start')).toHaveLength(1);
    expect(state.parachuteTimer).toBeCloseTo(PARACHUTE_INTERVAL / 2, 1);
    run(state, ticks(29));
    const kinds = eventsOf(state, 'parachute_incoming').map((e) => e.kind);
    expect(kinds.length).toBeGreaterThanOrEqual(11);
    expect(kinds).toContain('bag');
    expect(eventsOf(state, 'coin_spawned').find((e) => e.kind === 'bag')?.value).toBe(25);
  });

  it('a KO drops 40% of coins in 10/5/1 bundles, then respawns at the farthest safe corner', () => {
    const state = rush({ p1: [7, 5] });
    const p1 = bomber(state, 'p1');
    p1.coins = 37;
    p1.collected = ['bomb_up'];
    burn(state, 7, 5);
    run(state, 1);
    expect(p1.alive).toBe(false);
    expect(p1.coins).toBe(23);
    expect(eventsOf(state, 'coins_dropped')).toEqual([expect.objectContaining({ amount: 14 })]);
    expect(
      eventsOf(state, 'coin_spawned')
        .map((e) => e.value)
        .sort((a, b) => b - a),
    ).toEqual([10, 1, 1, 1, 1]);
    expect(p1.collected).toEqual([]);
    expect(eventsOf(state, 'powerup_spawned')).toEqual([expect.objectContaining({ powerUp: 'bomb_up' })]);
    expect(toHudSnapshot(state).bombers[0].respawnIn).toBe(2);

    run(state, ticks(2));
    expect(p1.alive).toBe(true);
    expect(eventsOf(state, 'respawn')).toEqual([expect.objectContaining({ bomberId: 'p1', x: 1, y: 1 })]);
    expect(p1.invulnTimer).toBeGreaterThan(RESPAWN_INVULN_SEC - 0.1);
    burn(state, 1, 1);
    run(state, 1);
    expect(p1.alive).toBe(true);
  });

  it('flames never destroy coins', () => {
    const state = rush({ p1: [1, 9] });
    state.coins.push({ id: 1, kind: 'gold', value: 10, tx: 6, ty: 1, x: 6.5, y: 1.5, grace: 0 });
    const bomb = placeBomb(state, bomber(state, 'p1'), 5, 1);
    if (!bomb) throw new Error('bomb not placed');
    bomb.fuse = 0.001;
    run(state, 2);
    expect(state.flames.some((f) => f.x === 6 && f.y === 1)).toBe(true);
    expect(state.coins).toHaveLength(1);
  });

  it('the coin leader wins; a tie goes to a 15 s tiebreaker, and a second tie is a draw', () => {
    const lead = rush();
    bomber(lead, 'cpu3').coins = 3;
    lead.timeRemaining = FIXED_DT / 2;
    run(lead, 1);
    expect(lead.lastRound?.winnerId).toBe('cpu3');
    nextRound(lead);
    expect(lead.phase).toBe('match_end');

    const tie = rush();
    tie.timeRemaining = FIXED_DT / 2;
    bomber(tie, 'p1').coins = 5;
    bomber(tie, 'cpu1').coins = 5;
    run(tie, 1);
    expect(eventsOf(tie, 'tiebreak_start')).toEqual([{ type: 'tiebreak_start', bomberIds: ['p1', 'cpu1'] }]);
    expect(tie.timeRemaining).toBeCloseTo(TIEBREAK_SECONDS);
    expect(tie.phase).toBe('playing');
    tie.parachuteTimer = 1000;
    run(tie, ticks(TIEBREAK_SECONDS));
    expect(tie.lastRound).toMatchObject({ winnerId: null, draw: true });
    expect(tie.matchDraw).toBe(true);
  });
});

describe('determinism', () => {
  it('the same seed and inputs replay identically, CPUs included', () => {
    const play = () => {
      const state = createMatch(testConfig({ seed: 'replay', arena: 'factory', cpuDifficulty: 'hard' }));
      for (let i = 0; i < 900; i++) {
        stepMatch(state, press({ down: i % 90 < 45, right: i % 90 >= 45, bombPressed: i % 120 === 0 }));
      }
      return JSON.stringify({ b: state.bombers, t: state.tiles, r: state.rngState });
    };
    expect(play()).toBe(play());
  });
});
