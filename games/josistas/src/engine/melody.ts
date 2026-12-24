import type { BeatAction, MoveId } from './types';

/**
 * The canonical Escravos de Jó verse in C major (public-domain Brazilian folk tune, "Os escravos de Jó",
 * Allegro in 2/4), transcribed from the owner's score: one beat is a quarter note. Both halves repeat
 * (1st/2nd endings written out): "Os escravos de Jó jogavam caxangá" twice, "Tira, bota, deixa o Zé
 * Pereira ficar", then "Guerreiros com guerreiros fazem zigue zigue zá" twice. Beats are relative to
 * the verse's first downbeat; the "Os es-" pickup sits one beat before it. Remixes transpose and
 * re-voice this melody without touching the chart (`remixer.ts`); lyrics always stay in Portuguese.
 */
export interface MelodyNote {
  beat: number;
  duration: number;
  /** MIDI note number in C major. */
  pitch: number;
  /** The sung syllable; '' continues the previous one (melisma). */
  syllable: string;
  /** Starts a new word in the karaoke strip. */
  wordStart: boolean;
}

const n = (
  beat: number,
  duration: number,
  pitch: number,
  syllable: string,
  wordStart = false,
): MelodyNote => ({
  beat,
  duration,
  pitch,
  syllable,
  wordStart,
});

const C4 = 60;
const E4 = 64;
const F4 = 65;
const G4 = 67;
const A4 = 69;
const B4 = 71;
const C5 = 72;
const D5 = 74;
const E5 = 76;

/** "Os es-" pickup (two eighths on low dó). */
const PICKUP = (start: number) => [n(start, 0.5, C4, 'Os', true), n(start + 0.5, 0.5, C4, 'es', true)];

/** "-cra-vos de Jó jo-ga-vam ca-xan-" (bars 1–3, without the final "gá"). */
const ESCRAVOS = (start: number) => [
  n(start, 1, C5, 'cra'),
  n(start + 1, 0.5, B4, 'vos'),
  n(start + 1.5, 0.5, A4, 'de', true),
  n(start + 2, 1.5, G4, 'Jó', true),
  n(start + 3.5, 0.5, A4, 'jo', true),
  n(start + 4, 0.5, G4, 'ga'),
  n(start + 4.5, 0.5, A4, 'vam'),
  n(start + 5, 0.5, G4, 'ca', true),
  n(start + 5.5, 0.5, F4, 'xan'),
];

/** "Guer-" pickup then "-rei-ros com guer-rei-ros fa-zem zi-gue zi-gue zá" (bars 11–14). */
const GUERREIROS = (start: number, zaDuration: number) => [
  n(start - 0.5, 0.5, G4, 'Guer', true),
  n(start, 0.5, A4, 'rei'),
  n(start + 0.5, 0.5, G4, 'ros'),
  n(start + 1, 0.5, E4, 'com', true),
  n(start + 1.5, 0.5, G4, 'guer', true),
  n(start + 2, 0.5, A4, 'rei'),
  n(start + 2.5, 0.5, G4, 'ros'),
  n(start + 3, 0.5, E4, 'fa', true),
  n(start + 3.5, 0.5, G4, 'zem'),
  n(start + 4, 0.5, A4, 'zi', true),
  n(start + 4.5, 0.5, G4, 'gue'),
  n(start + 5, 0.5, A4, 'zi', true),
  n(start + 5.5, 0.5, B4, 'gue'),
  n(start + 6, zaDuration, C5, 'zá!', true),
];

export const MELODY: readonly MelodyNote[] = [
  ...PICKUP(-1),
  ...ESCRAVOS(0),
  n(6, 1, E4, 'gá'),
  ...PICKUP(7),
  ...ESCRAVOS(8),
  n(14, 1.5, E4, 'gá'),
  n(16, 1, G4, 'Ti', true),
  n(17, 0.5, E4, 'ra,'),
  n(18, 1, G4, 'bo', true),
  n(19, 1, E4, 'ta,'),
  n(20, 0.5, G4, 'dei', true),
  n(20.5, 0.5, E4, 'xa o'),
  n(21, 0.5, G4, 'Zé', true),
  n(21.5, 0.5, C5, 'Pe', true),
  n(22, 1, E5, 'rei'),
  n(23, 0.5, E5, 'ra'),
  n(23.5, 0.5, D5, 'fi', true),
  n(24, 1, C5, 'car!'),
  ...GUERREIROS(26, 1),
  ...GUERREIROS(34, 1.5),
];

/** Chord roots (semitones above C) and quality per beat span; the backing grooves voice them. */
export interface ChordSpan {
  beat: number;
  beats: number;
  root: number;
  quality: 'major' | 'dom7' | 'minor';
}

const C = (beat: number, beats: number): ChordSpan => ({ beat, beats, root: 0, quality: 'major' });
const F = (beat: number, beats: number): ChordSpan => ({ beat, beats, root: 5, quality: 'major' });
const G7 = (beat: number, beats: number): ChordSpan => ({ beat, beats, root: 7, quality: 'dom7' });

const GUERREIROS_CHORDS = (start: number) => [
  F(start, 1),
  C(start + 1, 1),
  F(start + 2, 1),
  C(start + 3, 1),
  F(start + 4, 1),
  G7(start + 5, 1),
  C(start + 6, 2),
];

export const CHORDS: readonly ChordSpan[] = [
  C(0, 4),
  G7(4, 2),
  C(6, 2),
  C(8, 4),
  G7(12, 2),
  C(14, 2),
  C(16, 2),
  G7(18, 2),
  C(20, 2),
  C(22, 1),
  G7(23, 1),
  C(24, 2),
  ...GUERREIROS_CHORDS(26),
  ...GUERREIROS_CHORDS(34),
  // Instrumental turnaround: G7 back home to C (the next verse's "Os es-" pickup lands on beat 45).
  C(42, 2),
  G7(44, 2),
];

/** The verse's beat chart: what every Josista does, and the lyric shown under the cue. */
export interface VerseAction {
  beat: number;
  action: BeatAction;
  lyric: string;
  emphasis?: boolean;
  /** Set by `moves.ts` when a signature move or variant reshapes the verse. */
  move?: MoveId;
  glitch?: boolean;
  trap?: boolean;
}

/** The syllable sung at (or last sung before) `beat`. */
export const lyricAt = (beat: number): string => {
  let lyric = '';
  for (const note of MELODY) if (note.beat <= beat && note.syllable) lyric = note.syllable;
  return lyric;
};

const PASSES = (beats: number[]): VerseAction[] =>
  beats.map((beat) => ({ beat, action: 'pass', lyric: lyricAt(beat) }));

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const ZIGUE = (start: number): VerseAction[] => [
  ...PASSES(range(start, start + 3)),
  { beat: start + 4, action: 'feint_fwd', lyric: 'zi' },
  { beat: start + 5, action: 'feint_back', lyric: 'zi' },
  { beat: start + 6, action: 'pass', lyric: 'zá!', emphasis: true },
];

/** One pass per beat; Tira lifts, Bota slams down, "deixa o Zé Pereira ficar" is hands-off. */
export const VERSE_ACTIONS: readonly VerseAction[] = [
  ...PASSES(range(0, 14)),
  { beat: 16, action: 'lift', lyric: 'Ti-ra' },
  { beat: 18, action: 'drop', lyric: 'bo-ta!', emphasis: true },
  ...range(20, 24).map((beat): VerseAction => ({ beat, action: 'hold', lyric: lyricAt(beat) })),
  ...ZIGUE(26),
  ...ZIGUE(34),
];

/** Beats of the verse that are the two zá! releases (Reverse flips after them on the Semifinal). */
export const ZA_BEATS: readonly number[] = [32, 40];
