import { describe, expect, it } from 'vitest';
import { BOSS_DOWN_STAGGER, BOSS_DOWN_TIME, bossExitPose } from './bossExit';
import { createBoss } from './bosses';
import { FINAL_BOSS_ID } from './characters';
import {
  COYOTE_TIME,
  FIXED_DT,
  FLOOR_Y,
  INVULN_TIME,
  JUMP_BUFFER,
  STAR_TIME,
  STOMP_BOUNCE_HIGH,
  STOMP_BOUNCE_MEDIUM,
  STOMP_LEAP_DISTANCE,
  STOMP_PROTECT_TIME,
} from './constants';
import { bossBox, cheatWin, damageBoss, drainEvents, hurtPlayer, stepBattle } from './simulation';
import { fighting, input, makeBattle, run, runUntil } from './testHelpers';
import type { BattleState } from './types';

/** Parks the boss far away and idle so movement tests are undisturbed. */
function quiet(s: BattleState): BattleState {
  fighting(s);
  s.boss.x = 440;
  s.boss.state = 'phase_shift';
  s.boss.stateTimer = 999;
  return s;
}

function apex(
  s: BattleState,
  held: { jumpHeld?: boolean; spinHeld?: boolean },
  press: 'jump' | 'spin',
): number {
  const start = s.player.y;
  let best = start;
  stepBattle(s, input({ ...held, jumpPressed: press === 'jump', spinPressed: press === 'spin' }));
  for (let i = 0; i < 120 && !s.player.grounded; i++) {
    stepBattle(s, input(held));
    best = Math.min(best, s.player.y);
  }
  return start - best;
}

describe('movement', () => {
  it('jumps higher while Jump is held (variable height)', () => {
    const full = apex(quiet(makeBattle()), { jumpHeld: true }, 'jump');
    const short = apex(quiet(makeBattle()), {}, 'jump');
    expect(full).toBeGreaterThan(70);
    expect(short).toBeLessThan(full * 0.6);
  });

  it('spin jumps reach about 85% of a full jump', () => {
    const full = apex(quiet(makeBattle()), { jumpHeld: true }, 'jump');
    const spin = apex(quiet(makeBattle()), { spinHeld: true }, 'spin');
    expect(spin / full).toBeGreaterThan(0.8);
    expect(spin / full).toBeLessThan(0.9);
  });

  it('runs faster than it walks', () => {
    const walk = quiet(makeBattle());
    run(walk, 1, { moveX: 1 });
    const sprint = quiet(makeBattle());
    run(sprint, 1, { moveX: 1, runHeld: true });
    expect(sprint.player.x).toBeGreaterThan(walk.player.x + 30);
  });

  it('ducking shrinks the Big hurtbox and stops', () => {
    const s = quiet(makeBattle());
    run(s, 0.1, { duck: true, moveX: 1 });
    expect(s.player.ducking).toBe(true);
    expect(Math.abs(s.player.vx)).toBeLessThan(5);
  });

  it('still jumps within coyote time after walking off a ledge, but not after', () => {
    for (const [delay, expected] of [
      [COYOTE_TIME * 0.6, true],
      [COYOTE_TIME + 0.05, false],
    ] as const) {
      const s = quiet(makeBattle());
      s.platforms = [{ id: 99, kind: 'test', x: 100, y: 200, w: 40, vx: 0, minX: 100, maxX: 100 }];
      Object.assign(s.player, { x: 119, y: 200, grounded: true, platformId: 99 });
      // Walk off the right edge.
      runUntil(s, (st) => !st.player.grounded, 1, { moveX: 1 });
      run(s, delay, { moveX: 0 });
      stepBattle(s, input({ jumpPressed: true, jumpHeld: true }));
      expect(s.player.vy < -200).toBe(expected);
    }
  });

  it('stands and lands on the raised Chaos Castle floor; other arenas keep FLOOR_Y', () => {
    const castle = quiet(makeBattle({ bossId: FINAL_BOSS_ID }));
    expect(castle.floorY).toBeLessThan(FLOOR_Y);
    expect(castle.player.y).toBe(castle.floorY);
    expect(castle.boss.y).toBe(castle.floorY);
    apex(castle, { jumpHeld: true }, 'jump');
    expect(castle.player.grounded).toBe(true);
    expect(castle.player.y).toBe(castle.floorY);
    expect(makeBattle().floorY).toBe(FLOOR_Y);
  });

  it('buffers a jump pressed just before landing', () => {
    const s = quiet(makeBattle());
    Object.assign(s.player, { y: FLOOR_Y - 12, grounded: false, vy: 200 });
    stepBattle(s, input({ jumpPressed: true, jumpHeld: true }));
    expect(s.player.grounded).toBe(false);
    runUntil(s, (st) => st.player.vy < -200, JUMP_BUFFER, { jumpHeld: true });
    expect(s.player.vy).toBeLessThan(-200);
  });
});

describe('stomps', () => {
  function overBoss(s: BattleState, vy: number): void {
    fighting(s);
    s.boss.state = 'opening';
    s.boss.stateTimer = 5;
    const top = bossBox(s.boss).top;
    Object.assign(s.player, { x: s.boss.x, y: top + 6, vy, grounded: false });
  }

  it('a falling player on the head deals 5 and bounces (high when Jump is held)', () => {
    const s = makeBattle();
    overBoss(s, 120);
    stepBattle(s, input({ jumpHeld: true }));
    expect(s.boss.hp).toBe(40);
    expect(s.player.vy).toBeLessThanOrEqual(-STOMP_BOUNCE_HIGH + 30);
    expect(s.player.stompProtectTimer).toBeGreaterThan(STOMP_PROTECT_TIME - 0.05);
    const t = makeBattle();
    overBoss(t, 120);
    stepBattle(t, input());
    expect(t.player.vy).toBeGreaterThan(-STOMP_BOUNCE_MEDIUM - 30);
  });

  it('counts near-apex contact (vy >= -20) as a stomp but not a rising hit', () => {
    const near = makeBattle();
    overBoss(near, -10);
    stepBattle(near, input());
    expect(near.boss.hp).toBe(40);
    const rising = makeBattle();
    overBoss(rising, -200);
    rising.player.y = bossBox(rising.boss).top + 30;
    stepBattle(rising, input());
    expect(rising.boss.hp).toBe(45);
    expect(rising.player.tier).toBe('small');
  });

  it('bounce protection stops contact damage right after a stomp', () => {
    const s = makeBattle();
    overBoss(s, 120);
    stepBattle(s, input());
    s.boss.state = 'idle';
    s.boss.invulnTimer = 0;
    s.player.y = s.boss.y - 5;
    stepBattle(s, input());
    expect(s.player.tier).toBe('big');
  });

  it('a stomp sends the boss leaping away, immune and harmless until it lands, then it resumes', () => {
    const s = makeBattle();
    overBoss(s, 120);
    s.player.x = s.boss.x + 4;
    const startX = s.boss.x;
    stepBattle(s, input());
    expect(s.boss.hp).toBe(40);
    expect(s.boss.state).toBe('recoil');
    runUntil(s, (st) => st.boss.y < FLOOR_Y - 30, 1);
    // Mid-leap: a touch neither hurts the hero nor the boss.
    Object.assign(s.player, { x: s.boss.x, y: s.boss.y - 4, vy: 0, grounded: false, stompProtectTimer: 0 });
    s.player.invulnTimer = 0;
    stepBattle(s, input());
    expect(s.player.tier).toBe('big');
    expect(damageBoss(s, 5, 'shot')).toBe(false);
    expect(s.boss.hp).toBe(40);
    Object.assign(s.player, { x: 40, y: FLOOR_Y, vy: 0, grounded: true });
    runUntil(s, (st) => st.boss.state !== 'recoil', 2);
    expect(s.boss.y).toBe(FLOOR_Y);
    expect(startX - s.boss.x).toBeGreaterThan(STOMP_LEAP_DISTANCE * 0.8);
    runUntil(s, (st) => st.boss.state === 'telegraph' || st.boss.state === 'move', 3);
    expect(['telegraph', 'move']).toContain(s.boss.state);
  });

  it('leaps over the hero when a wall is in the way; shots only get the short recoil hop', () => {
    const s = makeBattle();
    overBoss(s, 120);
    s.boss.x = 60;
    s.player.x = 64;
    stepBattle(s, input());
    expect(s.boss.hop?.toX).toBeGreaterThan(64 + STOMP_LEAP_DISTANCE / 2);
    const shot = fighting(makeBattle());
    shot.boss.state = 'opening';
    const x = shot.boss.x;
    for (let i = 0; i < 5; i++) damageBoss(shot, 1, 'shot');
    expect(shot.boss.state).toBe('recoil');
    expect(Math.abs((shot.boss.hop?.toX ?? x) - x)).toBeLessThanOrEqual(26);
  });
});

describe('power tiers', () => {
  it('downgrades Powered → Big → Small → KO with 1.8 s i-frames', () => {
    const s = fighting(makeBattle());
    s.player.tier = 'powered';
    expect(hurtPlayer(s)).toBe(true);
    expect(s.player.tier).toBe('big');
    expect(s.player.invulnTimer).toBe(INVULN_TIME);
    expect(hurtPlayer(s)).toBe(false);
    s.player.invulnTimer = 0;
    hurtPlayer(s);
    expect(s.player.tier).toBe('small');
    s.player.invulnTimer = 0;
    hurtPlayer(s);
    expect(s.player.ko).toBe(true);
    expect(s.phase).toBe('lost');
    expect(drainEvents(s).some((e) => e.type === 'defeat')).toBe(true);
  });

  it('the ? block gives Yakult when Small and Paçoquinha when Big', () => {
    for (const [tier, item] of [
      ['small', 'yakult'],
      ['big', 'pacoquinha'],
    ] as const) {
      const s = makeBattle();
      s.phase = 'fighting';
      s.player.tier = tier;
      s.boss.state = 'phase_shift';
      s.boss.stateTimer = 99;
      runUntil(s, (st) => st.block?.state === 'hover', 10);
      const block = s.block;
      expect(block).not.toBeNull();
      if (!block) return;
      Object.assign(s.player, { x: block.x, y: block.y + 20, vy: -100, grounded: false });
      stepBattle(s, input());
      expect(s.items[0]?.kind).toBe(item);
      const it = s.items[0];
      runUntil(s, (st) => st.items[0]?.grounded === true, 5);
      Object.assign(s.player, { x: it.x, y: FLOOR_Y, grounded: true, vy: 0 });
      stepBattle(s, input());
      expect(s.player.tier).toBe(tier === 'small' ? 'big' : 'powered');
    }
  });

  it('a Powered pop gives a Star, or +500 while a Star is already running', () => {
    const s = makeBattle();
    s.phase = 'fighting';
    s.player.tier = 'powered';
    s.block = { x: 240, y: 150, targetY: 150, dog: 0, state: 'hover', age: 0 };
    Object.assign(s.player, { x: 240, y: 170, vy: -100, grounded: false });
    stepBattle(s, input());
    expect(s.items[0]?.kind).toBe('brigadeiro');
    expect(s.score).toBe(0);

    s.items = [];
    s.player.starTimer = 5;
    s.block = { x: 240, y: 150, targetY: 150, dog: 0, state: 'hover', age: 0 };
    Object.assign(s.player, { x: 240, y: 170, vy: -100, grounded: false });
    stepBattle(s, input());
    expect(s.items).toHaveLength(0);
    expect(s.score).toBe(500);
  });
});

describe('Star', () => {
  /** A fighting battle with a still, vulnerable boss and a Star-powered hero touching its side. */
  function touching(): BattleState {
    const s = fighting(makeBattle());
    const b = s.boss;
    Object.assign(b, { state: 'idle', stateTimer: 99, invulnTimer: 0, x: 300 });
    b.y = FLOOR_Y;
    Object.assign(s.player, { x: b.x - b.width / 2 - 2, y: FLOOR_Y, grounded: true, starTimer: STAR_TIME });
    return s;
  }

  it('makes the hero untouchable for 10 seconds, then wears off', () => {
    const s = quiet(makeBattle());
    s.player.starTimer = STAR_TIME;
    expect(hurtPlayer(s)).toBe(false);
    expect(s.player.tookDamageThisFight).toBe(false);
    run(s, STAR_TIME - 0.1);
    expect(s.player.starTimer).toBeGreaterThan(0);
    drainEvents(s);
    run(s, 0.2);
    expect(s.player.starTimer).toBe(0);
    expect(drainEvents(s)).toContainEqual({ type: 'star_end', touched: false });
    expect(hurtPlayer(s)).toBe(true);
  });

  it('touching the boss counts as a head stomp and uses up the Star', () => {
    const s = touching();
    const hp = s.boss.hp;
    stepBattle(s, input({ moveX: 1 }));
    expect(s.boss.hp).toBe(hp - 5);
    expect(s.player.starTimer).toBe(0);
    expect(s.player.tookDamageThisFight).toBe(false);
    expect(drainEvents(s)).toContainEqual({ type: 'star_end', touched: true });
  });

  it('a shielded or recoiling boss still takes the hit, and the Star is used up', () => {
    for (const shield of [
      { invulnTimer: 5 },
      { state: 'recoil' as const, stateTimer: 0.5, invulnTimer: 0.5 },
    ]) {
      const s = touching();
      Object.assign(s.boss, shield);
      const hp = s.boss.hp;
      stepBattle(s, input({ moveX: 1 }));
      expect(s.boss.hp).toBe(hp - 5);
      expect(s.player.starTimer).toBe(0);
      expect(s.player.tookDamageThisFight).toBe(false);
      expect(drainEvents(s)).toContainEqual({ type: 'star_end', touched: true });
    }
  });
});

describe('fight flow', () => {
  it('starts with an intro and a dog ? block, then fights', () => {
    const s = makeBattle();
    expect(s.phase).toBe('intro');
    expect(s.block).not.toBeNull();
    run(s, 1.3);
    expect(s.phase).toBe('fighting');
  });

  it('is deterministic for a seed', () => {
    const a = makeBattle({ bossId: 'marcelo' });
    const b = makeBattle({ bossId: 'marcelo' });
    for (let i = 0; i < 900; i++) {
      const held = input({
        moveX: Math.sin(i / 30) > 0 ? 1 : -1,
        jumpPressed: i % 50 === 0,
        jumpHeld: i % 50 < 20,
      });
      stepBattle(a, held);
      stepBattle(b, held);
    }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('a beaten regular boss plays its knockout before the victory', () => {
    const s = fighting(makeBattle());
    expect(cheatWin(s)).toBe(true);
    expect(s.phase).toBe('boss_down');
    expect(cheatWin(s)).toBe(false);
    run(s, BOSS_DOWN_STAGGER + 0.05);
    const mid = drainEvents(s);
    expect(mid.some((e) => e.type === 'victory')).toBe(false);
    expect(mid.filter((e) => e.type === 'boss_exit')).toHaveLength(1);
    expect(hurtPlayer(s)).toBe(false);
    run(s, BOSS_DOWN_TIME - BOSS_DOWN_STAGGER);
    expect(s.phase).toBe('won');
    expect(drainEvents(s).some((e) => e.type === 'victory')).toBe(true);
    expect(cheatWin(s)).toBe(false);
  });

  it.each(['blast_off', 'poof', 'topple'] as const)(
    'the %s exit starts in place and ends out of sight',
    (style) => {
      const start = bossExitPose(style, BOSS_DOWN_STAGGER, 1);
      for (const [v, want] of [
        [start.dx, 0],
        [start.dy, 0],
        [start.scale, 1],
        [start.alpha, 1],
      ])
        expect(v).toBeCloseTo(want);
      expect(bossExitPose(style, BOSS_DOWN_TIME, 1).alpha).toBe(0);
    },
  );

  it('a phase clear freezes for a hitstop and drops a ? block', () => {
    const s = fighting(makeBattle());
    s.boss.hp = 31;
    damageBoss(s, 5, 'stomp');
    expect(s.phase).toBe('phase_shift');
    expect(s.hitstop).toBeGreaterThan(0);
    expect(s.block).not.toBeNull();
    const before = s.player.x;
    stepBattle(s, input({ moveX: 1 }));
    expect(s.player.x).toBe(before);
    run(s, 1.7);
    expect(s.phase).toBe('fighting');
    expect(s.boss.phase).toBe(2);
  });

  it('creates fresh bosses at full health', () => {
    expect(createBoss('bia', 1).hp).toBe(45);
    expect(createBoss('kafladidristemarmaris', 9).hp).toBe(75);
    expect(FIXED_DT).toBeCloseTo(1 / 60);
  });
});
