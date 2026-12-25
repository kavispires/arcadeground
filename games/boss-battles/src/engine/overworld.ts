/** The fake overworld and save progression (spec §5): shuffled bosses, unlocks, flags and stars. */
import { CHARACTER_IDS, FINAL_BOSS_ID, isRegularId, REGULAR_IDS } from './characters';
import { shuffle } from './prng';
import type { CharacterId, RegularId, SaveData } from './types';

export const NODE_COUNT = 9;
export const FINAL_NODE = NODE_COUNT - 1;

/** Node centres on the 480x270 island map: a winding path, Chaos Castle at the top. */
export const NODE_POSITIONS: readonly { x: number; y: number }[] = [
  { x: 62, y: 222 },
  { x: 132, y: 192 },
  { x: 92, y: 140 },
  { x: 162, y: 104 },
  { x: 244, y: 138 },
  { x: 318, y: 196 },
  { x: 392, y: 160 },
  { x: 344, y: 96 },
  { x: 418, y: 62 },
];

export function emptySave(): SaveData {
  return {
    starterId: null,
    bossOrder: [],
    unlockedIds: [],
    activeHeroId: null,
    clearedBossIds: [],
    noHitBossIds: [],
    finalBossCheckpointPhase4: false,
    bossDefeated: false,
    unlockAllPartyMode: false,
    muted: false,
  };
}

/** A fresh random order of the other eight friends. */
export function shuffledBossOrder(starterId: RegularId, seed: number): RegularId[] {
  const holder = { rngState: seed | 0 };
  return shuffle(
    holder,
    REGULAR_IDS.filter((id) => id !== starterId),
  );
}

/** First launch / reset: the starter is the only unlocked hero and the other eight are shuffled. */
export function newSave(starterId: RegularId, seed: number, partyMode = false): SaveData {
  return {
    ...emptySave(),
    starterId,
    bossOrder: shuffledBossOrder(starterId, seed),
    unlockedIds: [starterId],
    activeHeroId: starterId,
    unlockAllPartyMode: partyMode,
  };
}

/** Boss at node `index` (0..8); node 8 is always the Chaos Castle. */
export function nodeBoss(save: Pick<SaveData, 'bossOrder'>, index: number): CharacterId | null {
  if (index === FINAL_NODE) return FINAL_BOSS_ID;
  return save.bossOrder[index] ?? null;
}

export function isNodeCleared(save: SaveData, index: number): boolean {
  const boss = nodeBoss(save, index);
  if (!boss) return false;
  return boss === FINAL_BOSS_ID ? save.bossDefeated : save.clearedBossIds.includes(boss);
}

/** Nodes unlock one by one along the path; the castle needs all eight friends cleared. */
export function isNodeUnlocked(save: SaveData, index: number): boolean {
  if (index < 0 || index >= NODE_COUNT) return false;
  if (save.unlockAllPartyMode) return true;
  if (index === FINAL_NODE) return save.bossOrder.every((id) => save.clearedBossIds.includes(id));
  return index === 0 || isNodeCleared(save, index - 1);
}

/** The first unlocked node not yet cleared (where the chibi hero marches after a win). */
export function nextNode(save: SaveData): number {
  for (let i = 0; i < NODE_COUNT; i++) if (isNodeUnlocked(save, i) && !isNodeCleared(save, i)) return i;
  return FINAL_NODE;
}

/** Hops left or right to the nearest unlocked node; stays put at the ends. */
export function hopNode(save: SaveData, from: number, dir: -1 | 1): number {
  for (let i = from + dir; i >= 0 && i < NODE_COUNT; i += dir) if (isNodeUnlocked(save, i)) return i;
  return from;
}

/** Heroes the player may swap to on the overworld. */
export function playableIds(save: SaveData): CharacterId[] {
  if (save.unlockAllPartyMode) {
    return save.bossDefeated ? [...CHARACTER_IDS] : [...REGULAR_IDS];
  }
  return CHARACTER_IDS.filter((id) => save.unlockedIds.includes(id));
}

export type ClearOutcome = {
  save: SaveData;
  recruited: CharacterId | null;
  newStar: boolean;
  gameComplete: boolean;
};

/** Records a win: recruit the boss, plant the flag, award the No-Hit star, finish the game. */
export function applyClear(save: SaveData, bossId: CharacterId, noHit: boolean): ClearOutcome {
  const next: SaveData = {
    ...save,
    unlockedIds: [...save.unlockedIds],
    clearedBossIds: [...save.clearedBossIds],
    noHitBossIds: [...save.noHitBossIds],
  };
  const recruited = next.unlockedIds.includes(bossId) ? null : bossId;
  if (recruited) next.unlockedIds.push(bossId);
  if (!next.clearedBossIds.includes(bossId)) next.clearedBossIds.push(bossId);
  const newStar = noHit && !next.noHitBossIds.includes(bossId);
  if (newStar) next.noHitBossIds.push(bossId);
  const gameComplete = bossId === FINAL_BOSS_ID && !save.bossDefeated;
  if (bossId === FINAL_BOSS_ID) {
    next.bossDefeated = true;
    next.finalBossCheckpointPhase4 = false;
  }
  return { save: next, recruited, newStar, gameComplete };
}

/** Validates any stored shape back into a well-formed save (older or hand-edited data). */
export function sanitizeSave(raw: unknown): SaveData {
  const saved = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  const starterId =
    typeof saved.starterId === 'string' && isRegularId(saved.starterId) ? saved.starterId : null;
  if (!starterId)
    return {
      ...emptySave(),
      unlockAllPartyMode: saved.unlockAllPartyMode === true,
      muted: saved.muted === true,
    };
  const order = list(saved.bossOrder).filter(
    (id, i, all): id is RegularId =>
      typeof id === 'string' && isRegularId(id) && id !== starterId && all.indexOf(id) === i,
  );
  // A broken order is rebuilt deterministically so the save stays usable.
  const bossOrder =
    order.length === REGULAR_IDS.length - 1
      ? order
      : [...order, ...REGULAR_IDS.filter((id) => id !== starterId && !order.includes(id))];
  const bossDefeated = saved.bossDefeated === true;
  const unlocked = list(saved.unlockedIds);
  const unlockedIds = CHARACTER_IDS.filter(
    (id) => id === starterId || (unlocked.includes(id) && (id !== FINAL_BOSS_ID || bossDefeated)),
  );
  const cleared = list(saved.clearedBossIds);
  const clearedBossIds = REGULAR_IDS.filter((id) => cleared.includes(id) && id !== starterId);
  const stars = list(saved.noHitBossIds);
  const noHitBossIds = CHARACTER_IDS.filter(
    (id) =>
      stars.includes(id) &&
      (clearedBossIds.includes(id as RegularId) || (id === FINAL_BOSS_ID && bossDefeated)),
  );
  const active = typeof saved.activeHeroId === 'string' ? saved.activeHeroId : null;
  const partyMode = saved.unlockAllPartyMode === true;
  const base: SaveData = {
    starterId,
    bossOrder,
    unlockedIds,
    activeHeroId: starterId,
    clearedBossIds,
    noHitBossIds,
    finalBossCheckpointPhase4: saved.finalBossCheckpointPhase4 === true,
    bossDefeated,
    unlockAllPartyMode: partyMode,
    muted: saved.muted === true,
  };
  const pool = playableIds(base);
  base.activeHeroId = active && (pool as string[]).includes(active) ? (active as CharacterId) : starterId;
  return base;
}
