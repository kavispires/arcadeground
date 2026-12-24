import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ARENA_IDS } from '../engine/arenas';
import { STAGE_COUNT } from '../engine/campaign';
import { CHARACTER_IDS } from '../engine/characters';
import type { ArenaLayoutKind, ArenaTheme, CpuDifficulty, FriendId, GameMode } from '../engine/types';

export const STORAGE_KEY = 'kabum:v1';

/** The Match Setup choices, remembered between visits. `cpuPicks` null = random rival. */
export interface MatchSetup {
  mode: GameMode;
  arena: ArenaTheme;
  /** Boxes Only once that arena's boxes stage is cleared. */
  layout: ArenaLayoutKind;
  cpuCount: 1 | 2 | 3;
  cpuPicks: (FriendId | null)[];
  cpuDifficulty: CpuDifficulty;
  trophiesToWin: 1 | 3 | 5;
  roundSeconds: 90 | 120 | 180;
  equalStats: boolean;
}

export interface SaveStats {
  matchesPlayed: number;
  battleWins: number;
  coinRushWins: number;
  bestCoins: Record<ArenaTheme, number>;
}

/** Campaign progress; free-play unlocks are derived from it (see `engine/campaign.ts`). */
export interface CampaignSave {
  /** Who the player is (asked on first launch); null until chosen. */
  playerId: FriendId | null;
  /** Who the player last chose to fight as from stage 2 on; null means the starting character. */
  fighter: FriendId | null;
  /** Stages cleared in a row (0–16); the boss is the last. */
  cleared: number;
  /** Arenas started in the Campaign (free play offers them). */
  playedArenas: ArenaTheme[];
  /** Debug builds only: treat everything as unlocked. */
  unlockAll: boolean;
}

export interface SaveData {
  campaign: CampaignSave;
  preferredCharacter: FriendId;
  setup: MatchSetup;
  stats: SaveStats;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
}

interface SaveStore extends SaveData {
  /** First launch: "Who are you?". Also makes them the free-play pick. */
  setPlayer: (id: FriendId) => void;
  setFighter: (id: FriendId) => void;
  /** Records a stage win; returns true the first time it is cleared. */
  clearStage: (stage: number) => boolean;
  markArenaPlayed: (arena: ArenaTheme) => void;
  setUnlockAll: (on: boolean) => void;
  setPreferredCharacter: (id: FriendId) => void;
  setSetup: (setup: MatchSetup) => void;
  /** Records a finished match; returns true when a Coin Rush total is the arena's new best. */
  recordMatch: (result: { mode: GameMode; arena: ArenaTheme; won: boolean; coins: number }) => boolean;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  /** Erases campaign progress, stats, picks and setup; keeps sound settings. */
  resetSave: () => void;
}

export const DEFAULT_SETUP: MatchSetup = {
  mode: 'battle',
  arena: 'courtyard',
  layout: 'classic',
  cpuCount: 3,
  cpuPicks: [null, null, null],
  cpuDifficulty: 'normal',
  trophiesToWin: 3,
  roundSeconds: 120,
  equalStats: false,
};

const emptyBest = (): Record<ArenaTheme, number> =>
  Object.fromEntries(ARENA_IDS.map((id) => [id, 0])) as Record<ArenaTheme, number>;

export const initialCampaign: CampaignSave = {
  playerId: null,
  fighter: null,
  cleared: 0,
  playedArenas: [],
  unlockAll: false,
};

export const initialSave: SaveData = {
  campaign: initialCampaign,
  preferredCharacter: 'kavis',
  setup: DEFAULT_SETUP,
  stats: { matchesPlayed: 0, battleWins: 0, coinRushWins: 0, bestCoins: emptyBest() },
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
};

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function oneOf<T>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

/** Fills every missing or invalid field from the defaults so older or hand-edited saves still load. */
export function sanitizeSetup(raw: unknown): MatchSetup {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<MatchSetup>;
  const picks = Array.isArray(saved.cpuPicks) ? saved.cpuPicks : [];
  return {
    mode: oneOf(saved.mode, ['battle', 'coin_rush'] as const, DEFAULT_SETUP.mode),
    arena: oneOf(saved.arena, ARENA_IDS, DEFAULT_SETUP.arena),
    layout: oneOf(saved.layout, ['classic', 'boxes'] as const, DEFAULT_SETUP.layout),
    cpuCount: oneOf(saved.cpuCount, [1, 2, 3] as const, DEFAULT_SETUP.cpuCount),
    cpuPicks: [0, 1, 2].map((index) => oneOf(picks[index], CHARACTER_IDS, null)),
    cpuDifficulty: oneOf(
      saved.cpuDifficulty,
      ['easy', 'normal', 'hard'] as const,
      DEFAULT_SETUP.cpuDifficulty,
    ),
    trophiesToWin: oneOf(saved.trophiesToWin, [1, 3, 5] as const, DEFAULT_SETUP.trophiesToWin),
    roundSeconds: oneOf(saved.roundSeconds, [90, 120, 180] as const, DEFAULT_SETUP.roundSeconds),
    equalStats: saved.equalStats === true,
  };
}

export function sanitizeCampaign(raw: unknown): CampaignSave {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<CampaignSave>;
  const arenas = Array.isArray(saved.playedArenas) ? saved.playedArenas : [];
  return {
    playerId: oneOf(saved.playerId, CHARACTER_IDS, null),
    fighter: oneOf(saved.fighter, CHARACTER_IDS, null),
    cleared: Math.min(count(saved.cleared), STAGE_COUNT),
    playedArenas: ARENA_IDS.filter((id) => arenas.includes(id)),
    unlockAll: saved.unlockAll === true,
  };
}

function sanitizeStats(raw: unknown): SaveStats {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<SaveStats>;
  const best = emptyBest();
  for (const id of ARENA_IDS) best[id] = count(saved.bestCoins?.[id]);
  return {
    matchesPlayed: count(saved.matchesPlayed),
    battleWins: count(saved.battleWins),
    coinRushWins: count(saved.coinRushWins),
    bestCoins: best,
  };
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialSave,
      setPlayer: (playerId) =>
        set({ campaign: { ...get().campaign, playerId, fighter: null }, preferredCharacter: playerId }),
      setFighter: (fighter) => set({ campaign: { ...get().campaign, fighter } }),
      clearStage: (stage) => {
        const { campaign } = get();
        if (stage !== campaign.cleared + 1) return false;
        set({ campaign: { ...campaign, cleared: stage } });
        return true;
      },
      markArenaPlayed: (arena) => {
        const { campaign } = get();
        if (campaign.playedArenas.includes(arena)) return;
        const playedArenas = ARENA_IDS.filter((id) => id === arena || campaign.playedArenas.includes(id));
        set({ campaign: { ...campaign, playedArenas } });
      },
      setUnlockAll: (unlockAll) => set({ campaign: { ...get().campaign, unlockAll } }),
      setPreferredCharacter: (preferredCharacter) => set({ preferredCharacter }),
      setSetup: (setup) => set({ setup: sanitizeSetup(setup) }),
      recordMatch: ({ mode, arena, won, coins }) => {
        const { stats } = get();
        const record = mode === 'coin_rush' && coins > stats.bestCoins[arena];
        set({
          stats: {
            matchesPlayed: stats.matchesPlayed + 1,
            battleWins: stats.battleWins + (mode === 'battle' && won ? 1 : 0),
            coinRushWins: stats.coinRushWins + (mode === 'coin_rush' && won ? 1 : 0),
            bestCoins: record ? { ...stats.bestCoins, [arena]: coins } : stats.bestCoins,
          },
        });
        return record;
      },
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume } = get();
        set({ ...initialSave, muted, musicVolume, effectsVolume });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ campaign, preferredCharacter, setup, stats, muted, musicVolume, effectsVolume }) => ({
        campaign,
        preferredCharacter,
        setup,
        stats,
        muted,
        musicVolume,
        effectsVolume,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          campaign: sanitizeCampaign(saved.campaign),
          preferredCharacter: oneOf(saved.preferredCharacter, CHARACTER_IDS, initialSave.preferredCharacter),
          setup: sanitizeSetup(saved.setup),
          stats: sanitizeStats(saved.stats),
          muted: saved.muted === true,
          musicVolume: volumePercent(saved.musicVolume),
          effectsVolume: volumePercent(saved.effectsVolume),
        };
      },
    },
  ),
);
