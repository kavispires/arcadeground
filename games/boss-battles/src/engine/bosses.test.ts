import { describe, expect, it } from 'vitest';
import { BOSS_DOWN_TIME } from './bossExit';
import { bossVulnerable, ctxOf } from './bosses';
import { AXE_X, BARRIER_X, setupFinalPhase } from './bosses/finalBoss';
import { moveIds } from './bosses/regularBosses';
import { FINAL_BOSS_ID, REGULAR_IDS } from './characters';
import { ARENA_LEFT, ARENA_RIGHT, FLOOR_Y } from './constants';
import { cheatWin, createBattle, damageBoss, drainEvents, stepBattle } from './simulation';
import { fighting, godMode, input, makeBattle, run, runUntil } from './testHelpers';
import type { BattleState, GameEvent } from './types';

/** Runs a fight with an untouchable, harmless (walking only) player, collecting events. */
function watch(s: BattleState, seconds: number): GameEvent[] {
  const events: GameEvent[] = [];
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    godMode(s);
    stepBattle(s, input({ moveX: Math.sin(i / 40) > 0 ? 1 : -1 }));
    events.push(...drainEvents(s));
    const b = s.boss;
    expect(Number.isFinite(b.x) && Number.isFinite(b.y)).toBe(true);
    expect(b.x).toBeGreaterThanOrEqual(ARENA_LEFT - 1);
    expect(b.x).toBeLessThanOrEqual(ARENA_RIGHT + 1);
    expect(b.y).toBeLessThanOrEqual(FLOOR_Y + 0.5);
    expect(s.projectiles.length).toBeLessThan(80);
  }
  return events;
}

/** Hits the boss for 5 whenever it can be hit until the phase clears. */
function clearPhase(s: BattleState): void {
  for (let i = 0; i < 6000 && s.phase === 'fighting'; i++) {
    godMode(s);
    if (s.phase === 'fighting' && bossVulnerable(s.boss)) damageBoss(s, 5, 'stomp');
    stepBattle(s, input());
    drainEvents(s);
  }
}

const attacks = (events: GameEvent[]) =>
  new Set(events.flatMap((e) => (e.type === 'attack' || e.type === 'telegraph' ? [e.move] : [])));

describe.each(REGULAR_IDS)('%s', (id) => {
  it('cycles through every move in all three phases, then is beaten', () => {
    const s = fighting(makeBattle({ bossId: id, heroId: id === 'kavis' ? 'bia' : 'kavis', slot: 8 }));
    for (const phase of [1, 2, 3]) {
      expect(s.boss.phase).toBe(phase);
      const used = attacks(watch(s, 45));
      for (const move of moveIds(id, phase)) expect(used, `${id} P${phase} ${move}`).toContain(move);
      clearPhase(s);
      run(s, 1.8);
    }
    expect(s.phase).toBe('boss_down');
    run(s, BOSS_DOWN_TIME);
    expect(s.phase).toBe('won');
    expect(s.boss.state).toBe('defeated');
  });

  it('lands hits on a hero who stands still', () => {
    const s = fighting(makeBattle({ bossId: id, heroId: 'kavis', slot: 4 }));
    const hurt = runUntil(s, (st) => st.player.tookDamageThisFight, 40);
    expect(hurt).toBeLessThan(40);
  });

  it('phase shifts are invincible and drop a ? block', () => {
    const s = fighting(makeBattle({ bossId: id, heroId: 'kavis' }));
    clearPhase(s);
    expect(s.boss.phase).toBe(1);
    expect(s.phase).toBe('phase_shift');
    expect(s.block).not.toBeNull();
    expect(damageBoss(s, 5, 'stomp')).toBe(false);
    run(s, 1.8);
    expect(s.phase).toBe('fighting');
    expect(s.boss.phase).toBe(2);
    expect(s.boss.hp).toBe(30);
  });
});

describe('Kafladidristemarmaris', () => {
  const final = () => fighting(createBattle({ heroId: 'kavis', bossId: FINAL_BOSS_ID, slot: 9, seed: 99 }));

  it('runs five phases, checkpointing at phase 4, then waits at the axe', () => {
    const s = final();
    const seen: GameEvent[] = [];
    for (const phase of [1, 2, 3, 4, 5]) {
      expect(s.boss.phase).toBe(phase);
      seen.push(...watch(s, phase === 5 ? 30 : 20));
      if (phase === 4) expect(s.boss.inClownCar).toBe(true);
      if (phase === 5) {
        expect(s.boss.inClownCar).toBe(false);
        expect(s.barrierX).toBe(BARRIER_X);
        expect(s.axe?.x).toBe(AXE_X);
        expect(s.zones.some((z) => z.kind === 'lava')).toBe(true);
      }
      clearPhase(s);
      run(s, 1.8);
      seen.push(...drainEvents(s));
    }
    expect(s.phase).toBe('axe');
    expect(s.barrierX).toBeNull();
    expect(seen.filter((e) => e.type === 'checkpoint')).toHaveLength(1);
  });

  it.each([1, 2, 3, 4, 5])('phase %i lands hits on a hero who stands still', (phase) => {
    const s = final();
    for (let p = 1; p < phase; p++) {
      clearPhase(s);
      run(s, 1.8);
    }
    s.player.invulnTimer = 0;
    s.player.tookDamageThisFight = false;
    expect(s.boss.phase).toBe(phase);
    expect(runUntil(s, (st) => st.player.tookDamageThisFight, 40)).toBeLessThan(40);
  });

  it('touching the axe collapses the bridge and wins', () => {
    const s = final();
    s.boss.phase = 5;
    s.boss.hp = 5;
    setupFinalPhase(ctxOf(s), 5);
    damageBoss(s, 5, 'stomp');
    expect(s.phase).toBe('axe');
    run(s, 0.2);
    Object.assign(s.player, { x: AXE_X, y: FLOOR_Y, grounded: true });
    stepBattle(s, input());
    expect(s.phase).toBe('axe_collapse');
    runUntil(s, (st) => st.phase === 'won', 5);
    expect(s.phase).toBe('won');
  });

  it('the barrier keeps the hero away from the axe until the boss is down', () => {
    const s = final();
    s.boss.phase = 4;
    s.boss.hp = 15;
    damageBoss(s, 5, 'stomp');
    run(s, 1.8);
    expect(s.boss.phase).toBe(5);
    godMode(s);
    run(s, 4, { moveX: 1, runHeld: true });
    expect(s.player.x).toBeLessThan(BARRIER_X);
    expect(s.phase).toBe('fighting');
  });

  it('Retry Phase 4 starts in the clown car with 30 HP and no No-Hit star', () => {
    const s = createBattle({ heroId: 'kavis', bossId: FINAL_BOSS_ID, slot: 9, seed: 5, startPhase: 4 });
    expect(s.boss.phase).toBe(4);
    expect(s.boss.hp).toBe(30);
    expect(s.boss.inClownCar).toBe(true);
    expect(s.player.tookDamageThisFight).toBe(true);
  });

  it('SKIP goes straight to the collapse', () => {
    const s = final();
    expect(cheatWin(s)).toBe(true);
    expect(s.phase).toBe('axe_collapse');
    run(s, 3);
    expect(s.phase).toBe('won');
  });
});

describe('Marcelo the DM', () => {
  it('announces a d20 roll that picks the move in phase 2', () => {
    const s = fighting(makeBattle({ bossId: 'marcelo' }));
    clearPhase(s);
    run(s, 1.8);
    const rolls = watch(s, 30).filter((e) => e.type === 'dm_roll');
    expect(rolls.length).toBeGreaterThan(2);
    for (const r of rolls) {
      if (r.type !== 'dm_roll') continue;
      expect(r.roll).toBeGreaterThanOrEqual(1);
      expect(r.roll).toBeLessThanOrEqual(20);
      const dm = moveIds('marcelo', 2).slice(-3);
      expect(r.move).toBe(dm[r.roll <= 7 ? 0 : r.roll <= 14 ? 1 : 2]);
    }
  });
});
