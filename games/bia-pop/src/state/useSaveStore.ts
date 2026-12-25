import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { GameMode, GameSpeed } from '../engine/types';
import { BIA_SKINS, type BiaSkin } from '../renderer/biaSprite';

export const STORAGE_KEY = 'bia-pop:v1';
/** Saves from when the game was called Pop Rush; read once if there is no Bia Pop! save yet. */
export const LEGACY_STORAGE_KEY = 'pop-rush:v1';

export interface SaveData {
  highScores: Record<GameMode, number>;
  bestPanicLevel: number;
  /** Highest Tour stage index the player has reached (and can start from). */
  furthestStage: number;
  toursCompleted: number;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
  /** Bia's outfit, picked on the title screen. */
  skin: BiaSkin;
  /** Settings: how fast the game runs. */
  speed: GameSpeed;
}

interface SaveStore extends SaveData {
  recordRun: (mode: GameMode, score: number, panicLevel?: number) => boolean;
  reachStage: (index: number) => void;
  completeTour: () => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  setSkin: (skin: BiaSkin) => void;
  setSpeed: (speed: GameSpeed) => void;
  /** Erases scores and unlocked stages; keeps sound settings, speed and Bia's outfit. */
  resetSave: () => void;
}

export const initialSave: SaveData = {
  highScores: { tour: 0, panic: 0 },
  bestPanicLevel: 0,
  furthestStage: 0,
  toursCompleted: 0,
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
  skin: 'dress',
  speed: 'normal',
};

const SPEEDS: readonly GameSpeed[] = ['slow', 'normal', 'fast'];

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialSave,
      /** Saves a finished run; returns true for a new high score. */
      recordRun: (mode, score, panicLevel) => {
        const { highScores, bestPanicLevel } = get();
        const isRecord = score > highScores[mode];
        set({
          highScores: isRecord ? { ...highScores, [mode]: score } : highScores,
          bestPanicLevel: mode === 'panic' ? Math.max(bestPanicLevel, panicLevel ?? 0) : bestPanicLevel,
        });
        return isRecord;
      },
      reachStage: (index) => set((state) => ({ furthestStage: Math.max(state.furthestStage, index) })),
      completeTour: () => set((state) => ({ toursCompleted: state.toursCompleted + 1 })),
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      setSkin: (skin) => set({ skin }),
      setSpeed: (speed) => set({ speed }),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume, skin, speed } = get();
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        set({ ...initialSave, muted, musicVolume, effectsVolume, skin, speed });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => ({
        getItem: (name) => localStorage.getItem(name) ?? localStorage.getItem(LEGACY_STORAGE_KEY),
        setItem: (name, value) => localStorage.setItem(name, value),
        removeItem: (name) => localStorage.removeItem(name),
      })),
      partialize: ({
        highScores,
        bestPanicLevel,
        furthestStage,
        toursCompleted,
        muted,
        musicVolume,
        effectsVolume,
        skin,
        speed,
      }) => ({
        highScores,
        bestPanicLevel,
        furthestStage,
        toursCompleted,
        muted,
        musicVolume,
        effectsVolume,
        skin,
        speed,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          ...saved,
          musicVolume: volumePercent(saved.musicVolume),
          effectsVolume: volumePercent(saved.effectsVolume),
          skin: BIA_SKINS.includes(saved.skin as BiaSkin) ? (saved.skin as BiaSkin) : 'dress',
          speed: SPEEDS.includes(saved.speed as GameSpeed) ? (saved.speed as GameSpeed) : 'normal',
        };
      },
    },
  ),
);
