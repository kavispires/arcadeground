import { describe, expect, it } from 'vitest';
import { aiInput, createAi, ladderDifficulty } from './ai';
import { FIGHTER_IDS } from './fighters';
import {
  BOSS_STAGE,
  buildLadder,
  EXTRA_STAGES,
  fighterUnlockOrder,
  GENERIC_STAGES,
  STAGES,
} from './progression';
import { createMatch, stepMatch } from './simulation';
import { fightingMatch, p2Of, press } from './testUtils';

describe('AI', () => {
  it('scales reaction time from 0.55 s to 0.18 s across the ladder', () => {
    expect(createAi(1, ladderDifficulty(0)).reactionFrames).toBe(33);
    expect(createAi(1, ladderDifficulty(6)).reactionFrames).toBe(11);
  });

  it('can enter a three-tap special with repeated directions while facing left', () => {
    const state = fightingMatch('flaviane', 'kavis', { x1: 160, x2: 530 });
    const cpu = createAi(11, 1);
    for (let frame = 0; frame < 600 && p2Of(state).currentMoveId !== 'kavis_sound_wave'; frame++) {
      stepMatch(state, [press('left'), aiInput(cpu, state, 1)]);
    }
    expect(p2Of(state).currentMoveId).toBe('kavis_sound_wave');
  });

  it('finishes CPU-vs-CPU matches for every fighter without NaN', () => {
    for (const [i, id] of FIGHTER_IDS.entries()) {
      const opponent = FIGHTER_IDS[(i + 3) % FIGHTER_IDS.length];
      const state = createMatch({
        mode: 'versus_ai',
        p1: id,
        p2: opponent,
        stageId: 'backyard',
        seed: 100 + i,
      });
      const a = createAi(11 + i, 0.9);
      const b = createAi(29 + i, 0.6);
      let hits = 0;
      for (let frame = 0; frame < 60 * 60 * 6 && state.phase !== 'match_end'; frame++) {
        stepMatch(state, [aiInput(a, state, 0), aiInput(b, state, 1)]);
        hits += state.events.filter((e) => e.type === 'hit').length;
        state.events = [];
        for (const f of [state.p1, p2Of(state)]) {
          expect(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.hp)).toBe(true);
        }
      }
      expect(state.phase).toBe('match_end');
      expect(hits).toBeGreaterThan(5);
    }
  });
});

describe('arcade ladder', () => {
  it('follows the displayed unlock order even when playing a recruit, then stages the special opponents', () => {
    const roster = fighterUnlockOrder('maris', ['maris', 'drica', 'kavis']);
    expect(roster.slice(0, 3)).toEqual(['maris', 'drica', 'kavis']);
    expect(roster).toHaveLength(FIGHTER_IDS.length);
    expect(new Set(roster)).toEqual(new Set(FIGHTER_IDS));
    const ladder = buildLadder('drica', roster);
    expect(ladder.slice(8)).toEqual([
      { opponent: 'fusion', stageId: 'sanctum' },
      { opponent: 'boss', stageId: 'cosmic' },
    ]);
    const friends = ladder.slice(0, 8).map((m) => m.opponent);
    for (const match of ladder.slice(0, 8)) expect(match.stageId).toBe(match.opponent);
    expect(friends).toEqual(roster.filter((id) => id !== 'drica'));
  });

  it('keeps upcoming recruit slots stable after each predicted unlock', () => {
    const roster = fighterUnlockOrder('maris', ['maris']);
    for (let earned = 2; earned <= roster.length; earned++) {
      expect(fighterUnlockOrder('maris', roster.slice(0, earned))).toEqual(roster);
    }
  });

  it('offers each fighter home, four generic and four extra arenas, and the separate boss arena', () => {
    expect(GENERIC_STAGES).toHaveLength(4);
    expect(EXTRA_STAGES).toHaveLength(4);
    const ids = STAGES.map((stage) => stage.id);
    expect(ids).toHaveLength(18);
    expect(new Set(ids)).toEqual(
      new Set([
        ...GENERIC_STAGES.map((stage) => stage.id),
        ...FIGHTER_IDS,
        ...EXTRA_STAGES.map((stage) => stage.id),
        BOSS_STAGE,
      ]),
    );
  });
});
