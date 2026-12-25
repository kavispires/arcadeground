import { describe, expect, it } from 'vitest';
import { applyBossDamage, createBoss, phaseFloor } from './bosses';
import { CHARACTERS, type ProjectileKind, REGULAR_IDS } from './characters';
import { FIRE_COOLDOWN, MAX_PLAYER_SHOTS } from './constants';
import {
  activePlayerShots,
  CHAOS_POOL,
  canHitBoss,
  makeProjectile,
  markBossHit,
  spawnPlayerShot,
} from './projectiles';
import { extraBurst, rankScaling } from './scaling';
import { stepBattle } from './simulation';
import { fighting, input, makeBattle, run, runUntil } from './testHelpers';
import type { BattleState, CharacterId } from './types';

describe('boss HP maths', () => {
  it('regular bosses have 45 sub-HP in 3 phases of 3 squares', () => {
    const b = createBoss('bia', 1);
    expect(b.hp).toBe(45);
    expect(phaseFloor(b)).toBe(30);
  });

  it('a stomp (5) empties a square and recoils; a shot (1) chips', () => {
    const b = createBoss('bia', 1);
    expect(applyBossDamage(b, 1)).toBe('chip');
    expect(b.hp).toBe(44);
    expect(applyBossDamage(b, 4)).toBe('recoil');
    expect(b.hp).toBe(40);
    expect(applyBossDamage(b, 5)).toBe('recoil');
    expect(applyBossDamage(b, 5)).toBe('phase');
    expect(b.hp).toBe(30);
  });

  it('clamps overflow at the phase boundary so no phase is skipped', () => {
    const b = createBoss('bia', 1);
    b.hp = 32;
    expect(applyBossDamage(b, 5)).toBe('phase');
    expect(b.hp).toBe(30);
    b.phase = 3;
    b.hp = 3;
    expect(applyBossDamage(b, 5)).toBe('defeated');
    expect(b.hp).toBe(0);
  });

  it('ignores damage while recoiling, phase shifting or invulnerable', () => {
    const b = createBoss('bia', 1);
    for (const state of ['recoil', 'phase_shift', 'defeated'] as const) {
      b.state = state;
      expect(applyBossDamage(b, 5)).toBe('immune');
    }
    b.state = 'idle';
    b.invulnTimer = 0.5;
    expect(applyBossDamage(b, 5)).toBe('immune');
    expect(b.hp).toBe(45);
  });

  it('the final boss has 75 sub-HP across 5 phases', () => {
    const b = createBoss('kafladidristemarmaris', 9);
    expect(b.maxPhases).toBe(5);
    expect(phaseFloor(b)).toBe(60);
    b.phase = 4;
    expect(phaseFloor(b)).toBe(15);
  });
});

describe('rank curve', () => {
  it('ramps tempo from slot 1 to slot 8', () => {
    expect(rankScaling(1)).toMatchObject({
      speedMult: 0.84,
      cooldownMult: 1.25,
      openingMult: 1.25,
      telegraphMult: 1.15,
    });
    expect(rankScaling(5)).toMatchObject({ speedMult: 1, telegraphMult: 1 });
    expect(rankScaling(8)).toMatchObject({
      speedMult: 1.12,
      cooldownMult: 0.8,
      openingMult: 0.85,
      telegraphMult: 0.9,
    });
    for (let slot = 2; slot <= 8; slot++) {
      expect(rankScaling(slot).speedMult).toBeGreaterThan(rankScaling(slot - 1).speedMult);
      expect(rankScaling(slot).openingMult).toBeLessThan(rankScaling(slot - 1).openingMult);
    }
  });

  it('adds extra projectiles late in the run', () => {
    expect(extraBurst(rankScaling(5), 3)).toBe(0);
    expect(extraBurst(rankScaling(6), 2)).toBe(0);
    expect(extraBurst(rankScaling(6), 3)).toBe(1);
    expect(extraBurst(rankScaling(7), 2)).toBe(1);
    expect(extraBurst(rankScaling(8), 1)).toBe(0);
  });

  it('the final boss (slot 9) and odd slots use the baseline', () => {
    expect(rankScaling(9)).toMatchObject({ speedMult: 1, cooldownMult: 1, extraBurstP3: 0 });
    expect(rankScaling(0).speedMult).toBe(1);
  });
});

function powered(heroId: CharacterId): BattleState {
  const s = fighting(makeBattle({ heroId }));
  s.player.tier = 'powered';
  s.boss.x = 440;
  s.boss.state = 'phase_shift';
  s.boss.stateTimer = 999;
  return s;
}

function heroFor(kind: ProjectileKind): CharacterId {
  const id = Object.values(CHARACTERS).find((c) => c.projectile === kind)?.id;
  if (!id) throw new Error(kind);
  return id;
}

describe('hero projectiles', () => {
  it('every regular hero has a distinct projectile and the final boss throws Chaos Shots', () => {
    const kinds = REGULAR_IDS.map((id) => CHARACTERS[id].projectile);
    expect(new Set(kinds).size).toBe(9);
    expect(CHARACTERS.kafladidristemarmaris.projectile).toBe('chaos');
    expect(CHAOS_POOL).toHaveLength(9);
  });

  it('only Powered heroes fire, at most 2 on screen with a cooldown', () => {
    const big = fighting(makeBattle());
    stepBattle(big, input({ firePressed: true }));
    expect(big.projectiles).toHaveLength(0);

    const s = powered(heroFor('note'));
    stepBattle(s, input({ firePressed: true }));
    expect(activePlayerShots(s)).toBe(1);
    stepBattle(s, input({ firePressed: true }));
    expect(activePlayerShots(s)).toBe(1);
    run(s, FIRE_COOLDOWN + 0.02);
    stepBattle(s, input({ firePressed: true }));
    run(s, FIRE_COOLDOWN + 0.02);
    stepBattle(s, input({ firePressed: true }));
    expect(activePlayerShots(s)).toBe(MAX_PLAYER_SHOTS);
  });

  it('every kind leaves the hand and expires on its own', () => {
    for (const id of [...REGULAR_IDS, 'kafladidristemarmaris'] as const) {
      const s = powered(id);
      stepBattle(s, input({ firePressed: true }));
      expect(s.projectiles.length).toBeGreaterThan(0);
      run(s, 6);
      expect(activePlayerShots(s)).toBe(0);
    }
  });

  it('the Holo Card hits once out and once back', () => {
    const s = powered(heroFor('card'));
    spawnPlayerShot(s, heroFor('card'), 100, 200, 1, true);
    const card = s.projectiles[0];
    expect(canHitBoss(card)).toBe(true);
    expect(markBossHit(card)).toBe(false);
    expect(canHitBoss(card)).toBe(false);
    card.returnPhase = true;
    expect(canHitBoss(card)).toBe(true);
    markBossHit(card);
    expect(canHitBoss(card)).toBe(false);
  });

  it('the splash bottle bursts into droplets that do not count toward the cap', () => {
    const s = powered(heroFor('splash'));
    stepBattle(s, input({ firePressed: true }));
    runUntil(s, (st) => st.projectiles.some((p) => p.kind === 'droplet'), 3);
    const droplets = s.projectiles.filter((p) => p.kind === 'droplet' && !p.dead);
    expect(droplets.length).toBeGreaterThanOrEqual(2);
    expect(activePlayerShots(s)).toBe(0);
  });

  it('the d20 sometimes crits for double damage', () => {
    const s = powered(heroFor('d20'));
    let crits = 0;
    for (let i = 0; i < 400; i++) {
      s.projectiles = [];
      spawnPlayerShot(s, 'marcelo', 100, 200, 1, true);
      const die = s.projectiles[0];
      if (die.crit) {
        crits++;
        expect(die.damage).toBe(2);
      } else expect(die.damage).toBe(1);
    }
    expect(crits).toBeGreaterThan(5);
    expect(crits).toBeLessThan(50);
  });

  it('the bolt ricochets off the arena wall', () => {
    const s = powered(heroFor('bolt'));
    s.boss.x = 40;
    s.player.x = 420;
    stepBattle(s, input({ firePressed: true }));
    run(s, 0.4);
    const bolt = s.projectiles.find((p) => p.kind === 'bolt' && !p.dead);
    expect(bolt?.vx).toBeLessThan(0);
  });

  it('a shot that hits the boss deals 1 sub-HP', () => {
    const s = powered(heroFor('note'));
    s.boss.state = 'opening';
    s.boss.stateTimer = 5;
    s.boss.x = s.player.x + 60;
    stepBattle(s, input({ firePressed: true }));
    run(s, 0.8);
    expect(s.boss.hp).toBe(44);
  });
});

describe('spin bounce', () => {
  it('spinning onto a bounceable boss hazard bounces instead of hurting', () => {
    const s = fighting(makeBattle());
    s.boss.state = 'phase_shift';
    s.boss.stateTimer = 99;
    s.boss.x = 440;
    makeProjectile(s, {
      owner: 'boss',
      kind: 'hazard',
      behavior: 'linear',
      x: 200,
      y: 200,
      radius: 8,
      ttl: 5,
      isSpinBounceable: true,
    });
    Object.assign(s.player, { x: 200, y: 192, vy: 150, grounded: false, spinning: true });
    stepBattle(s, input({ spinHeld: true }));
    expect(s.player.tier).toBe('big');
    expect(s.player.vy).toBeLessThan(0);
  });
});
