/**
 * Original chiptune-style loops built from a short theme: a two-bar question/answer melody over a
 * four-chord progression. Shared by every game's soundtrack, browser playback and MIDI export.
 */
export type Voice = 'lead' | 'bass' | 'harmony' | 'arp' | 'drums';
type Pitch = number | null;
export type Phrase = readonly [Pitch, Pitch, Pitch, Pitch, Pitch, Pitch, Pitch, Pitch];

export interface Theme {
  bpm: number;
  /** MIDI note the melody is built on. */
  root: number;
  /** Synth waveform for the lead in the browser. */
  wave: OscillatorType;
  /** General MIDI program for the lead in exported files. */
  program: number;
  chords: readonly [number, number, number, number];
  question: Phrase;
  answer: Phrase;
}

export interface Note {
  beat: number;
  duration: number;
  pitch: number;
  voice: Voice;
  velocity: number;
}

/** General MIDI percussion keys used by the drum voice. */
export const DRUM = {
  kick: 36,
  snare: 38,
  hat: 42,
  openHat: 46,
  crash: 49,
  lowTom: 45,
  midTom: 47,
  highTom: 50,
} as const;

export const LOOP_BEATS = 64;
const SECTION_BARS = 4;

const BASS_PATTERNS = [
  [0, 0, 12, 0, 0, 0, 12, 7],
  [0, 12, 0, 12, 7, 19, 7, 12],
] as const;

/**
 * One sixteen-bar loop. It builds in four sections: groove, 16th-note hats, an octave-up lead with
 * arpeggios, then the same lifted a whole step. `major` picks the chords' third.
 */
export function loopScore(theme: Theme, major: boolean): Note[] {
  const { root, chords, question, answer } = theme;
  const notes: Note[] = [];
  const add = (beat: number, duration: number, pitch: number, voice: Voice, velocity: number) =>
    notes.push({ beat, duration, pitch, voice, velocity: Math.min(127, velocity) });
  const third = major ? 4 : 3;

  for (let bar = 0; bar < LOOP_BEATS / 4; bar++) {
    const start = bar * 4;
    const section = Math.floor(bar / SECTION_BARS);
    const key = root + (section === 3 ? 2 : 0);
    const chord = chords[bar % 4];
    const phrase = bar % 2 === 0 ? question : answer;
    const octave = section >= 2 && bar % 2 === 0 ? 12 : 0;
    const fill = bar % SECTION_BARS === SECTION_BARS - 1;
    const bigFill = fill && section % 2 === 1;

    for (const [step, offset] of phrase.entries()) {
      if (offset === null) continue;
      const beat = start + step / 2;
      const pitch = key + offset + octave;
      const held = phrase[step + 1] === null;
      const velocity = (step % 2 === 0 ? 88 : 70) + section * 6;
      if (section >= 2 && !held && step % 2 === 1) {
        add(beat, 0.2, pitch + 2, 'lead', velocity - 10);
        add(beat + 0.25, 0.2, pitch, 'lead', velocity);
      } else {
        add(beat, held ? 0.8 : 0.4, pitch, 'lead', velocity);
      }
    }

    for (const [step, offset] of BASS_PATTERNS[section === 0 ? 0 : 1].entries())
      add(start + step / 2, 0.4, key - 24 + chord + offset, 'bass', step % 2 === 0 ? 92 : 74);

    if (section < 2) {
      for (const tone of [0, third, 7]) add(start, 3.8, key - 12 + chord + tone, 'harmony', 40 + section * 6);
    } else {
      const tones = [0, third, 7, 12];
      for (let step = 0; step < 16; step++)
        add(start + step / 4, 0.2, key + chord + tones[step % 4], 'arp', step % 4 === 0 ? 70 : 54);
    }

    if (bar % SECTION_BARS === 0) add(start, 1.5, DRUM.crash, 'drums', 92);
    const groove = fill ? 3 : 4;
    for (const beat of section === 0 ? [0, 2] : [0, 1.5, 2, 2.75])
      if (beat < groove) add(start + beat, 0.12, DRUM.kick, 'drums', beat % 1 ? 84 : 104);
    for (const beat of [1, 3]) if (beat < groove) add(start + beat, 0.12, DRUM.snare, 'drums', 96);
    const hatStep = section === 0 ? 0.5 : 0.25;
    for (let beat = 0; beat < groove; beat += hatStep) {
      const open = section >= 2 && beat === 3.5;
      add(start + beat, open ? 0.4 : 0.08, open ? DRUM.openHat : DRUM.hat, 'drums', beat % 1 ? 36 : 58);
    }
    if (fill) {
      const rolls = bigFill
        ? [DRUM.snare, DRUM.highTom, DRUM.midTom, DRUM.lowTom]
        : [DRUM.snare, DRUM.snare, DRUM.snare, DRUM.snare];
      for (const [i, pitch] of rolls.entries()) add(start + 3 + i / 4, 0.12, pitch, 'drums', 76 + i * 10);
    }
  }
  return notes.sort((a, b) => a.beat - b.beat);
}
