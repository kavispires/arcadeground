import { describe, expect, it } from 'vitest';
import { CHAIN_DAMAGE_SCALE } from './constants';
import { FIGHTER_IDS, FIGHTERS } from './fighters';
import { EMPTY_INPUT } from './inputBuffer';
import { getMove, UNIVERSAL_COMBO } from './moves';
import { eventsOf, fightingMatch, p2Of, press, run, script } from './testUtils';
import type { Button, InputFrame, Motion } from './types';

const idle = EMPTY_INPUT;

/** Tap-tap input for a fighter facing right. */
function motion(m: Motion, button: Button): [InputFrame, number][] {
  const [a, b] =
    m === 'BF'
      ? (['left', 'right'] as const)
      : m === 'DF'
        ? (['down', 'right'] as const)
        : (['down', 'down'] as const);
  return [
    [press(a), 2],
    [idle, 2],
    [press(b), 1],
    [press(b, button), 1],
  ];
}

describe('fighter roster', () => {
  it('has 8 fighters with two specials each and a reachable signature combo total', () => {
    expect(FIGHTER_IDS).toHaveLength(8);
    for (const id of FIGHTER_IDS) {
      const def = FIGHTERS[id];
      for (const special of def.specials) expect(() => getMove(special.moveId)).not.toThrow();
      const chained = def.signatureCombo.inputs.reduce(
        (sum, b, i) =>
          sum + (i === 0 ? getMove(b).damage : Math.round(getMove(b).damage * CHAIN_DAMAGE_SCALE)),
        0,
      );
      expect(chained).toBeLessThanOrEqual(def.signatureCombo.totalDamage);
    }
    expect(UNIVERSAL_COMBO.totalDamage).toBe(22);
  });
});

describe('specials', () => {
  it('fires one projectile at a time that damages on contact', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 250, x2: 450 });
    script(state, motion('BF', 'lp'));
    run(state, 12);
    expect(state.projectiles).toHaveLength(1);
    script(state, motion('BF', 'lp'));
    expect(state.projectiles).toHaveLength(1);
    run(state, 60);
    expect(p2Of(state).hp).toBe(100 - 11);
  });

  it('cancels opposing projectiles', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 250, x2: 550 });
    const flare: [InputFrame, number][] = [
      [press('right'), 2],
      [idle, 2],
      [press('left'), 1],
      [press('left', 'hp'), 1],
    ];
    for (let i = 0; i < flare.length; i++) {
      run(state, flare[i][1], motion('BF', 'lp')[i][0], flare[i][0]);
    }
    const events = eventsOf(state, 80);
    expect(events.some((e) => e.type === 'projectile_clash')).toBe(true);
    expect(state.p1.hp).toBe(100);
    expect(p2Of(state).hp).toBe(100);
  });

  it('Quake Stomp is low: beats standing block, stopped by crouch block', () => {
    const standing = fightingMatch('marcelo', 'kavis', { x1: 300, x2: 420 });
    script(standing, motion('DD', 'lk'), press('block'));
    run(standing, 60, idle, press('block'));
    expect(p2Of(standing).hp).toBe(100 - 13);

    const crouching = fightingMatch('marcelo', 'kavis', { x1: 300, x2: 420 });
    script(crouching, motion('DD', 'lk'), press('down', 'block'));
    run(crouching, 60, idle, press('down', 'block'));
    expect(p2Of(crouching).hp).toBe(100 - 2);
  });

  it('Flash Blink teleports behind and stuns', () => {
    const state = fightingMatch('didigo', 'kavis', { x1: 300, x2: 450 });
    script(state, motion('DD', 'lk'));
    run(state, 9);
    expect(state.p1.x).toBeGreaterThan(p2Of(state).x);
    expect(p2Of(state).action).toBe('hitstun');
  });

  it('Void Step reappears behind with a kick', () => {
    const state = fightingMatch('astephanie', 'kavis', { x1: 300, x2: 450 });
    script(state, motion('DF', 'hk'));
    run(state, 30);
    expect(state.p1.x).toBeGreaterThan(p2Of(state).x);
    expect(p2Of(state).hp).toBe(100 - 13);
  });

  it('Sunny Parry absorbs a hit and counters', () => {
    const state = fightingMatch('kavis', 'drica', { x1: 380, x2: 418 });
    const parry: [InputFrame, number][] = [
      [press('down'), 2],
      [idle, 2],
      [press('down'), 1],
      [press('down', 'lp'), 1],
    ];
    for (const [input, frames] of parry) run(state, frames, idle, input);
    run(state, 20, press('hp'));
    expect(p2Of(state).hp).toBe(100);
    expect(state.p1.hp).toBe(100 - 15);
  });

  it('Violet Whip pulls the opponent closer', () => {
    const state = fightingMatch('astephanie', 'kavis', { x1: 300, x2: 440 });
    script(state, motion('BF', 'lp'));
    run(state, 12);
    expect(p2Of(state).hp).toBe(100 - 10);
    expect(p2Of(state).x - state.p1.x).toBeLessThan(60);
  });

  it('Boulder Tackle armors through one hit', () => {
    const state = fightingMatch('marcelo', 'kavis', { x1: 300, x2: 360 });
    script(state, motion('BF', 'hp'));
    const events = eventsOf(state, 30, idle, press('lp'));
    expect(events.some((e) => e.type === 'armor')).toBe(true);
    expect(p2Of(state).hp).toBe(100 - 16);
  });

  it('Ice Shard chills the run meter', () => {
    const state = fightingMatch('maris', 'kavis', { x1: 300, x2: 450 });
    script(state, motion('BF', 'lp'));
    run(state, 40);
    expect(p2Of(state).hp).toBe(100 - 9);
    expect(p2Of(state).runMeter).toBeLessThan(80);
  });

  it('chains a signature combo for its listed total', () => {
    const state = fightingMatch('mariana', 'kavis', { x1: 380, x2: 418 });
    const steps: [InputFrame, number][] = [];
    for (const [key, wait] of [
      ['hp', 9],
      ['hp', 9],
      ['hp', 9],
      ['lk', 40],
    ] as const)
      steps.push([press(key), 1], [idle, wait]);
    const events: string[] = [];
    for (const [input, frames] of steps) {
      run(state, frames, input);
      events.push(...state.events.map((e) => e.type));
    }
    expect(p2Of(state).maxHp - p2Of(state).hp).toBe(30);
  });
});
