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
  musicVolume: number;
  effectsVolume: number;
  exaggeratedBlood: boolean;
  /** Three quick taps of a button fire that button's special, no motion needed. */
  easySpecials: boolean;
}

export type VolumeChannel = 'musicVolume' | 'effectsVolume';

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 100;
}

interface SaveStore extends SaveData {
  choosePlayer: (id: FighterId) => void;
  /** Adds a recruit; returns true when they were not unlocked before. */
  unlock: (id: FighterId) => boolean;
  defeatBoss: () => void;
  setPartyMode: (on: boolean) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  setExaggeratedBlood: (on: boolean) => void;
  setEasySpecials: (on: boolean) => void;
  resetSave: () => void;
}

export const initialSave: SaveData = {
  playerId: null,
  unlockedIds: [],
  bossDefeated: false,
  arcadeClears: 0,
  unlockAllPartyMode: false,
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
  exaggeratedBlood: false,
  easySpecials: false,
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
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      setExaggeratedBlood: (on) => set({ exaggeratedBlood: on }),
      setEasySpecials: (on) => set({ easySpecials: on }),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume, exaggeratedBlood, easySpecials } = get();
        set({ ...initialSave, muted, musicVolume, effectsVolume, exaggeratedBlood, easySpecials });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({
        playerId,
        unlockedIds,
        bossDefeated,
        arcadeClears,
        unlockAllPartyMode,
        muted,
        musicVolume,
        effectsVolume,
        exaggeratedBlood,
        easySpecials,
      }) => ({
        playerId,
        unlockedIds,
        bossDefeated,
        arcadeClears,
        unlockAllPartyMode,
        muted,
        musicVolume,
        effectsVolume,
        exaggeratedBlood,
        easySpecials,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          ...saved,
          playerId: isFighterId(saved.playerId) ? saved.playerId : null,
          unlockedIds: Array.isArray(saved.unlockedIds) ? saved.unlockedIds.filter(isFighterId) : [],
          musicVolume: volumePercent(saved.musicVolume),
          effectsVolume: volumePercent(saved.effectsVolume),
          exaggeratedBlood: saved.exaggeratedBlood === true,
          easySpecials: saved.easySpecials === true,
        };
      },
    },
  ),
);
