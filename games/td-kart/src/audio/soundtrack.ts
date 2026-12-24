import { loopScore, type Note, type Theme } from '@shared/music/score';
import type { HudSnapshot, TrackTheme } from '../engine/types';

/**
 * The title song, one song per course theme, the boss showdown, the Super Brigadeiro rush and the podium
 * fanfare.
 */
export type SongId = 'menu' | TrackTheme | 'boss' | 'brigadeiro' | 'podium';

/**
 * Original 16-bit racing loops. Melody offsets are semitones from `root`; `null` holds the previous note
 * (or rests on a downbeat). None of these quote an existing song.
 */
export const THEMES: Record<SongId, Theme & { major: boolean }> = {
  menu: {
    bpm: 144,
    root: 64,
    wave: 'square',
    program: 80,
    major: true,
    chords: [0, 5, 9, 7],
    question: [0, 4, 7, 12, 11, null, 7, 4],
    answer: [5, 7, 9, 7, 4, null, 2, null],
  },
  pitch: {
    bpm: 152,
    root: 62,
    wave: 'square',
    program: 81,
    major: true,
    chords: [0, 7, 5, 7],
    question: [7, null, 4, 7, 9, 7, 4, 2],
    answer: [0, 2, 4, 7, 4, null, 0, null],
  },
  garden: {
    bpm: 138,
    root: 65,
    wave: 'triangle',
    program: 73,
    major: true,
    chords: [0, 9, 5, 7],
    question: [4, 5, 7, null, 9, 7, 5, 4],
    answer: [2, null, 4, 2, 0, null, null, 7],
  },
  cafe: {
    bpm: 132,
    root: 60,
    wave: 'square',
    program: 65,
    major: true,
    chords: [0, 9, 2, 7],
    question: [0, 3, 4, 7, null, 9, 7, 4],
    answer: [2, null, 3, 4, 0, null, 9, null],
  },
  circuit: {
    bpm: 160,
    root: 57,
    wave: 'sawtooth',
    program: 81,
    major: false,
    chords: [0, 8, 3, 10],
    question: [0, 12, 0, 10, 0, 7, 8, 10],
    answer: [12, null, 10, 8, 7, null, 3, null],
  },
  storm: {
    bpm: 164,
    root: 59,
    wave: 'sawtooth',
    program: 30,
    major: false,
    chords: [0, 3, 10, 8],
    question: [0, 0, 3, 5, 7, null, 6, 5],
    answer: [3, null, 0, 3, 10, null, 0, null],
  },
  keep: {
    bpm: 140,
    root: 62,
    wave: 'square',
    program: 72,
    major: false,
    chords: [0, 8, 10, 7],
    question: [0, 2, 3, 7, 5, 3, 2, null],
    answer: [3, 5, 7, 10, 8, null, 7, null],
  },
  frost: {
    bpm: 136,
    root: 67,
    wave: 'triangle',
    program: 9,
    major: true,
    chords: [0, 4, 9, 5],
    question: [12, 11, 7, null, 4, 7, 11, null],
    answer: [9, 7, 4, 2, 4, null, null, null],
  },
  rift: {
    bpm: 148,
    root: 58,
    wave: 'triangle',
    program: 89,
    major: false,
    chords: [0, 10, 8, 5],
    question: [0, 7, 10, 7, 12, null, 10, 7],
    answer: [8, null, 7, 5, 3, null, 0, null],
  },
  cinder: {
    bpm: 168,
    root: 55,
    wave: 'sawtooth',
    program: 30,
    major: false,
    chords: [0, 1, 8, 7],
    question: [0, 1, 0, 7, 6, null, 3, 1],
    answer: [0, null, 12, 10, 8, 7, 1, null],
  },
  prism: {
    bpm: 156,
    root: 66,
    wave: 'square',
    program: 80,
    major: true,
    chords: [0, 5, 7, 9],
    question: [0, 7, 12, 16, 14, 12, 7, null],
    answer: [9, 11, 12, 11, 7, null, 4, null],
  },
  boss: {
    bpm: 172,
    root: 56,
    wave: 'sawtooth',
    program: 30,
    major: false,
    chords: [0, 6, 1, 7],
    question: [0, 3, 6, 3, 7, null, 6, 1],
    answer: [12, 10, 7, 6, 1, 0, 1, null],
  },
  /** Frenetic sugar rush while the player's Super Brigadeiro lasts. */
  brigadeiro: {
    bpm: 208,
    root: 67,
    wave: 'square',
    program: 80,
    major: true,
    chords: [0, 5, 7, 5],
    question: [0, 4, 7, 12, 7, 4, 7, 12],
    answer: [14, 12, 11, 12, 16, 14, 12, 7],
  },
  podium: {
    bpm: 128,
    root: 64,
    wave: 'square',
    program: 61,
    major: true,
    chords: [0, 5, 7, 0],
    question: [0, null, 4, 7, 12, null, 7, null],
    answer: [9, 7, 5, 4, 0, null, null, null],
  },
};

export const SONG_IDS = Object.keys(THEMES) as SongId[];

/** The final lap plays the course song faster, arcade-style. */
export const FINAL_LAP_RATE = 1.12;

/** Racing while the player's Super Brigadeiro lasts: its song replaces the course song. */
export function brigadeiroRush(hud: HudSnapshot | null): boolean {
  return !!hud && hud.star && !hud.finished && (hud.phase === 'racing' || hud.phase === 'finishing');
}

export function musicRate(hud: HudSnapshot | null): number {
  if (!hud || hud.finished || brigadeiroRush(hud)) return 1;
  return (hud.phase === 'racing' || hud.phase === 'finishing') && hud.lap >= hud.laps ? FINAL_LAP_RATE : 1;
}

export function scoreFor(id: SongId): Note[] {
  return loopScore(THEMES[id], THEMES[id].major);
}
