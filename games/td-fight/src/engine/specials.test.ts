import { describe, expect, it } from 'vitest';
import { CHAIN_DAMAGE_SCALE, EASY_TAP_GAP, FIGHT_BANNER_FRAMES, MAX_FIGHTER_DIST } from './constants';
import { FIGHTER_IDS, FIGHTERS, FUSION_FIGHTER, isFighterId } from './fighters';
import { EMPTY_INPUT } from './inputBuffer';
import { getMove, isSpecialKind, UNIVERSAL_COMBO } from './moves';
import { createMatch, toHudSnapshot } from './simulation';
import { eventsOf, fightingMatch, p2Of, press, run, script } from './testUtils';
import type { Button, Facing, FighterId, InputFrame, Motion, MotionDir } from './types';

const idle = EMPTY_INPUT;

function motionSteps(motion: Motion, button: Button, facing: Facing = 1): [InputFrame, number][] {
  const directions: Record<MotionDir, 'left' | 'right' | 'down'> = {
    B: facing === 1 ? 'left' : 'right',
    F: facing === 1 ? 'right' : 'left',
    D: 'down',
  };
  return motion.flatMap((dir, index): [InputFrame, number][] => {
    const key = directions[dir];
    return index === motion.length - 1
      ? [
          [press(key), 1],
          [press(key, button), 1],
        ]
      : [
          [press(key), 2],
          [idle, 2],
        ];
  });
}

function command(fighter: FighterId, moveId: string, facing: Facing = 1) {
  const special = FIGHTERS[fighter].specials.find((s) => s.moveId === moveId);
  if (!special) throw new Error(`${fighter} has no special ${moveId}`);
  return motionSteps(special.motion, special.button, facing);
}

describe('fighter roster', () => {
  it('gives every fighter three two-tap specials, one three-tap special, and a reachable signature combo', () => {
    expect(FIGHTER_IDS).toHaveLength(9);
    const allMoves = new Set<string>();
    for (const id of FIGHTER_IDS) {
      const def = FIGHTERS[id];
      expect(def.specials.map(({ motion }) => motion.length).sort()).toEqual([2, 2, 2, 3]);
      expect(def.specials.map(({ button }) => button).sort()).toEqual(['hk', 'hp', 'lk', 'lp']);
      expect(new Set(def.specials.map(({ motion }) => motion.join(''))).size).toBe(4);
      for (const special of def.specials) {
        const move = getMove(special.moveId);
        expect(isSpecialKind(move.kind)).toBe(true);
        // Kick-button specials are kicks, so they hurt the final boss at full strength.
        expect(move.kind).toBe(special.button.endsWith('k') ? 'special_kick' : 'special_punch');
        allMoves.add(special.moveId);
      }
      const chained = def.signatureCombo.inputs.reduce(
        (sum, b, i) =>
          sum + (i === 0 ? getMove(b).damage : Math.round(getMove(b).damage * CHAIN_DAMAGE_SCALE)),
        0,
      );
      expect(chained).toBeLessThanOrEqual(def.signatureCombo.totalDamage);
    }
    expect(allMoves.size).toBe(36);
    expect(UNIVERSAL_COMBO.totalDamage).toBe(22);
  });

  describe('Kafladidristemarmaris', () => {
    const encounter = () =>
      createMatch({ mode: 'versus_ai', p1: 'kavis', p2: 'fusion', stageId: 'sanctum', seed: 7 });

    it('can perform a special from each of the eight fighters without joining the playable roster', () => {
      expect(isFighterId('fusion')).toBe(false);
      // The fusion is the original eight; Bia joined later and isn't part of him.
      for (const id of FIGHTER_IDS.filter((fighter) => fighter !== 'bia')) {
        const borrowed = FUSION_FIGHTER.specials.filter((special) =>
          FIGHTERS[id].specials.some(({ moveId }) => moveId === special.moveId),
        );
        expect(borrowed).toHaveLength(1);
        const [special] = borrowed;
        const state = encounter();
        run(state, state.phaseTimer);
        for (const [input, frames] of motionSteps(special.motion, special.button, -1)) {
          run(state, frames, idle, input);
        }
        expect(p2Of(state).currentMoveId).toBe(special.moveId);
      }
    });

    it('holds gameplay for the reveal, then automatically signals fight and starts the clock', () => {
      const state = encounter();
      const startingTime = state.timerFrames;
      expect(toHudSnapshot(state).fusionReveal).toBe(true);
      expect(state.events).toContainEqual({ type: 'fusion_intro' });
      run(state, state.phaseTimer - FIGHT_BANNER_FRAMES, press('right', 'lp'));
      expect(state.p1.x).toBe(300);
      expect(state.timerFrames).toBe(startingTime);
      expect(toHudSnapshot(state)).toMatchObject({ fusionReveal: false, bannerText: 'FIGHT!' });
      expect(state.events).toContainEqual({ type: 'fight' });
      run(state, FIGHT_BANNER_FRAMES + 1);
      expect(state.phase).toBe('fighting');
      expect(state.timerFrames).toBe(startingTime - 1);
    });
  });

  it('keeps every special inside its balance band', () => {
    for (const id of FIGHTER_IDS) {
      for (const special of FIGHTERS[id].specials) {
        const move = getMove(special.moveId);
        const type = move.effect?.type;
        const label = `${id} ${move.name}`;
        if (type === 'projectile') {
          expect(move.damage, label).toBeLessThanOrEqual(13);
          expect(move.startup, label).toBeGreaterThanOrEqual(10);
        } else if (type === 'rising') {
          expect(move.damage, label).toBeLessThanOrEqual(18);
          expect(move.recovery, label).toBeGreaterThanOrEqual(20);
        } else if (type === 'dash' && move.damage > 0) {
          expect(move.damage, label).toBeLessThanOrEqual(15);
        }
        expect(move.damage, label).toBeLessThanOrEqual(18);
      }
    }
  });
});

describe('specials', () => {
  it.each([1, -1] as const)('starts every listed special when facing %i', (facing) => {
    for (const id of FIGHTER_IDS) {
      for (const special of FIGHTERS[id].specials) {
        const [x1, x2] = facing === 1 ? [300, 500] : [500, 300];
        const state = fightingMatch(id, 'kavis', { x1, x2 });
        state.p1.hp -= 10;
        script(state, motionSteps(special.motion, special.button, facing));
        expect(state.p1.currentMoveId, `${id}: ${special.motion.join('')}`).toBe(special.moveId);
      }
    }
  });

  it("keeps Flaviane Mug! on back-forward without firing Marcelo's Dice Cannon on the same input", () => {
    const flavianeMug = motionSteps(['B', 'F'], 'lp');
    const flaviane = fightingMatch('flaviane', 'kavis');
    script(flaviane, flavianeMug);
    expect(flaviane.p1.currentMoveId).toBe('flaviane_mug');

    const marcelo = fightingMatch('marcelo', 'kavis');
    script(marcelo, flavianeMug);
    expect(marcelo.p1.currentMoveId).toBe('lp');
  });

  it('fires one projectile at a time that damages on contact', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 250, x2: 450 });
    const soundWave = command('kavis', 'kavis_sound_wave');
    script(state, soundWave);
    run(state, 12);
    expect(state.projectiles).toHaveLength(1);
    script(state, soundWave);
    expect(state.projectiles).toHaveLength(1);
    run(state, 60);
    expect(p2Of(state).hp).toBe(100 - 10);
  });

  it('cancels opposing projectiles', () => {
    const state = fightingMatch('kavis', 'mariana', { x1: 250, x2: 550 });
    const kavis = command('kavis', 'kavis_sound_wave');
    const mariana = command('mariana', 'mariana_bad_mood', -1);
    for (let i = 0; i < kavis.length; i++) {
      const [input, frames] = kavis[i];
      run(state, frames, input, mariana[i][0]);
    }
    const events = eventsOf(state, 80);
    expect(events.some((e) => e.type === 'projectile_clash')).toBe(true);
    expect(state.p1.hp).toBe(100);
    expect(p2Of(state).hp).toBe(100);
  });

  it('Mic Cable hits low', () => {
    const micCable = command('kavis', 'kavis_mic_cable');
    const standing = fightingMatch('kavis', 'mariana', { x1: 300, x2: 420 });
    script(standing, micCable, press('block'));
    run(standing, 70, idle, press('block'));
    expect(p2Of(standing).hp).toBe(100 - 11);

    const crouching = fightingMatch('kavis', 'mariana', { x1: 300, x2: 420 });
    script(crouching, micCable, press('down', 'block'));
    run(crouching, 70, idle, press('down', 'block'));
    expect(p2Of(crouching).hp).toBe(100 - 2);
  });

  it('Flaviane Mug! arcs in as an overhead', () => {
    const flavianeMug = command('flaviane', 'flaviane_mug');
    const crouching = fightingMatch('flaviane', 'kavis', { x1: 300, x2: 460 });
    script(crouching, flavianeMug, press('down', 'block'));
    run(crouching, 70, idle, press('down', 'block'));
    expect(p2Of(crouching).hp).toBe(100 - 10);

    const standing = fightingMatch('flaviane', 'kavis', { x1: 300, x2: 460 });
    script(standing, flavianeMug, press('block'));
    run(standing, 70, idle, press('block'));
    expect(p2Of(standing).hp).toBe(100 - 2);
  });

  it('Dice Geyser telegraphs under the opponent, then erupts', () => {
    const state = fightingMatch('marcelo', 'kavis', { x1: 300, x2: 460 });
    script(state, command('marcelo', 'marcelo_dice_geyser'));
    run(state, 20);
    expect(state.projectiles[0]?.x).toBe(460);
    expect(p2Of(state).hp).toBe(100);
    run(state, 30);
    expect(p2Of(state).hp).toBe(100 - 13);
  });

  it('Ring Toss flies back like a boomerang', () => {
    // As far apart as the 4:3 view allows; the ring turns back before reaching the opponent.
    const state = fightingMatch('maris', 'kavis', { x1: 260, x2: 260 + MAX_FIGHTER_DIST });
    script(state, command('maris', 'maris_ring_toss'));
    run(state, 12);
    expect(state.projectiles[0].vx).toBeGreaterThan(0);
    run(state, 55);
    expect(state.projectiles[0].vx).toBeLessThan(0);
  });

  it('Cemig Zap drains the run meter', () => {
    const state = fightingMatch('didigo', 'kavis', { x1: 300, x2: 450 });
    script(state, command('didigo', 'didigo_cemig_zap'));
    run(state, 10);
    expect(p2Of(state).hp).toBe(100 - 10);
    expect(p2Of(state).runMeter).toBeLessThan(75);
  });

  it('Short Circuit teleports behind and stuns', () => {
    const state = fightingMatch('didigo', 'kavis', { x1: 300, x2: 450 });
    script(state, command('didigo', 'didigo_short_circuit'));
    run(state, 9);
    expect(state.p1.x).toBeGreaterThan(p2Of(state).x);
    expect(p2Of(state).action).toBe('hitstun');
  });

  it('Void Step reappears behind with a kick', () => {
    const state = fightingMatch('astephanie', 'kavis', { x1: 300, x2: 450 });
    script(state, command('astephanie', 'astephanie_void_step'));
    run(state, 30);
    expect(state.p1.x).toBeGreaterThan(p2Of(state).x);
    expect(p2Of(state).hp).toBe(100 - 14);
  });

  it('Gossip Circle absorbs a hit and counters', () => {
    const state = fightingMatch('kavis', 'drica', { x1: 380, x2: 418 });
    for (const [input, frames] of command('drica', 'drica_gossip_circle', -1))
      run(state, frames, idle, input);
    run(state, 20, press('hp'));
    expect(p2Of(state).hp).toBe(100);
    expect(state.p1.hp).toBe(100 - 15);
  });

  it('Broom Getaway hops backward, untouchable', () => {
    const state = fightingMatch('drica', 'kavis', { x1: 400, x2: 440 });
    script(state, command('drica', 'drica_broom_getaway'));
    run(state, 1, idle, press('hp'));
    run(state, 24);
    expect(state.p1.hp).toBe(100);
    expect(state.p1.x).toBeLessThan(350);
  });

  it('Purple Whip pulls the opponent closer', () => {
    const state = fightingMatch('astephanie', 'kavis', { x1: 300, x2: 440 });
    script(state, command('astephanie', 'astephanie_purple_whip'));
    run(state, 12);
    expect(p2Of(state).hp).toBe(100 - 11);
    expect(p2Of(state).x - state.p1.x).toBeLessThan(60);
  });

  it('Prism Mirror sends a projectile back at its thrower', () => {
    const state = fightingMatch('kavis', 'astephanie', { x1: 250, x2: 450 });
    script(state, command('kavis', 'kavis_sound_wave'));
    while (state.projectiles.length === 0 || state.projectiles[0].x < 350) run(state, 1);
    const events: string[] = [];
    for (const [input, frames] of command('astephanie', 'astephanie_prism_mirror', -1))
      for (let i = 0; i < frames; i++) events.push(...eventsOf(state, 1, idle, input).map((e) => e.type));
    events.push(...eventsOf(state, 80).map((e) => e.type));
    expect(events).toContain('reflect');
    expect(p2Of(state).hp).toBe(p2Of(state).maxHp);
    expect(state.p1.hp).toBe(100 - 10);
  });

  it('Roll for Initiative armors through one hit', () => {
    const state = fightingMatch('marcelo', 'kavis', { x1: 300, x2: 360 });
    script(state, command('marcelo', 'marcelo_roll_for_initiative'));
    const events = eventsOf(state, 30, idle, press('lp'));
    expect(events.some((e) => e.type === 'armor')).toBe(true);
    expect(p2Of(state).hp).toBe(100 - 14);
  });

  it('Critical Hit grabs through block, but only up close', () => {
    const criticalHit = command('marcelo', 'marcelo_critical_hit');
    const close = fightingMatch('marcelo', 'kavis', { x1: 380, x2: 440 });
    script(close, criticalHit, press('block'));
    run(close, 30, idle, press('block'));
    expect(p2Of(close).hp).toBe(100 - 16);

    const far = fightingMatch('marcelo', 'kavis', { x1: 380, x2: 470 });
    script(far, criticalHit, press('block'));
    run(far, 30, idle, press('block'));
    expect(p2Of(far).hp).toBe(100);
  });

  it('Sexy Sip heals for run meter, and only when hurt', () => {
    const sexySip = command('flaviane', 'flaviane_sexy_sip');
    const state = fightingMatch('flaviane', 'kavis', { x1: 200, x2: 600 });
    state.p1.hp = 80;
    script(state, sexySip);
    run(state, 40);
    expect(state.p1.hp).toBe(88);

    const tired = fightingMatch('flaviane', 'kavis', { x1: 200, x2: 600 });
    tired.p1.hp = 80;
    tired.p1.runMeter = 30;
    script(tired, sexySip);
    run(tired, 40);
    expect(tired.p1.hp).toBe(80);
  });

  it('Impatient Kick steals HP', () => {
    const state = fightingMatch('mariana', 'kavis', { x1: 300, x2: 400 });
    state.p1.hp = 80;
    script(state, command('mariana', 'mariana_impatient_kick'));
    run(state, 30);
    expect(p2Of(state).hp).toBe(100 - 11);
    expect(state.p1.hp).toBe(86);
  });

  it('The Hundred lands four quick hits', () => {
    const state = fightingMatch('maris', 'kavis', { x1: 380, x2: 420 });
    script(state, command('maris', 'maris_the_hundred'));
    const hits = eventsOf(state, 40).filter((e) => e.type === 'hit');
    expect(hits).toHaveLength(4);
    expect(p2Of(state).hp).toBe(100 - 16);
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
    for (const [input, frames] of steps) run(state, frames, input);
    expect(p2Of(state).maxHp - p2Of(state).hp).toBe(30);
  });
});

describe('easy specials', () => {
  const taps = (button: Button, gap: number): [InputFrame, number][] =>
    [0, 1, 2].flatMap((): [InputFrame, number][] => [
      [press(button), 1],
      [idle, gap - 1],
    ]);
  const easyMatch = (on: boolean) => {
    const state = fightingMatch('bia', 'kavis', { x1: 200, x2: 600 });
    state.easySpecials = on;
    return state;
  };

  it("fires a button's special on three quick taps, cancelling the jab in progress", () => {
    for (const special of FIGHTERS.bia.specials) {
      const state = easyMatch(true);
      script(state, taps(special.button, 4).slice(0, 5));
      expect(state.p1.currentMoveId, special.moveId).toBe(special.moveId);
    }
  });

  it('leaves three taps as normals when off, too slow, or pressed by player 2', () => {
    const off = easyMatch(false);
    script(off, taps('lp', 4).slice(0, 5));
    expect(off.p1.currentMoveId).toBe('lp');

    const slow = easyMatch(true);
    script(slow, taps('lp', EASY_TAP_GAP + 4));
    expect(slow.p1.action).not.toBe('special');

    const p2 = easyMatch(true);
    for (const [input, frames] of taps('lp', 4).slice(0, 5)) run(p2, frames, idle, input);
    expect(p2Of(p2).action).not.toBe('special');
  });
});
