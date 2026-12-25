import { BOSS_STAGE } from './stages';

/** The three cups of the League season; the Grand Final is a fourth, single-stage card. */
export type CupId = 'municipal' | 'state' | 'national';
export type CardId = CupId | 'final';
export type CupTrophy = 'bronze' | 'silver' | 'gold';
export type CupTrophies = Partial<Record<CupId, CupTrophy>>;

export interface CupDef {
  id: CardId;
  name: string;
  /** Played back to back, in order. */
  stages: readonly number[];
}

export const CUPS: readonly CupDef[] = [
  { id: 'municipal', name: 'Municipal Cup', stages: [1, 2, 3] },
  { id: 'state', name: 'State Cup', stages: [4, 5, 6] },
  { id: 'national', name: 'National Cup', stages: [7, 8, 9] },
  { id: 'final', name: 'LNEJ Grand Final', stages: [BOSS_STAGE] },
];

export const CUP_IDS: readonly CupId[] = ['municipal', 'state', 'national'];

export function isCupId(value: unknown): value is CupId {
  return CUP_IDS.includes(value as CupId);
}

export function cupDef(id: CardId): CupDef {
  const cup = CUPS.find((c) => c.id === id);
  if (!cup) throw new Error(`Unknown cup ${id}`);
  return cup;
}

/** Average accuracy over a cup's stages: gold ≥ 90%, silver ≥ 80%, else bronze (a cleared cup always earns one). */
export const TROPHY_GOLD = 0.9;
export const TROPHY_SILVER = 0.8;
const TROPHY_RANK: Record<CupTrophy, number> = { bronze: 1, silver: 2, gold: 3 };

export function trophyFor(accuracies: readonly number[]): CupTrophy {
  const average = accuracies.reduce((sum, a) => sum + a, 0) / Math.max(1, accuracies.length);
  return average >= TROPHY_GOLD ? 'gold' : average >= TROPHY_SILVER ? 'silver' : 'bronze';
}

export function betterTrophy(a: CupTrophy | undefined, b: CupTrophy): CupTrophy {
  return a && TROPHY_RANK[a] >= TROPHY_RANK[b] ? a : b;
}

/** The best trophy for a cup; saves from before cups count every-stage-cleared as a bronze. */
export function cupTrophy(
  clearedStages: readonly number[],
  trophies: CupTrophies,
  id: CupId,
): CupTrophy | null {
  if (trophies[id]) return trophies[id];
  return cupDef(id).stages.every((stage) => clearedStages.includes(stage)) ? 'bronze' : null;
}

export function isCupFinished(clearedStages: readonly number[], trophies: CupTrophies, id: CardId): boolean {
  if (id === 'final') return clearedStages.includes(BOSS_STAGE);
  return cupTrophy(clearedStages, trophies, id) !== null;
}

/**
 * Municipal is open from the start; finishing a cup opens the next, and the National Cup opens the Final.
 * Party Mode (`unlockAll`, debug only) opens every card.
 */
export function isCupUnlocked(
  clearedStages: readonly number[],
  trophies: CupTrophies,
  id: CardId,
  unlockAll = false,
): boolean {
  const index = CUPS.findIndex((c) => c.id === id);
  if (index <= 0 || unlockAll) return true;
  if (cupDef(id).stages.some((stage) => clearedStages.includes(stage))) return true;
  return isCupFinished(clearedStages, trophies, CUPS[index - 1].id);
}

/** A cup being played: the accuracy of each stage cleared so far, in order. */
export interface CupRun {
  cup: CardId;
  accuracies: number[];
}

export function startCup(cup: CardId): CupRun {
  return { cup, accuracies: [] };
}

/** The stage the run plays next (the last one again once the run is complete). */
export function runStage(run: CupRun): number {
  const { stages } = cupDef(run.cup);
  return stages[Math.min(run.accuracies.length, stages.length - 1)];
}

export function isRunComplete(run: CupRun): boolean {
  return run.accuracies.length >= cupDef(run.cup).stages.length;
}

/** Records a cleared stage; a failed stage leaves the run as it is, to be retried. */
export function clearRunStage(run: CupRun, accuracy: number): CupRun {
  return isRunComplete(run) ? run : { ...run, accuracies: [...run.accuracies, accuracy] };
}
