import { describe, expect, it } from 'vitest';
import { autopilotInput } from './autopilot';
import { createInitialState, drainEvents, stepSimulation } from './simulation';

describe('demo autopilot', () => {
  it('clears the first Tour stages without getting hit', () => {
    const s = createInitialState({ mode: 'tour', seed: 'autopilot-test', stageIndex: 0 });
    let hits = 0;
    for (let t = 0; t < 60 * 90 && s.stageIndex < 2; t++) {
      stepSimulation(s, autopilotInput(s));
      hits += drainEvents(s).filter((e) => e.type === 'player_hit').length;
    }
    expect(s.stageIndex).toBeGreaterThanOrEqual(2);
    expect(hits).toBe(0);
  });
});
