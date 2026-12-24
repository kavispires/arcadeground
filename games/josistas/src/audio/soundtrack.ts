import { DRUM, loopScore, type Note, type Theme } from '@shared/music/score';
import { COUNT_IN_BEATS } from '../engine/constants';
import { CHORDS, MELODY } from '../engine/melody';
import { STAGES } from '../engine/stages';
import { arrangeVerse, countInNotes, kitFor } from './remixer';

/** Menu loops (title, league map, trophy) built on the shared theme engine. */
export type ThemeId = 'menu' | 'map' | 'victory';

/**
 * The title plays Escravos de Jó itself, super fast and an octave up (chipmunk arcade style), looping the
 * whole sung verse once; the "Os es-" pickup closes the loop so it runs straight back into "cra-".
 */
export const MENU_THEME = { bpm: 216, wave: 'square', program: 80, transpose: 12 } as const;
/** The 42 sung beats plus a 2-beat tag whose second beat is the pickup. */
export const MENU_LOOP_BEATS = 44;

function menuScore(): Note[] {
  const notes: Note[] = [];
  for (const note of MELODY) {
    notes.push({
      beat: note.beat < 0 ? note.beat + MENU_LOOP_BEATS : note.beat,
      duration: note.duration * 0.85,
      pitch: note.pitch + MENU_THEME.transpose,
      voice: 'lead',
      velocity: 100,
    });
  }
  for (const chord of CHORDS) {
    if (chord.beat >= MENU_LOOP_BEATS) continue;
    const third = chord.quality === 'minor' ? 3 : 4;
    const tones = chord.quality === 'dom7' ? [third, 7, 10] : [third, 7, 12];
    for (let i = 0; i < chord.beats; i++) {
      const b = chord.beat + i;
      notes.push({ beat: b, duration: 0.4, pitch: 48 + chord.root, voice: 'bass', velocity: 90 });
      for (const tone of tones)
        notes.push({
          beat: b + 0.5,
          duration: 0.2,
          pitch: 72 + chord.root + tone,
          voice: 'harmony',
          velocity: 50,
        });
    }
  }
  for (let b = 0; b < MENU_LOOP_BEATS; b++) {
    notes.push({
      beat: b,
      duration: 0.1,
      pitch: b % 2 === 0 ? DRUM.kick : DRUM.snare,
      voice: 'drums',
      velocity: 80,
    });
    notes.push({ beat: b + 0.5, duration: 0.05, pitch: DRUM.hat, voice: 'drums', velocity: 45 });
  }
  return notes.sort((a, b) => a.beat - b.beat);
}

/**
 * Original loops: a laid-back bracket groove for the League map and a brassy trophy fanfare. Melody
 * offsets are semitones from `root`; `null` holds the previous note.
 */
export const THEMES: Record<Exclude<ThemeId, 'menu'>, Theme & { major: boolean }> = {
  map: {
    bpm: 100,
    root: 65,
    wave: 'triangle',
    program: 11,
    major: true,
    chords: [0, 9, 2, 7],
    question: [4, null, 7, 9, 7, null, 4, 2],
    answer: [0, 2, 4, null, 7, null, 0, null],
  },
  victory: {
    bpm: 128,
    root: 60,
    wave: 'sawtooth',
    program: 61,
    major: true,
    chords: [0, 5, 0, 7],
    question: [0, 0, 4, 7, 12, null, 7, null],
    answer: [9, 7, 5, 4, 0, null, 12, null],
  },
};

export const THEME_IDS: ThemeId[] = ['menu', 'map', 'victory'];

export function themeScore(id: ThemeId): Note[] {
  return id === 'menu' ? menuScore() : loopScore(THEMES[id], THEMES[id].major);
}

/** Tempo, lead wave, exported lead program and loop length of a menu loop. */
export function themeSettings(id: ThemeId): {
  bpm: number;
  wave: OscillatorType;
  program: number;
  loopBeats?: number;
} {
  return id === 'menu' ? { ...MENU_THEME, loopBeats: MENU_LOOP_BEATS } : THEMES[id];
}

/** Exported soundtrack: the three menu loops plus every stage's first remixed verse. */
export type TrackId = ThemeId | `stage-${number}`;
export const TRACK_IDS: TrackId[] = [...THEME_IDS, ...STAGES.map((s) => `stage-${s.id}` as const)];

/** Count-in plus the stage's opening verse, from beat 0 (MIDI export at the stage's opening BPM). */
export function stageScore(stageId: number): { notes: Note[]; bpm: number; program: number } {
  const stage = STAGES[stageId - 1];
  const first = stage.verses[0];
  const style = first.style ?? stage.style;
  const verse = arrangeVerse({
    style,
    transpose: first.transpose ?? stage.transpose,
    minor: first.minor ?? stage.minor,
    modifier: first.modifier,
    swing: stage.swing,
    cheerOnZa: stage.cheerOnZa,
  });
  const notes: Note[] = [
    ...countInNotes(),
    ...verse.map((n) => ({ ...n, beat: n.beat + COUNT_IN_BEATS })),
  ].map(({ beat, duration, pitch, voice, velocity }) => ({ beat, duration, pitch, voice, velocity }));
  return { notes, bpm: first.bpm, program: kitFor(style).program };
}
