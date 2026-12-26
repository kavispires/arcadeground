import type { Chart } from './chartBuilder';
import type { StageDef } from './stages';
import type { BeatAction } from './types';

/**
 * The Tutorial (stage 0, before stage 1): the plain song, slow, with coach cards that pause the match before
 * each new part. It sits outside `STAGES`, so it never counts toward the League, recruits nobody and has no grade.
 */
export const TUTORIAL_STAGE: StageDef = {
  id: 0,
  name: 'Tutorial',
  host: 'bia',
  style: 'samba',
  keyLabel: 'C',
  transpose: 0,
  minor: false,
  swing: 0,
  tempoLabel: '80 → 92',
  twist: 'Learn the song step by step',
  verses: [
    { bpm: 80, change: 'step', modifier: 'normal' },
    { bpm: 92, change: 'ramp', modifier: 'normal' },
  ],
  cheerOnZa: true,
  tutorial: true,
};

/**
 * Coach cards in the order they usually come: `welcome` and `pass` before the count-in, then one before each
 * new part of the song, `colour` when the first colour ball appears, `practice` before the second verse and
 * `complete` on the 3rd colour.
 */
export type TutorialStep =
  'welcome' | 'pass' | 'tira_bota' | 'deixa' | 'zigue' | 'colour' | 'practice' | 'complete';

/** Steps shown before the song starts. */
export const TUTORIAL_INTRO: readonly TutorialStep[] = ['welcome', 'pass'];

/** How many beats before a new part the match stops, so there is time to get ready after the card. */
export const TUTORIAL_LEAD_BEATS = 1.5;

export interface TutorialStop {
  beat: number;
  step: TutorialStep;
}

const FIRST_OF: [TutorialStep, BeatAction][] = [
  ['tira_bota', 'lift'],
  ['deixa', 'hold'],
  ['zigue', 'feint_fwd'],
];

/** Where the song stops for a coach card: before each part's first beat, then before the practice verse. */
export function tutorialStops(chart: Chart): TutorialStop[] {
  const stops: TutorialStop[] = [];
  for (const [step, action] of FIRST_OF) {
    const first = chart.events.find((event) => event.action === action);
    if (first) stops.push({ step, beat: first.beat - TUTORIAL_LEAD_BEATS });
  }
  const practice = chart.verses[1];
  if (practice) stops.push({ step: 'practice', beat: practice.startBeat - 2 });
  return stops.sort((a, b) => a.beat - b.beat);
}
