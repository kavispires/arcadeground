import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { FIGHTER_IDS, isFighterId } from '../engine/fighters';
import type { FighterId } from '../engine/types';

export const STORAGE_KEY = 'td-fight:v1';

export interface SaveData {
  playerId: FighterId | null;
  unlockedIds: FighterId[];
  bossDefeated: boolean;
  arcadeClears: number;
  unlockAllPartyMode: boolean;
  muted: boolean;
}

interface SaveStore extends SaveData {
  choosePlayer: (id: FighterId) => void;
  /** Adds a recruit; returns true when they were not unlocked before. */
  unlock: (id: FighterId) => boolean;
  defeatBoss: () => void;
  setPartyMode: (on: boolean) => void;
  toggleMute: () => void;
  resetSave: () => void;
}

export const initialSave: SaveData = {
  playerId: null,
  unlockedIds: [],
  bossDefeated: false,
  arcadeClears: 0,
  unlockAllPartyMode: false,
  muted: false,
};

/** Fighters selectable right now (everyone in Unlock All mode). */
export function availableFighters(save: Pick<SaveData, 'unlockedIds' | 'unlockAllPartyMode'>): FighterId[] {
  if (save.unlockAllPartyMode) return [...FIGHTER_IDS];
  return FIGHTER_IDS.filter((id) => save.unlockedIds.includes(id));
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialSave,
      choosePlayer: (id) => set({ playerId: id, unlockedIds: [id] }),
      unlock: (id) => {
        if (get().unlockedIds.includes(id)) return false;
        set((state) => ({ unlockedIds: [...state.unlockedIds, id] }));
        return true;
      },
      defeatBoss: () => set((state) => ({ bossDefeated: true, arcadeClears: state.arcadeClears + 1 })),
      setPartyMode: (on) => set({ unlockAllPartyMode: on }),
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      resetSave: () => set({ ...initialSave, muted: get().muted }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ playerId, unlockedIds, bossDefeated, arcadeClears, unlockAllPartyMode, muted }) => ({
        playerId,
        unlockedIds,
        bossDefeated,
        arcadeClears,
        unlockAllPartyMode,
        muted,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          ...saved,
          playerId: isFighterId(saved.playerId) ? saved.playerId : null,
          unlockedIds: Array.isArray(saved.unlockedIds) ? saved.unlockedIds.filter(isFighterId) : [],
        };
      },
    },
  ),
);
