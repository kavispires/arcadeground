import { describe, expect, it } from 'vitest';
import { FLOOR_Y, WALL_RIGHT } from './constants';
import { EMPTY_INPUT, matchesMotion, newDirPresses, recordDirections } from './inputBuffer';
import { cheatWin, createMatch, stepMatch } from './simulation';
import { eventsOf, fightingMatch, p2Of, press, run, script } from './testUtils';
import type { DirPress } from './types';

const idle = EMPTY_INPUT;

describe('movement', () => {
  it('walks, jumps and lands back on the floor', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 200, x2: 600 });
    run(state, 20, press('right'));
    expect(state.p1.x).toBeGreaterThan(220);
    expect(state.p1.action).toBe('walk_f');
    run(state, 1, press('up'));
    expect(state.p1.action).toBe('jump');
    run(state, 8, idle);
    expect(state.p1.y).toBeLessThan(FLOOR_Y - 30);
    run(state, 60, idle);
    expect(state.p1.y).toBe(FLOOR_Y);
    expect(state.p1.action).toBe('idle');
  });

  it('keeps fighters apart with pushboxes and within the max distance', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 380, x2: 420 });
    run(state, 60, press('right'), press('left'));
    expect(p2Of(state).x - state.p1.x).toBeGreaterThanOrEqual(35.9);
    const far = fightingMatch('kavis', 'mariana', { x1: 300, x2: 500 });
    run(far, 200, press('left'), press('right'));
    expect(Math.abs(p2Of(far).x - far.p1.x)).toBeLessThanOrEqual(400.01);
  });

  it('drains the run meter while running and refills afterwards', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 100, x2: 700 });
    run(state, 30, press('right', 'run'));
    expect(state.p1.action).toBe('run');
    expect(state.p1.runMeter).toBeLessThan(70);
    const drained = state.p1.runMeter;
    run(state, 30, idle);
    expect(state.p1.runMeter).toBeGreaterThan(drained);
  });

  it('only flips facing on the ground', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 380, x2: 430 });
    run(state, 1, press('up', 'right'));
    for (let i = 0; i < 40 && state.p1.y < FLOOR_Y; i++) {
      run(state, 1, idle);
      if (state.p1.y < FLOOR_Y) expect(state.p1.facing).toBe(1);
    }
  });
});

describe('blocking', () => {
  it('standing block stops highs and mids but not lows', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 380, x2: 420 });
    const events = eventsOf(state, 20, press('lk'), press('block'));
    expect(events.some((e) => e.type === 'hit')).toBe(true);

    const blocked = fightingMatch('kavis', 'mariana', { x1: 380, x2: 420 });
    const blockEvents = eventsOf(blocked, 20, press('lp'), press('block'));
    expect(blockEvents.some((e) => e.type === 'block')).toBe(true);
    expect(p2Of(blocked).hp).toBe(p2Of(blocked).maxHp);
  });

  it('crouching block stops lows; high kicks whiff over crouchers', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 380, x2: 420 });
    run(state, 2, idle, press('down', 'block'));
    const events = eventsOf(state, 20, press('lk'), press('down', 'block'));
    expect(events.some((e) => e.type === 'block')).toBe(true);
    expect(p2Of(state).hp).toBe(p2Of(state).maxHp);

    const whiff = fightingMatch('kavis', 'mariana', { x1: 380, x2: 430 });
    run(whiff, 2, idle, press('down'));
    const whiffEvents = eventsOf(whiff, 30, press('hk'), press('down'));
    expect(whiffEvents.some((e) => e.type === 'hit' || e.type === 'block')).toBe(false);
  });

  it('blocked specials deal 15% chip damage, normals none', () => {
    const state = fightingMatch('mariana', 'kavis', { x1: 300, x2: 420 });
    script(
      state,
      [
        [press('left'), 1],
        [idle, 1],
        [press('down'), 1],
        [press('left'), 1],
        [press('left', 'lp'), 1],
      ],
      press('block'),
    );
    run(state, 60, idle, press('block'));
    expect(p2Of(state).maxHp - p2Of(state).hp).toBe(2);
  });
});

describe('hits', () => {
  it('each move hits at most once', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 380, x2: 420 });
    const events = eventsOf(state, 20, press('lp'));
    expect(events.filter((e) => e.type === 'hit')).toHaveLength(1);
    expect(p2Of(state).hp).toBe(p2Of(state).maxHp - 5);
  });

  it('uppercut launches and knocks down', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 380, x2: 415 });
    run(state, 1, press('down'));
    run(state, 12, press('down', 'hp'));
    expect(p2Of(state).action).toBe('knockdown');
    expect(p2Of(state).y).toBeLessThan(FLOOR_Y);
    expect(p2Of(state).hp).toBe(100 - 16);
    run(state, 120, idle);
    expect(p2Of(state).action).toBe('idle');
  });

  it('throws are unblockable and toss the opponent behind', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 380, x2: 418 });
    run(state, 2, idle, press('block'));
    run(state, 12, press('right', 'lp'), press('block'));
    expect(p2Of(state).hp).toBe(100 - 14);
    expect(p2Of(state).x).toBeLessThan(state.p1.x);
  });

  it('transfers corner pushback to the attacker', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: WALL_RIGHT - 40, x2: WALL_RIGHT });
    const before = state.p1.x;
    run(state, 30, press('hp'));
    expect(p2Of(state).x).toBe(WALL_RIGHT);
    expect(state.p1.x).toBeLessThan(before - 2);
  });

  it('chains the universal dial-a-combo for its listed 22 damage', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 380, x2: 418 });
    const seq: [ReturnType<typeof press>, number][] = [];
    // Tap HP, HP, HK roughly on contact.
    for (const [key, wait] of [
      ['hp', 9],
      ['hp', 9],
      ['hk', 40],
    ] as const) {
      seq.push([press(key), 1], [idle, wait]);
    }
    script(state, seq);
    expect(p2Of(state).maxHp - p2Of(state).hp).toBe(22);
  });
});

describe('input buffer', () => {
  it('detects tap-tap motions within 18 frames', () => {
    let buffer: DirPress[] = [];
    buffer = recordDirections(buffer, ['B'], 10);
    buffer = recordDirections(buffer, ['F'], 20);
    expect(matchesMotion(buffer, ['B', 'F'], 22)).toBe(true);
    expect(matchesMotion(buffer, ['B', 'F'], 40)).toBe(false);
    expect(matchesMotion(buffer, ['D', 'F'], 22)).toBe(false);
  });

  it('allows more time for three separate taps without accepting an incomplete or out-of-order motion', () => {
    let buffer = recordDirections([], ['B'], 10);
    buffer = recordDirections(buffer, ['F'], 22);
    expect(matchesMotion(buffer, ['B', 'F', 'F'], 23)).toBe(false);
    buffer = recordDirections(buffer, ['F'], 35);
    expect(matchesMotion(buffer, ['B', 'F', 'F'], 39)).toBe(true);
    expect(matchesMotion(buffer, ['F', 'B', 'F'], 39)).toBe(false);
    expect(matchesMotion(buffer, ['B', 'F', 'F'], 41)).toBe(false);
  });

  it('accepts a diagonal as one tap, but not as two directions in sequence', () => {
    let buffer = recordDirections([], ['F', 'D'], 10);
    expect(matchesMotion(buffer, ['F', 'D'], 10)).toBe(false);
    buffer = recordDirections(buffer, ['B'], 14);
    expect(matchesMotion(buffer, ['D', 'B'], 14)).toBe(true);
    expect(matchesMotion(buffer, ['F', 'D', 'B'], 14)).toBe(false);
  });

  it('records edges only, so holding forward never spells F,F', () => {
    const held = press('right');
    expect(newDirPresses(held, held, 1)).toEqual([]);
    expect(newDirPresses(held, EMPTY_INPUT, 1)).toEqual(['F']);
    expect(newDirPresses(held, EMPTY_INPUT, -1)).toEqual(['B']);
  });
});

describe('rounds', () => {
  it('awards both a round on a double KO and goes to sudden death at 1-1', () => {
    const state = fightingMatch('kavis', 'mariana');
    state.p1.hp = 0;
    p2Of(state).hp = 0;
    stepMatch(state, [idle, idle]);
    expect(state.p1.roundsWon).toBe(1);
    expect(p2Of(state).roundsWon).toBe(1);
    run(state, 200);
    state.phase = 'fighting';
    state.p1.hp = 0;
    p2Of(state).hp = 0;
    stepMatch(state, [idle, idle]);
    expect(state.suddenDeath).toBe(true);
    expect(state.p1.roundsWon).toBe(1);
  });

  it('time over goes to the higher HP percentage', () => {
    const state = fightingMatch('kavis', 'marcelo');
    state.p1.hp = 60;
    p2Of(state).hp = 65;
    state.timerFrames = 1;
    run(state, 2);
    expect(state.roundWinner).toBe(0);
  });

  it('practice never KOs and regenerates', () => {
    const state = fightingMatch('kavis', 'mariana', { mode: 'practice' });
    p2Of(state).hp = 3;
    p2Of(state).lastHitFrame = state.frame;
    state.p1.x = 380;
    p2Of(state).x = 418;
    let lowest = p2Of(state).hp;
    for (let i = 0; i < 20; i++) {
      run(state, 1, press('hk'));
      lowest = Math.min(lowest, p2Of(state).hp);
    }
    expect(lowest).toBe(1);
    run(state, 200);
    expect(p2Of(state).hp).toBeGreaterThan(50);
    expect(state.phase).toBe('fighting');
  });

  it('plays a full intro and announces FIGHT', () => {
    const state = createMatch({ mode: 'versus_ai', p1: 'kavis', p2: 'drica', stageId: 'rooftop', seed: 1 });
    const events = eventsOf(state, 120);
    expect(events.some((e) => e.type === 'fight')).toBe(true);
    expect(state.phase).toBe('fighting');
  });
});

describe('debug auto-win', () => {
  it('wins the match by K.O., against a friend or the boss', () => {
    for (const opponent of ['mariana', 'boss'] as const) {
      const state = fightingMatch('kavis', opponent, { mode: 'arcade' });
      expect(cheatWin(state)).toBe(true);
      run(state, 900);
      expect(state.phase).toBe('match_end');
      expect(state.matchWinner).toBe(0);
    }
  });

  it('does nothing in practice', () => {
    expect(cheatWin(fightingMatch('kavis', 'mariana', { mode: 'practice' }))).toBe(false);
  });
});
