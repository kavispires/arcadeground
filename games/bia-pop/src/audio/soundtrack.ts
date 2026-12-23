import { loopScore, type Note, type Theme } from '@shared/music/score';
import { HURRY_TIME } from '../engine/constants';
import { STAGES } from '../engine/stages';
import type { HudSnapshot } from '../engine/types';

/** The title theme, one song per Tour stage (by stage code) and the Panic song. */
export type TrackId = 'menu' | 'panic' | (typeof STAGE_CODES)[number];
const STAGE_CODES = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'] as const;

/**
 * Original bubbly chiptune themes, each matching its stage's scenery: sunsets are breezy, temples
 * mysterious, cities bouncy, nights tense and the glacier sparkles. Melody offsets are semitones from
 * `root`; `null` holds the previous note (or rests on a downbeat).
 */
export const THEMES: Record<TrackId, Theme & { major: boolean }> = {
  menu: {
    bpm: 138,
    root: 65,
    wave: 'square',
    program: 80,
    major: true,
    chords: [0, 5, 9, 7],
    question: [12, null, 7, 9, 12, 14, 12, null],
    answer: [9, 7, 4, 7, 5, 4, 2, null],
  },
  // Open Sky (sunset)
  '01': {
    bpm: 126,
    root: 62,
    wave: 'triangle',
    program: 73,
    major: true,
    chords: [0, 9, 5, 7],
    question: [0, 4, 7, null, 9, 7, 4, null],
    answer: [2, 4, 5, 7, 4, null, 0, null],
  },
  // Floating Pillar (temple)
  '02': {
    bpm: 112,
    root: 62,
    wave: 'sine',
    program: 108,
    major: false,
    chords: [0, 8, 3, 10],
    question: [0, 3, 7, null, 8, 7, 3, null],
    answer: [5, 3, 2, null, 0, 2, 3, null],
  },
  // Glass Ceiling (city)
  '03': {
    bpm: 144,
    root: 60,
    wave: 'square',
    program: 81,
    major: true,
    chords: [0, 7, 9, 5],
    question: [7, 7, 9, 7, 12, null, 11, null],
    answer: [9, 9, 7, 4, 5, 4, 2, null],
  },
  // Ladder Split (temple)
  '04': {
    bpm: 120,
    root: 64,
    wave: 'triangle',
    program: 13,
    major: true,
    chords: [0, 5, 0, 7],
    question: [0, 2, 4, 7, 4, 2, 0, null],
    answer: [7, 9, 12, 9, 7, 4, 7, null],
  },
  // Hidden Walls (night)
  '05': {
    bpm: 118,
    root: 61,
    wave: 'square',
    program: 11,
    major: false,
    chords: [0, 8, 5, 7],
    question: [0, null, 3, 5, 7, null, 5, 3],
    answer: [10, null, 8, 7, 3, null, 0, null],
  },
  // Hex Storm (night)
  '06': {
    bpm: 150,
    root: 59,
    wave: 'sawtooth',
    program: 81,
    major: false,
    chords: [0, 10, 8, 7],
    question: [0, 7, 12, 7, 10, 7, 8, 7],
    answer: [3, 5, 7, null, 5, 3, 2, null],
  },
  // Frozen Lake (glacier)
  '07': {
    bpm: 104,
    root: 67,
    wave: 'sine',
    program: 9,
    major: true,
    chords: [0, 4, 9, 5],
    question: [12, 11, 7, null, 4, 7, 11, null],
    answer: [9, 7, 4, null, 2, 4, 0, null],
  },
  // Dynamite Trap (city)
  '08': {
    bpm: 156,
    root: 57,
    wave: 'square',
    program: 80,
    major: false,
    chords: [0, 0, 8, 7],
    question: [0, 0, 3, 0, 5, 0, 6, 7],
    answer: [7, null, 6, 5, 3, null, 0, null],
  },
  // Scaffolds (sunset)
  '09': {
    bpm: 130,
    root: 64,
    wave: 'triangle',
    program: 105,
    major: true,
    chords: [0, 7, 5, 7],
    question: [4, 5, 7, null, 7, 9, 7, 5],
    answer: [4, null, 2, null, 0, 2, 4, null],
  },
  // Grand Finale (temple)
  '10': {
    bpm: 160,
    root: 60,
    wave: 'sawtooth',
    program: 81,
    major: true,
    chords: [0, 5, 7, 9],
    question: [0, 4, 7, 12, 16, null, 14, 12],
    answer: [11, 12, 14, null, 7, null, 12, null],
  },
  panic: {
    bpm: 168,
    root: 62,
    wave: 'square',
    program: 80,
    major: false,
    chords: [0, 8, 10, 7],
    question: [12, 10, 7, 10, 12, null, 15, 12],
    answer: [10, 7, 5, 3, 5, null, 7, null],
  },
};

export const TRACK_IDS = Object.keys(THEMES) as TrackId[];

/** The song for a Tour stage, by its index in `STAGES`. */
/** Music speed when the Tour clock runs low; the song speeds up while the stage is still on. */
export const HURRY_RATE = 1.25;

export function musicRate(hud: HudSnapshot | null): number {
  if (hud?.mode !== 'tour' || hud.timeRemaining > HURRY_TIME) return 1;
  return hud.phase === 'playing' || hud.phase === 'player_hit' || hud.phase === 'paused' ? HURRY_RATE : 1;
}

export function stageTrack(index: number): TrackId {
  return STAGES[index].code as TrackId;
}

/** One sixteen-bar loop per track, shared by browser playback and MIDI export. */
export function scoreFor(id: TrackId): Note[] {
  return loopScore(THEMES[id], THEMES[id].major);
}
