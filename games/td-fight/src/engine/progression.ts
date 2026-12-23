import { FIGHTER_IDS } from './fighters';
import { randomInt } from './prng';
import type { FighterId, StageId } from './types';

export interface StageInfo {
  id: StageId;
  name: string;
}

export const STAGES: StageInfo[] = [
  { id: 'backyard', name: 'Backyard BBQ' },
  { id: 'rooftop', name: 'Rooftop Arcade' },
  { id: 'boardwalk', name: 'Sunset Boardwalk' },
  { id: 'downtown', name: 'Downtown Street' },
  { id: 'cosmic', name: 'Cosmic Mindscape' },
];

export const BOSS_STAGE: StageId = 'cosmic';

export type LadderOpponent = FighterId | 'boss';

export interface LadderMatch {
  opponent: LadderOpponent;
  stageId: StageId;
}

/** The 7 other friends in a seeded shuffle, then THE BIG HEAD. */
export function buildLadder(playerId: FighterId, seed: number): LadderMatch[] {
  const holder = { rngState: seed >>> 0 };
  const others = FIGHTER_IDS.filter((id) => id !== playerId);
  for (let i = others.length - 1; i > 0; i--) {
    const j = randomInt(holder, i + 1);
    [others[i], others[j]] = [others[j], others[i]];
  }
  const matches: LadderMatch[] = others.map((opponent, index) => ({
    opponent,
    stageId: STAGES[index % 4].id,
  }));
  matches.push({ opponent: 'boss', stageId: BOSS_STAGE });
  return matches;
}

export function stageName(id: StageId): string {
  return STAGES.find((stage) => stage.id === id)?.name ?? id;
}
