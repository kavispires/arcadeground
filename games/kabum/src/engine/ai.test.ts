import { describe, expect, it } from 'vitest';
import { cpuInput } from './ai';
import { ARENA_IDS } from './arenas';
import { CHARACTER_IDS } from './characters';
import { type BomberInputs, createMatch, placeBomb, stepSimulation } from './simulation';
import { bomber, playingMatch } from './testkit';
import type { BomberId, CpuDifficulty, GameState, MatchConfig } from './types';

function autoInputs(state: GameState): BomberInputs {
  const inputs: BomberInputs = {};
  for (const b of state.bombers) inputs[b.id] = cpuInput(state, b.id);
  return inputs;
}

type RoundStats = { ticks: number; winner: BomberId | null; earlySelfKo: boolean; ended: boolean };

/** Plays one full round with every bomber (including p1) driven by the AI. */
function playRound(state: GameState, maxTicks = 60 * 200): RoundStats {
  const round = state.round;
  let ticks = 0;
  let earlySelfKo = false;
  let winner: BomberId | null = null;
  let ended = false;
  while (ticks < maxTicks) {
    stepSimulation(state, autoInputs(state));
    ticks++;
    for (const e of state.events) {
      if (e.type === 'bomber_ko' && e.byId === e.bomberId && state.roundElapsed < 4) earlySelfKo = true;
      if (e.type === 'round_end' && e.round === round) {
        ended = true;
        winner = e.winnerId;
      }
    }
    state.events = [];
    if (ended) break;
  }
  return { ticks, winner, earlySelfKo, ended };
}

function config(overrides: Partial<MatchConfig> = {}): MatchConfig {
  return {
    mode: 'battle',
    arena: 'courtyard',
    characters: ['kavis', 'flaviane', 'marcelo', 'mariana'],
    cpuDifficulty: 'normal',
    trophiesToWin: 5,
    roundSeconds: 90,
    equalStats: false,
    seed: 1,
    ...overrides,
  };
}

describe('CPU decisions', () => {
  it('every tier walks out of a blast it is standing in', () => {
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      const state = playingMatch(
        { cpuDifficulty: difficulty, characters: ['kavis', 'kavis'] },
        { p1: [1, 11], cpu1: [7, 5] },
      );
      const bomb = placeBomb(state, bomber(state, 'p1'), 7, 5);
      if (!bomb) throw new Error('bomb not placed');
      for (let i = 0; i < 180; i++) stepSimulation(state, { cpu1: cpuInput(state, 'cpu1') });
      expect(bomber(state, 'cpu1').alive).toBe(true);
    }
  });

  it("Every tier notices a rival's fresh bomb late; Normal still gets clear", () => {
    const react = (difficulty: CpuDifficulty, ticks: number) => {
      const state = playingMatch(
        { cpuDifficulty: difficulty, characters: ['kavis', 'kavis'] },
        { p1: [1, 11], cpu1: [7, 5] },
      );
      placeBomb(state, bomber(state, 'p1'), 7, 5);
      for (let i = 0; i < ticks; i++) stepSimulation(state, { cpu1: cpuInput(state, 'cpu1') });
      return { goal: state.brains.cpu1?.goal, alive: bomber(state, 'cpu1').alive };
    };
    expect(react('normal', 1).goal).not.toBe('escape');
    expect(react('easy', 20).goal).not.toBe('escape');
    expect(react('normal', 240).alive).toBe(true);
  });

  it('is deterministic for a given state', () => {
    const state = playingMatch({ cpuDifficulty: 'hard' });
    const copy = structuredClone(state);
    expect(cpuInput(state, 'cpu1')).toEqual(cpuInput(copy, 'cpu1'));
    expect(state.rngState).toBe(copy.rngState);
  });
});

describe('CPU soak', () => {
  it('plays 100 headless rounds: rounds always end and nobody blows themselves up at the start', () => {
    const difficulties: CpuDifficulty[] = ['easy', 'normal', 'hard'];
    let rounds = 0;
    let earlySelfKos = 0;
    for (let m = 0; rounds < 100; m++) {
      const state = createMatch(
        config({
          seed: `soak-${m}`,
          arena: ARENA_IDS[m % ARENA_IDS.length],
          mode: m % 5 === 4 ? 'coin_rush' : 'battle',
          cpuDifficulty: difficulties[m % 3],
          characters: [0, 1, 2, 3].map((k) => CHARACTER_IDS[(m + k * 3) % CHARACTER_IDS.length]),
        }),
      );
      state.bombers[0].difficulty = difficulties[(m + 1) % 3];
      for (let r = 0; r < 3 && rounds < 100 && state.phase !== 'match_end'; r++) {
        const stats = playRound(state);
        expect(stats.ended).toBe(true);
        if (stats.earlySelfKo) earlySelfKos++;
        rounds++;
        while (state.phase === 'round_end') stepSimulation(state);
      }
    }
    expect(earlySelfKos).toBe(0);
  }, 30_000);

  it('Hard beats Easy over many rounds', () => {
    const wins = { hard: 0, easy: 0 };
    for (let m = 0; m < 30; m++) {
      const state = createMatch(
        config({ seed: `duel-${m}`, characters: ['kavis', 'kavis', 'kavis', 'kavis'], equalStats: true }),
      );
      const tiers: CpuDifficulty[] =
        m % 2 ? ['hard', 'easy', 'hard', 'easy'] : ['easy', 'hard', 'easy', 'hard'];
      state.bombers.forEach((b, i) => {
        b.difficulty = tiers[i];
      });
      const stats = playRound(state);
      if (stats.winner)
        wins[state.bombers.find((b) => b.id === stats.winner)?.difficulty === 'hard' ? 'hard' : 'easy']++;
    }
    expect(wins.hard).toBeGreaterThan(wins.easy * 2);
  }, 30_000);
});
