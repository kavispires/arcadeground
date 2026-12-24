import { DRUM, type Note } from '@shared/music/score';
import { VERSE_BEATS } from '../engine/constants';
import { CHORDS, type ChordSpan, MELODY, ZA_BEATS } from '../engine/melody';
import type { RemixStyle, VerseModifier } from '../engine/types';

/** General MIDI Hi Wood Block: the clack anchor that never drops out. */
export const CLACK = 76;

/** A note of the arrangement; `hum` marks the Boca Fechada melody (closed-mouth hum, no lyrics sung). */
export interface ArrangedNote extends Note {
  hum?: boolean;
}

type Drums = 'samba' | 'waltz' | 'bossa' | 'chip' | 'funk' | 'none' | 'synth' | 'rock';
type Bass = 'root' | 'octave' | 'walk' | 'waltz';
type Comp = 'stab' | 'pad' | 'arp' | 'strum' | 'power' | 'pluck';

export interface StyleKit {
  /** Lead synth in the browser and General MIDI program in exports. */
  wave: OscillatorType;
  program: number;
  bassProgram: number;
  harmonyProgram: number;
  /** Octaves the melody moves from the canonical C5 range. */
  octave: number;
  drums: Drums;
  bass: Bass;
  comp: Comp;
  /** Overdriven lead/harmony (shared synth's guitar). */
  rock?: boolean;
}

/**
 * One kit per host: the arrangement changes, the melody and the beat chart never do. Original grooves
 * over the public-domain tune.
 */
export const STYLE_KITS: Record<Exclude<RemixStyle, 'medley'>, StyleKit> = {
  samba: {
    wave: 'square',
    program: 73,
    bassProgram: 33,
    harmonyProgram: 25,
    octave: 0,
    drums: 'samba',
    bass: 'octave',
    comp: 'stab',
  },
  folk_waltz: {
    wave: 'triangle',
    program: 24,
    bassProgram: 32,
    harmonyProgram: 24,
    octave: 0,
    drums: 'waltz',
    bass: 'waltz',
    comp: 'pluck',
  },
  bossa: {
    wave: 'sine',
    program: 11,
    bassProgram: 32,
    harmonyProgram: 4,
    octave: 0,
    drums: 'bossa',
    bass: 'walk',
    comp: 'pad',
  },
  chip_pop: {
    wave: 'square',
    program: 80,
    bassProgram: 38,
    harmonyProgram: 81,
    octave: 0,
    drums: 'chip',
    bass: 'octave',
    comp: 'arp',
  },
  electro_funk: {
    wave: 'sawtooth',
    program: 81,
    bassProgram: 36,
    harmonyProgram: 62,
    octave: 0,
    drums: 'funk',
    bass: 'octave',
    comp: 'stab',
  },
  harpsichord: {
    wave: 'square',
    program: 6,
    bassProgram: 6,
    harmonyProgram: 6,
    octave: 0,
    drums: 'none',
    bass: 'walk',
    comp: 'arp',
  },
  music_box: {
    wave: 'triangle',
    program: 10,
    bassProgram: 8,
    harmonyProgram: 14,
    octave: 1,
    drums: 'none',
    bass: 'root',
    comp: 'pluck',
  },
  synthwave: {
    wave: 'sawtooth',
    program: 81,
    bassProgram: 38,
    harmonyProgram: 89,
    octave: 0,
    drums: 'synth',
    bass: 'octave',
    comp: 'pad',
  },
  rock: {
    wave: 'sawtooth',
    program: 30,
    bassProgram: 34,
    harmonyProgram: 30,
    octave: -1,
    drums: 'rock',
    bass: 'octave',
    comp: 'power',
    rock: true,
  },
};

export function kitFor(style: RemixStyle): StyleKit {
  return STYLE_KITS[style === 'medley' ? 'samba' : style];
}

export interface VerseArrangement {
  style: RemixStyle;
  transpose: number;
  minor: boolean;
  modifier: VerseModifier;
  /** Swing for the backing offbeats (the melody stays straight so it lines up with the chart). */
  swing?: number;
  /** Bia's Qualifier: crowd-clap accents on zá!. */
  cheerOnZa?: boolean;
}

const MINOR_SHIFT: Record<number, number> = { 4: -1, 9: -1, 11: -1 };

/** Natural-minor version of a C-major pitch (E→E♭, A→A♭, B→B♭). */
export function toMinor(pitch: number): number {
  return pitch + (MINOR_SHIFT[((pitch % 12) + 12) % 12] ?? 0);
}

function chordTones(chord: ChordSpan, minor: boolean): number[] {
  if (chord.quality === 'dom7') return [0, 4, 7, 10];
  const third = chord.quality === 'minor' || (minor && chord.root !== 7) ? 3 : 4;
  return [0, third, 7];
}

function chordRoot(chord: ChordSpan, minor: boolean): number {
  return minor ? toMinor(chord.root + 60) - 60 : chord.root;
}

/**
 * One verse of a remix, in beats relative to the verse's first downbeat: the pickup sits at −1 and
 * the 4-beat instrumental turnaround runs to the end of the verse. A wooden clack lands on every beat.
 */
export function arrangeVerse(arrangement: VerseArrangement): ArrangedNote[] {
  const kit = kitFor(arrangement.style);
  const { transpose, minor, modifier } = arrangement;
  const swing = arrangement.swing ?? 0;
  const hum = modifier === 'boca_fechada';
  const notes: ArrangedNote[] = [];
  const add = (beat: number, duration: number, pitch: number, voice: Note['voice'], velocity: number) =>
    notes.push({ beat, duration, pitch, voice, velocity: Math.max(1, Math.min(127, Math.round(velocity))) });
  const swung = (beat: number) => (beat % 1 === 0.5 ? beat + swing / 6 : beat);

  for (const note of MELODY) {
    const pitch = (minor ? toMinor(note.pitch) : note.pitch) + transpose + 12 * (hum ? -1 : kit.octave);
    notes.push({
      beat: note.beat,
      duration: note.duration * 0.92,
      pitch,
      voice: 'lead',
      velocity: hum ? 70 : 100,
      hum,
    });
  }

  for (const chord of CHORDS) {
    const root = chordRoot(chord, minor) + transpose;
    const tones = chordTones(chord, minor).map((t) => 60 + root + t);
    const bassRoot = 36 + (((root % 12) + 12) % 12);
    for (let i = 0; i < chord.beats; i++) {
      const b = chord.beat + i;
      switch (kit.bass) {
        case 'root':
          add(b, 0.9, bassRoot, 'bass', 80);
          break;
        case 'octave':
          add(b, 0.45, bassRoot, 'bass', 92);
          add(swung(b + 0.5), 0.4, bassRoot + 12, 'bass', 78);
          break;
        case 'walk':
          add(b, 0.9, i % 2 === 0 ? bassRoot : bassRoot + 7, 'bass', 84);
          break;
        case 'waltz':
          if (b % 2 === 0) add(b, 1.8, bassRoot, 'bass', 90);
          break;
      }
      if (hum) continue;
      switch (kit.comp) {
        case 'stab':
          for (const tone of tones.slice(0, 3)) add(swung(b + 0.5), 0.25, tone, 'harmony', 70);
          break;
        case 'pad':
          if (i === 0) for (const tone of tones) add(b, chord.beats * 0.95, tone - 12, 'harmony', 55);
          break;
        case 'arp':
          for (let s = 0; s < 4; s++) add(b + s * 0.25, 0.22, tones[s % tones.length] + 12, 'arp', 52);
          break;
        case 'strum':
          for (const tone of tones) add(b, 0.5, tone - 12, 'harmony', 64);
          break;
        case 'power':
          for (const offset of [0, 7, 12])
            add(b, 0.45, 48 + (((root % 12) + 12) % 12) + offset, 'harmony', 76);
          break;
        case 'pluck':
          if (b % 2 === 1 || kit.drums === 'none') for (const tone of tones) add(b, 0.4, tone, 'harmony', 58);
          break;
      }
    }
  }

  for (let b = 0; b < VERSE_BEATS; b++) {
    add(b, 0.1, CLACK, 'drums', 96);
    addDrums(kit.drums, b, swung, add);
  }
  if (arrangement.cheerOnZa) for (const za of ZA_BEATS) add(za, 0.5, DRUM.crash, 'drums', 90);
  return notes.sort((a, b) => a.beat - b.beat);
}

type Add = (beat: number, duration: number, pitch: number, voice: Note['voice'], velocity: number) => void;

function addDrums(style: Drums, b: number, swung: (beat: number) => number, add: Add): void {
  const even = b % 2 === 0;
  switch (style) {
    case 'samba':
      add(b, 0.2, even ? DRUM.lowTom : DRUM.kick, 'drums', 90);
      for (let s = 0; s < 4; s++) add(b + s * 0.25, 0.05, DRUM.hat, 'drums', s === 0 ? 70 : 45);
      add(b + 0.75, 0.1, DRUM.snare, 'drums', 55);
      break;
    case 'waltz':
      if (even) add(b, 0.2, DRUM.kick, 'drums', 60);
      add(swung(b + 0.5), 0.05, DRUM.hat, 'drums', 35);
      break;
    case 'bossa':
      if (even) add(b, 0.3, DRUM.kick, 'drums', 70);
      else add(swung(b + 0.5), 0.3, DRUM.kick, 'drums', 60);
      if (b % 4 === 0 || b % 4 === 3) add(b + (b % 4 === 3 ? 0.5 : 0), 0.05, DRUM.snare, 'drums', 40);
      add(b, 0.05, DRUM.hat, 'drums', 40);
      add(swung(b + 0.5), 0.05, DRUM.hat, 'drums', 32);
      break;
    case 'chip':
      add(b, 0.2, even ? DRUM.kick : DRUM.snare, 'drums', 85);
      add(b + 0.5, 0.05, DRUM.hat, 'drums', 50);
      break;
    case 'funk':
      if (even) {
        add(b, 0.2, DRUM.kick, 'drums', 95);
        add(b + 0.75, 0.2, DRUM.kick, 'drums', 70);
      } else add(b, 0.2, DRUM.snare, 'drums', 90);
      for (let s = 0; s < 4; s++) add(b + s * 0.25, 0.05, DRUM.hat, 'drums', s % 2 ? 40 : 60);
      break;
    case 'synth':
      add(b, 0.2, DRUM.kick, 'drums', 90);
      if (!even) add(b, 0.2, DRUM.snare, 'drums', 85);
      add(b + 0.5, 0.1, DRUM.openHat, 'drums', 45);
      break;
    case 'rock':
      if (b % 4 === 0) add(b, 0.5, DRUM.crash, 'drums', 70);
      add(b, 0.2, even ? DRUM.kick : DRUM.snare, 'drums', 100);
      if (even) add(b + 0.5, 0.2, DRUM.kick, 'drums', 80);
      add(b + 0.5, 0.05, DRUM.hat, 'drums', 55);
      break;
    case 'none':
      break;
  }
}

/** The 4-beat 1-2-3-GO! count-in before the first pickup (clacks; the whistle is an effect). */
export function countInNotes(): ArrangedNote[] {
  return [0, 1, 2, 3].map((beat) => ({ beat, duration: 0.1, pitch: CLACK, voice: 'drums', velocity: 120 }));
}
