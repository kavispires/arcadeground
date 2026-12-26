import { describe, expect, it } from 'vitest';
import { buildChart } from './chartBuilder';
import { TUTORIAL_LEAD_BEATS, TUTORIAL_STAGE, tutorialStops } from './tutorial';

describe('tutorial stops', () => {
  const chart = buildChart({
    stage: TUTORIAL_STAGE,
    seats: ['kavis', 'rookie', 'rookie', 'rookie'],
    seed: 't',
  });
  const first = (action: string) => chart.events.find((event) => event.action === action)?.beat ?? -1;

  it('stops before each new part of the first verse, then before the practice verse', () => {
    expect(tutorialStops(chart)).toEqual([
      { step: 'tira_bota', beat: first('lift') - TUTORIAL_LEAD_BEATS },
      { step: 'deixa', beat: first('hold') - TUTORIAL_LEAD_BEATS },
      { step: 'zigue', beat: first('feint_fwd') - TUTORIAL_LEAD_BEATS },
      { step: 'practice', beat: chart.verses[1].startBeat - 2 },
    ]);
  });

  it('gives every stop time after the beat before it (no stop lands on a beat to play)', () => {
    for (const stop of tutorialStops(chart))
      expect(chart.events.some((event) => Math.abs(event.beat - stop.beat) < 0.25)).toBe(false);
  });
});
