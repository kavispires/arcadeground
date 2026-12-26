import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CALIBRATION_LIMIT_MS } from '../engine/constants';
import { betterTrophy, CUP_IDS, type CupId, type CupTrophies, type CupTrophy } from '../engine/cups';
import { isJosistaId } from '../engine/josistas';
import {
  chooseStarter,
  emptyRoster,
  makeCaptain,
  type Roster,
  recordStage,
  SQUAD_SIZE,
  type StageOutcome,
  toggleActive,
  unlockEveryone,
} from '../engine/roster';
import { STAGE_COUNT } from '../engine/stages';
import type { JosistaId, MatchResult, StageGrade } from '../engine/types';

export const STORAGE_KEY = 'josistas:v1';

/** The spec's SaveData (§10) with the roster grouped, plus the hub's volume settings. */
export interface SaveData {
  roster: Roster;
  /** Best trophy per cup (Municipal, State, National). */
  cupTrophies: CupTrophies;
  endlessBestStreak: number;
  endlessBestBpm: number;
  /** -150..+150 ms. */
  audioOffsetMs: number;
  pureEarMode: boolean;
  /** Debug builds only: every Josista recruited (Party Mode). */
  unlockAllPartyMode: boolean;
  /** Show the compact on-screen D-pad instead of relying on swipes. */
  touchDpad: boolean;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
  /** League stages whose pre-stage briefing has been seen (shown once per stage until a reset). */
  briefedStages: number[];
  /** The Tutorial was cleared once (its League card shows a check). */
  tutorialDone: boolean;
}

interface SaveStore extends SaveData {
  chooseStarter: (id: JosistaId) => void;
  toggleActive: (id: JosistaId) => void;
  makeCaptain: (id: JosistaId) => void;
  /** Records a League result (best grade kept, host recruited on a clear). */
  recordStage: (stageId: number, grade: StageGrade) => StageOutcome;
  /** Keeps the best trophy for a finished cup; returns true when it beats the previous best. */
  recordCup: (cup: CupId, trophy: CupTrophy) => boolean;
  /** Records an Endless run; returns true when the streak or BPM is a new best. */
  recordEndless: (result: MatchResult) => boolean;
  setAudioOffset: (ms: number) => void;
  setPureEar: (on: boolean) => void;
  setPartyMode: (on: boolean) => void;
  setTouchDpad: (on: boolean) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  markBriefed: (stageId: number) => void;
  completeTutorial: () => void;
  /** Erases the roster, grades and records; keeps sound and calibration settings. */
  resetSave: () => void;
}

export const initialSave: SaveData = {
  roster: emptyRoster(),
  cupTrophies: {},
  endlessBestStreak: 0,
  endlessBestBpm: 0,
  audioOffsetMs: 0,
  pureEarMode: false,
  unlockAllPartyMode: false,
  touchDpad: false,
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
  briefedStages: [],
  tutorialDone: false,
};

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function clampOffset(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(CALIBRATION_LIMIT_MS, Math.max(-CALIBRATION_LIMIT_MS, Math.round(value)))
    : 0;
}

const TROPHIES: readonly CupTrophy[] = ['bronze', 'silver', 'gold'];

export function sanitizeTrophies(raw: unknown): CupTrophies {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const trophies: CupTrophies = {};
  for (const id of CUP_IDS) {
    const trophy = saved[id];
    if (TROPHIES.includes(trophy as CupTrophy)) trophies[id] = trophy as CupTrophy;
  }
  return trophies;
}

/** Valid League stage ids, deduplicated and sorted. */
export function sanitizeStageIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const valid = value.filter((id): id is number => Number.isInteger(id) && id >= 1 && id <= STAGE_COUNT);
  return [...new Set(valid)].sort((a, b) => a - b);
}

const GRADES: readonly StageGrade[] = ['try_again', 'ok', 'superb', 'perfect'];

function ids(value: unknown): JosistaId[] {
  return Array.isArray(value) ? [...new Set(value.filter(isJosistaId))] : [];
}

/** Repairs a stored roster so the draft rules always hold (Captain active, ≤ 4 active, all recruited). */
export function sanitizeRoster(raw: unknown): Roster {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<Roster>;
  const starterId = isJosistaId(saved.starterId) ? saved.starterId : null;
  if (!starterId) return emptyRoster();
  const unlockedIds = ids(saved.unlockedIds);
  if (!unlockedIds.includes(starterId)) unlockedIds.unshift(starterId);
  let activeSquadIds = ids(saved.activeSquadIds)
    .filter((id) => unlockedIds.includes(id))
    .slice(0, SQUAD_SIZE);
  if (activeSquadIds.length === 0) activeSquadIds = [starterId];
  const captainId =
    isJosistaId(saved.captainId) && activeSquadIds.includes(saved.captainId)
      ? saved.captainId
      : activeSquadIds[0];
  const clearedStages = sanitizeStageIds(saved.clearedStages);
  const stageGrades: Record<number, StageGrade> = {};
  const rawGrades = (saved.stageGrades ?? {}) as Record<string, unknown>;
  for (let id = 1; id <= STAGE_COUNT; id++) {
    const grade = rawGrades[id];
    if (GRADES.includes(grade as StageGrade)) stageGrades[id] = grade as StageGrade;
  }
  return {
    starterId,
    unlockedIds,
    captainId,
    activeSquadIds,
    clearedStages,
    stageGrades,
    homeExhibitionDone: saved.homeExhibitionDone === true,
  };
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialSave,
      chooseStarter: (id) => set({ roster: chooseStarter(emptyRoster(), id) }),
      toggleActive: (id) => set({ roster: toggleActive(get().roster, id) }),
      makeCaptain: (id) => set({ roster: makeCaptain(get().roster, id) }),
      recordStage: (stageId, grade) => {
        const outcome = recordStage(get().roster, stageId, grade);
        set({ roster: outcome.roster });
        return outcome;
      },
      recordCup: (cup, trophy) => {
        const previous = get().cupTrophies[cup];
        const best = betterTrophy(previous, trophy);
        set({ cupTrophies: { ...get().cupTrophies, [cup]: best } });
        return best !== previous;
      },
      recordEndless: (result) => {
        const { endlessBestStreak, endlessBestBpm } = get();
        const best = result.bestStreak > endlessBestStreak || result.bestBpm > endlessBestBpm;
        set({
          endlessBestStreak: Math.max(endlessBestStreak, result.bestStreak),
          endlessBestBpm: Math.max(endlessBestBpm, result.bestBpm),
        });
        return best;
      },
      setAudioOffset: (ms) => set({ audioOffsetMs: clampOffset(ms) }),
      setPureEar: (pureEarMode) => set({ pureEarMode }),
      setPartyMode: (on) => {
        const { roster } = get();
        set({ unlockAllPartyMode: on, roster: on && roster.starterId ? unlockEveryone(roster) : roster });
      },
      setTouchDpad: (touchDpad) => set({ touchDpad }),
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      completeTutorial: () => set({ tutorialDone: true }),
      markBriefed: (stageId) => set({ briefedStages: sanitizeStageIds([...get().briefedStages, stageId]) }),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume, audioOffsetMs, touchDpad } = get();
        set({
          ...initialSave,
          roster: emptyRoster(),
          muted,
          musicVolume,
          effectsVolume,
          audioOffsetMs,
          touchDpad,
        });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): SaveData => ({
        roster: state.roster,
        cupTrophies: state.cupTrophies,
        endlessBestStreak: state.endlessBestStreak,
        endlessBestBpm: state.endlessBestBpm,
        audioOffsetMs: state.audioOffsetMs,
        pureEarMode: state.pureEarMode,
        unlockAllPartyMode: state.unlockAllPartyMode,
        touchDpad: state.touchDpad,
        muted: state.muted,
        musicVolume: state.musicVolume,
        effectsVolume: state.effectsVolume,
        briefedStages: state.briefedStages,
        tutorialDone: state.tutorialDone,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          roster: sanitizeRoster(saved.roster),
          cupTrophies: sanitizeTrophies(saved.cupTrophies),
          endlessBestStreak: count(saved.endlessBestStreak),
          endlessBestBpm: count(saved.endlessBestBpm),
          audioOffsetMs: clampOffset(saved.audioOffsetMs),
          pureEarMode: saved.pureEarMode === true,
          unlockAllPartyMode: saved.unlockAllPartyMode === true,
          touchDpad: saved.touchDpad === true,
          muted: saved.muted === true,
          musicVolume: volumePercent(saved.musicVolume),
          effectsVolume: volumePercent(saved.effectsVolume),
          briefedStages: sanitizeStageIds(saved.briefedStages),
          tutorialDone: saved.tutorialDone === true,
        };
      },
    },
  ),
);
