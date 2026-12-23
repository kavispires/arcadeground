import { describe, expect, it } from 'vitest';
import { clampBoss, hitBoss, phaseForHp } from './boss';
import { BOSS_HEART_TTL, BOSS_MAX_X, BOSS_MAX_Y, BOSS_MIN_X, BOSS_MIN_Y, FLOOR_Y } from './constants';
import { getMove } from './moves';
import { bossOf, eventsOf, fightingMatch, run } from './testUtils';

describe('Yvolanda', () => {
  it('takes full damage from kicks, 1.35x from jump kicks and none from punches', () => {
    const state = fightingMatch('kavis', 'boss');
    const boss = bossOf(state);
    expect(hitBoss(state, boss, state.p1, getMove('hk'), 10, false)).toBe(10);
    expect(hitBoss(state, boss, state.p1, getMove('jump_kick'), 10, false)).toBe(14);
    const hpBefore = boss.hp;
    expect(hitBoss(state, boss, state.p1, getMove('hp'), 8, false)).toBe(0);
    expect(boss.hp).toBe(hpBefore);
    expect(state.events.some((e) => e.type === 'clink')).toBe(true);
    expect(state.events.filter((e) => e.type === 'kick_hint')).toHaveLength(1);
  });

  it('only shows the KICK IT! hint three times', () => {
    const state = fightingMatch('kavis', 'boss');
    for (let i = 0; i < 6; i++) hitBoss(state, bossOf(state), state.p1, getMove('lp'), 5, false);
    expect(state.events.filter((e) => e.type === 'kick_hint')).toHaveLength(3);
  });

  it('drops a heart on a kick but not on a punch, one at a time', () => {
    const state = fightingMatch('kavis', 'boss');
    const boss = bossOf(state);
    hitBoss(state, boss, state.p1, getMove('hp'), 8, false);
    expect(boss.heart).toBeNull();
    hitBoss(state, boss, state.p1, getMove('hk'), 10, false);
    const first = boss.heart;
    expect(first).not.toBeNull();
    hitBoss(state, boss, state.p1, getMove('hk'), 10, false);
    expect(boss.heart).toBe(first);
  });

  it('heals the player who walks into the heart, never past max HP', () => {
    const state = fightingMatch('kavis', 'boss');
    const boss = bossOf(state);
    state.p1.x = 200;
    state.p1.hp = state.p1.maxHp - 5;
    boss.heart = { x: 500, y: FLOOR_Y, vy: 0, ttl: BOSS_HEART_TTL };
    run(state, 1);
    expect(boss.heart).not.toBeNull();
    expect(state.p1.hp).toBe(state.p1.maxHp - 5);
    boss.heart = { x: state.p1.x, y: FLOOR_Y, vy: 0, ttl: BOSS_HEART_TTL };
    run(state, 1);
    expect(boss.heart).toBeNull();
    expect(state.p1.hp).toBe(state.p1.maxHp);
  });

  it('lets an unclaimed heart vanish', () => {
    const state = fightingMatch('kavis', 'boss');
    const boss = bossOf(state);
    state.p1.x = 200;
    boss.heart = { x: 600, y: FLOOR_Y, vy: 0, ttl: 3 };
    run(state, 3);
    expect(boss.heart).toBeNull();
  });

  it('changes phase at 65% and 32%', () => {
    expect(phaseForHp(260, 260)).toBe(1);
    expect(phaseForHp(169, 260)).toBe(2);
    expect(phaseForHp(83, 260)).toBe(3);
    const state = fightingMatch('kavis', 'boss');
    bossOf(state).hp = 100;
    hitBoss(state, bossOf(state), state.p1, getMove('hk'), 20, false);
    expect(bossOf(state).phase).toBe(3);
  });

  it('stays within reach for a long fight', () => {
    const state = fightingMatch('kavis', 'boss');
    state.timerFrames = 99999;
    state.p1.hp = 99999;
    state.p1.maxHp = 99999;
    let lowSeen = false;
    for (let i = 0; i < 3600; i++) {
      run(state, 1);
      const b = bossOf(state);
      expect(b.x).toBeGreaterThanOrEqual(BOSS_MIN_X);
      expect(b.x).toBeLessThanOrEqual(BOSS_MAX_X);
      expect(b.y).toBeGreaterThanOrEqual(BOSS_MIN_Y);
      expect(b.y).toBeLessThanOrEqual(BOSS_MAX_Y);
      if (b.y > 175) lowSeen = true;
    }
    expect(lowSeen).toBe(true);
    const boss = bossOf(state);
    boss.x = 9999;
    boss.y = -50;
    clampBoss(boss);
    expect([boss.x, boss.y]).toEqual([BOSS_MAX_X, BOSS_MIN_Y]);
  });

  it('runs every phase attack without leaving the arena', () => {
    const state = fightingMatch('kavis', 'boss');
    bossOf(state).hp = 60;
    bossOf(state).phase = 3;
    state.p1.hp = 99999;
    state.p1.maxHp = 99999;
    state.timerFrames = 99999;
    const events = eventsOf(state, 4000);
    const attacks = new Set(events.flatMap((e) => (e.type === 'boss_telegraph' ? [e.attack] : [])));
    expect(attacks.has('slam')).toBe(true);
    expect(events.some((e) => e.type === 'boss_slam')).toBe(true);
    expect(state.p1.y).toBeLessThanOrEqual(FLOOR_Y);
  });

  it('a kicked-out boss ends the match in the player’s favor', () => {
    const state = fightingMatch('kavis', 'boss');
    bossOf(state).hp = 5;
    hitBoss(state, bossOf(state), state.p1, getMove('hk'), 10, false);
    run(state, 400);
    expect(state.phase).toBe('match_end');
    expect(state.matchWinner).toBe(0);
  });
});
