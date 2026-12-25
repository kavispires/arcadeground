import { loopScore, type Note, type Theme } from '@shared/music/score';
import type { HudSnapshot } from '../engine/types';
import { rageTempo } from '../renderer/rageEffects';

/** Title, overworld, the regular boss loop, the Chaos Castle finale and the victory fanfare. */
export type SongId = 'menu' | 'overworld' | 'boss' | 'castle' | 'victory';

/**
 * Original 16-bit loops. Melody offsets are semitones from `root`; `null` holds the previous note (or
 * rests on a downbeat). None of these quote an existing song.
 */
export const THEMES: Record<SongId, Theme & { major: boolean }> = {
  menu: {
    bpm: 140,
    root: 62,
    wave: 'square',
    program: 80,
    major: false,
    chords: [0, 8, 3, 10],
    question: [0, 7, 3, 7, 10, null, 8, 7],
    answer: [5, 3, 2, 3, 0, null, null, 7],
  },
  overworld: {
    bpm: 126,
    root: 65,
    wave: 'triangle',
    program: 73,
    major: true,
    chords: [0, 5, 2, 7],
    question: [0, null, 4, 5, 7, 9, 7, null],
    answer: [5, 4, 2, 4, 0, null, 2, null],
  },
  boss: {
    bpm: 150,
    root: 57,
    wave: 'sawtooth',
    program: 30,
    major: false,
    chords: [0, 1, 0, 7],
    question: [0, 0, 3, 0, 6, null, 5, 3],
    answer: [7, 6, 3, 1, 0, null, 1, null],
  },
  castle: {
    bpm: 144,
    root: 55,
    wave: 'sawtooth',
    program: 19,
    major: false,
    chords: [0, 8, 6, 7],
    question: [12, 11, 7, 8, 3, null, 2, 0],
    answer: [6, 7, 8, 11, 12, null, 7, null],
  },
  victory: {
    bpm: 132,
    root: 67,
    wave: 'square',
    program: 61,
    major: true,
    chords: [0, 5, 7, 0],
    question: [0, 4, 7, 12, null, 11, 12, null],
    answer: [9, 7, 9, 11, 12, null, null, null],
  },
};

export const SONG_IDS = Object.keys(THEMES) as SongId[];

/** The boss song for a fight. */
export function battleSong(isFinal: boolean): SongId {
  return isFinal ? 'castle' : 'boss';
}

/** Music tempo follows the boss's rage (spec §6): 1.0 → 1.12 → 1.25, or 1.0 → 1.32 for the castle boss. */
export function musicRate(hud: HudSnapshot | null): number {
  if (
    !hud ||
    hud.phase === 'won' ||
    hud.phase === 'lost' ||
    hud.phase === 'intro' ||
    hud.phase === 'boss_down'
  )
    return 1;
  // A Star speeds the music up, classic-style.
  return rageTempo(hud.bossPhase, hud.isFinal) * (hud.starTime > 0 ? 1.15 : 1);
}

export function scoreFor(id: SongId): Note[] {
  return loopScore(THEMES[id], THEMES[id].major);
}
