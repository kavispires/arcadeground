import { describe, expect, it } from 'vitest';
import { autopilotInputs } from './autopilot';
import { advanceMatch, createMatch, inputMatch, releaseMatch } from './match';
import { stageDef } from './stages';

describe('demo autopilot', () => {
  it.each([1, 9])('clears League stage %i with no misses', (stageId) => {
    const m = createMatch({
      stage: stageDef(stageId),
      seats: ['kavis', 'rookie', 'rookie', 'rookie'],
      seed: 'demo',
    });
    for (let t = m.songSec; !m.finished && t < 300; t += 1 / 60) {
      const { press, release } = autopilotInputs(m, t);
      for (const input of release) releaseMatch(m, input, t);
      for (const input of press) inputMatch(m, input, t);
      advanceMatch(m, t);
    }
    expect(m.result?.cleared).toBe(true);
    expect(m.judge.misses).toBe(0);
  });
});
