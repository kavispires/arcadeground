import { loopScore, type Note, type Theme } from '@shared/music/score';
import type { ArenaTheme, HudSnapshot } from '../engine/types';

/** The title theme, one song per arena and the Campaign boss fight. */
export type TrackId = 'menu' | ArenaTheme | 'boss';

/**
 * Original 16-bit party-game loops: a bouncy title march, a sunny courtyard romp, a driving neon factory
 * groove, a twinkly frost waltz-feel, a mysterious temple chant and a frantic boss variation of it. Melody offsets are semitones from
 * `root`; `null` holds the previous note (or rests on a downbeat).
 */
export const THEMES: Record<TrackId, Theme & { major: boolean }> = {
  menu: {
    bpm: 140,
    root: 64,
    wave: 'square',
    program: 80,
    major: true,
    chords: [0, 7, 9, 5],
    question: [0, 4, 7, 4, 9, null, 7, null],
    answer: [5, 4, 2, 4, 0, null, 7, null],
  },
  courtyard: {
    bpm: 148,
    root: 62,
    wave: 'square',
    program: 81,
    major: true,
    chords: [0, 5, 7, 5],
    question: [7, 9, 7, 4, 2, 4, 7, null],
    answer: [9, 11, 12, 9, 7, null, 4, null],
  },
  factory: {
    bpm: 156,
    root: 57,
    wave: 'sawtooth',
    program: 81,
    major: false,
    chords: [0, 10, 8, 10],
    question: [0, 0, 7, 0, 10, 0, 8, 7],
    answer: [3, null, 5, 7, 5, 3, 0, null],
  },
  frost: {
    bpm: 132,
    root: 67,
    wave: 'triangle',
    program: 9,
    major: true,
    chords: [0, 9, 4, 7],
    question: [12, 7, 4, 7, 11, null, 9, null],
    answer: [7, 4, 2, 4, 0, null, null, null],
  },
  temple: {
    bpm: 136,
    root: 60,
    wave: 'square',
    program: 72,
    major: false,
    chords: [0, 8, 5, 7],
    question: [0, 3, 5, 7, 8, null, 7, 5],
    answer: [3, 2, 0, null, 11, null, 7, null],
  },
  // The temple chant, faster and darker, with every friend's theme crashing into it.
  boss: {
    bpm: 164,
    root: 58,
    wave: 'sawtooth',
    program: 30,
    major: false,
    chords: [0, 8, 1, 7],
    question: [0, 3, 0, 6, 7, null, 6, 3],
    answer: [12, 11, 8, 7, 1, 0, 1, null],
  },
};

export const TRACK_IDS = Object.keys(THEMES) as TrackId[];

/** Sudden Death (HURRY UP!), Fever Time and the Coin Rush tiebreak speed the arena song up. */
export const HURRY_RATE = 1.2;

export function musicRate(hud: HudSnapshot | null): number {
  if (!hud || (!hud.hurryUp && !hud.fever && !hud.tiebreak)) return 1;
  return hud.phase === 'playing' || hud.phase === 'paused' ? HURRY_RATE : 1;
}

/** One sixteen-bar loop per track, shared by browser playback and MIDI export. */
export function scoreFor(id: TrackId): Note[] {
  return loopScore(THEMES[id], THEMES[id].major);
}
