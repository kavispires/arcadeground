import { DRUM, LOOP_BEATS, loopScore, type Note, type Theme, type Voice } from '@shared/music/score';
import type { StageId } from '../engine/types';

export { DRUM, LOOP_BEATS, type Note, type Voice };
export type TrackId = StageId | 'menu';

export const THEMES: Record<TrackId, Theme> = {
  menu: {
    bpm: 156,
    root: 52,
    wave: 'sawtooth',
    program: 30,
    chords: [0, 0, 3, 5],
    question: [0, 0, 7, 0, 3, 0, 5, null],
    answer: [0, 0, 10, 7, 6, 5, 3, null],
  },
  backyard: {
    bpm: 162,
    root: 62,
    wave: 'triangle',
    program: 12,
    chords: [0, 5, 0, 7],
    question: [7, null, 4, 7, 9, 12, null, 9],
    answer: [4, 2, null, 4, 7, 4, 2, null],
  },
  rooftop: {
    bpm: 176,
    root: 57,
    wave: 'square',
    program: 80,
    chords: [0, 8, 3, 10],
    question: [12, 7, null, 12, 15, 14, 12, null],
    answer: [3, 5, 7, null, 10, null, 7, 5],
  },
  boardwalk: {
    bpm: 160,
    root: 64,
    wave: 'sine',
    program: 13,
    chords: [0, 9, 5, 7],
    question: [4, 7, 11, null, 9, null, 7, 4],
    answer: [2, 4, 7, 9, null, 7, 11, null],
  },
  downtown: {
    bpm: 170,
    root: 58,
    wave: 'sawtooth',
    program: 81,
    chords: [0, 3, 5, 10],
    question: [0, 0, 3, null, 6, 5, null, 3],
    answer: [12, null, 10, 7, 5, null, 3, 7],
  },
  cosmic: {
    bpm: 188,
    root: 55,
    wave: 'sawtooth',
    program: 88,
    chords: [0, 1, 6, 8],
    question: [0, 1, 6, 7, 12, 7, 6, 1],
    answer: [15, 14, 12, null, 7, 6, 3, 1],
  },
  canopy: {
    bpm: 168,
    root: 60,
    wave: 'triangle',
    program: 11,
    chords: [0, 10, 5, 7],
    question: [0, null, 3, 5, 7, null, 10, 7],
    answer: [12, 10, null, 7, 5, 3, 5, null],
  },
  flaviane: {
    bpm: 172,
    root: 65,
    wave: 'triangle',
    program: 4,
    chords: [0, 9, 2, 7],
    question: [4, 7, 9, null, 12, 11, 7, 9],
    answer: [5, null, 4, 2, 4, 7, null, 11],
  },
  harbor: {
    bpm: 160,
    root: 57,
    wave: 'sine',
    program: 15,
    chords: [0, 8, 5, 7],
    question: [0, null, 7, null, 10, 12, null, 10],
    answer: [8, null, 7, 5, 3, null, 2, null],
  },
  ruins: {
    bpm: 180,
    root: 56,
    wave: 'sawtooth',
    program: 19,
    chords: [0, 6, 3, 1],
    question: [0, 0, null, 6, 7, 3, 1, null],
    answer: [12, 13, 12, 10, null, 6, 3, 1],
  },
  didigo: {
    bpm: 184,
    root: 63,
    wave: 'square',
    program: 80,
    chords: [0, 3, 8, 6],
    question: [0, 7, 12, 7, 3, 10, 15, 10],
    answer: [14, null, 12, 10, 7, 5, 3, 6],
  },
  drica: {
    bpm: 164,
    root: 61,
    wave: 'triangle',
    program: 9,
    chords: [0, 5, 1, 7],
    question: [0, 3, 7, null, 8, 7, 3, 2],
    answer: [12, null, 11, 8, 7, null, 2, 3],
  },
  sanctum: {
    bpm: 166,
    root: 59,
    wave: 'sine',
    program: 98,
    chords: [0, 8, 10, 5],
    question: [12, null, 15, 19, null, 17, 15, null],
    answer: [10, 12, null, 14, 17, null, 15, 14],
  },
  maris: {
    bpm: 174,
    root: 62,
    wave: 'triangle',
    program: 14,
    chords: [0, 5, 2, 7],
    question: [0, 2, 4, null, 7, 9, 7, null],
    answer: [12, 9, 7, 4, null, 2, 4, 7],
  },
  kavis: {
    bpm: 170,
    root: 62,
    wave: 'square',
    program: 80,
    chords: [0, 9, 5, 7],
    question: [0, 4, 7, 9, null, 7, 9, 12],
    answer: [14, 12, null, 9, 7, 4, null, 2],
  },
  marcelo: {
    bpm: 164,
    root: 62,
    wave: 'sawtooth',
    program: 56,
    chords: [0, 8, 10, 7],
    question: [0, null, 0, 3, 7, null, 5, 3],
    answer: [10, 8, 7, null, 8, 7, 5, 2],
  },
  mariana: {
    bpm: 184,
    root: 64,
    wave: 'sawtooth',
    program: 30,
    chords: [0, 1, 0, 1],
    question: [0, 1, 4, 5, 7, null, 8, 7],
    answer: [5, 4, 1, null, 4, 1, 0, null],
  },
  bia: {
    bpm: 188,
    root: 65,
    wave: 'square',
    program: 81,
    chords: [0, 5, 7, 5],
    question: [0, 4, 7, 12, null, 11, 9, 7],
    answer: [9, 7, 4, null, 5, 4, 2, 0],
  },
  astephanie: {
    bpm: 176,
    root: 67,
    wave: 'square',
    program: 13,
    chords: [0, 2, 5, 7],
    question: [12, null, 7, 12, 16, 14, 12, null],
    answer: [9, 7, 5, 4, 2, null, 7, null],
  },
};

// Mariana's surf theme is phrygian dominant, so it takes the major third too.
const MAJOR = new Set<TrackId>([
  'backyard',
  'boardwalk',
  'kavis',
  'flaviane',
  'mariana',
  'astephanie',
  'maris',
  'bia',
]);
function rockMenuScore(): Note[] {
  const { root, chords, question, answer } = THEMES.menu;
  const notes: Note[] = [];
  const add = (beat: number, duration: number, pitch: number, voice: Voice, velocity: number) =>
    notes.push({ beat, duration, pitch, voice, velocity });

  for (let bar = 0; bar < LOOP_BEATS / 4; bar++) {
    const start = bar * 4;
    const chorus = bar >= 8;
    const fill = bar % 4 === 3;
    const key = root + chords[bar % 4];
    for (const [step, offset] of (bar % 2 === 0 ? question : answer).entries()) {
      if (offset === null) continue;
      const accent = step % 2 === 0;
      add(
        start + step / 2,
        accent ? 0.42 : 0.22,
        key + offset + (chorus ? 12 : 0),
        'lead',
        accent ? 108 : 78,
      );
    }

    for (let step = 0; step < 8; step++)
      add(start + step / 2, 0.42, key - 12 + (step === 7 ? 7 : 0), 'bass', step % 2 ? 80 : 105);

    for (const beat of chorus ? [0, 2] : [0, 1.5, 2.5])
      for (const offset of [0, 7, 12])
        add(start + beat, chorus ? 1.8 : 0.32, key - 12 + offset, 'harmony', chorus ? 86 : 74);

    for (const beat of [0, 0.5, 2, 2.75]) add(start + beat, 0.12, DRUM.kick, 'drums', 108);
    for (const beat of [1, 3]) add(start + beat, 0.16, DRUM.snare, 'drums', 111);
    for (let step = 0; step < 8; step++) {
      const open = chorus && step === 7 && !fill;
      add(start + step / 2, open ? 0.4 : 0.08, open ? DRUM.openHat : DRUM.hat, 'drums', step % 2 ? 44 : 66);
    }
    if (bar % 4 === 0) add(start, 1.5, DRUM.crash, 'drums', 104);
    if (fill) {
      add(start + 3.25, 0.18, DRUM.highTom, 'drums', 92);
      add(start + 3.5, 0.18, DRUM.midTom, 'drums', 100);
      add(start + 3.75, 0.2, DRUM.lowTom, 'drums', 110);
    }
  }
  return notes.sort((a, b) => a.beat - b.beat);
}

/** One sixteen-bar loop per track, shared by browser playback and MIDI export. */
export function scoreFor(id: TrackId): Note[] {
  if (id === 'menu') return rockMenuScore();
  return loopScore(THEMES[id], MAJOR.has(id));
}
