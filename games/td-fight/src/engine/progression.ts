import { FIGHTER_IDS, FIGHTERS } from './fighters';
import { randomInt } from './prng';
import type { FighterId, OpponentId, StageId } from './types';

export interface StageInfo {
  id: StageId;
  name: string;
}

export const GENERIC_STAGES: StageInfo[] = [
  { id: 'backyard', name: 'Backyard BBQ' },
  { id: 'rooftop', name: 'Rooftop Arcade' },
  { id: 'boardwalk', name: 'Sunset Boardwalk' },
  { id: 'downtown', name: 'Downtown Street' },
];

export const BOSS_STAGE: StageId = 'cosmic';
export const FUSION_STAGE: StageId = 'sanctum';

const HOME_NAMES: Record<FighterId, string> = {
  kavis: 'Neon Karaoke Bar',
  flaviane: 'Midnight Mug Café',
  marcelo: 'Critical Hit Game Room',
  mariana: 'Riptide Beach',
  didigo: 'High Voltage Lab',
  drica: 'Pumpkin Hollow',
  astephanie: 'Everything $1 Store',
  maris: 'Sunrise Pilates Loft',
};

export const HOME_STAGES: StageInfo[] = FIGHTER_IDS.map((id) => ({
  id,
  name: `${HOME_NAMES[id]} · ${FIGHTERS[id].name}`,
}));

export const EXTRA_STAGES: StageInfo[] = [
  { id: 'canopy', name: 'Canopy Groove' },
  { id: 'harbor', name: 'Tidal Harbor' },
  { id: 'ruins', name: 'Blackthorn Ruins' },
  { id: 'sanctum', name: 'Amethyst Sanctum' },
];

export const STAGES: StageInfo[] = [
  ...GENERIC_STAGES,
  ...HOME_STAGES,
  ...EXTRA_STAGES,
  { id: BOSS_STAGE, name: 'Cosmic Mindscape' },
];

export interface LadderMatch {
  opponent: OpponentId;
  stageId: StageId;
}

/** The seven other friends, the fusion rival, then the final boss. */
export function buildLadder(playerId: FighterId, seed: number): LadderMatch[] {
  const holder = { rngState: seed >>> 0 };
  const others = FIGHTER_IDS.filter((id) => id !== playerId);
  for (let i = others.length - 1; i > 0; i--) {
    const j = randomInt(holder, i + 1);
    [others[i], others[j]] = [others[j], others[i]];
  }
  const matches: LadderMatch[] = others.map((opponent) => ({
    opponent,
    stageId: opponent,
  }));
  matches.push({ opponent: 'fusion', stageId: FUSION_STAGE }, { opponent: 'boss', stageId: BOSS_STAGE });
  return matches;
}

export function stageName(id: StageId): string {
  return STAGES.find((stage) => stage.id === id)?.name ?? id;
}
