import { describe, expect, it } from 'vitest';
import { createAutopilot } from './autopilot';
import { FIXED_DT } from './constants';
import { stepBattle } from './simulation';
import { makeBattle } from './testHelpers';

describe('demo autopilot', () => {
  it('beats a boss on its own without getting hit', () => {
    const s = makeBattle({ heroId: 'kavis', bossId: 'didigo', slot: 1, seed: 8 });
    const pilot = createAutopilot();
    let hurts = 0;
    for (let t = 0; t < 60 && s.phase !== 'won' && s.phase !== 'lost'; t += FIXED_DT) {
      stepBattle(s, pilot.next(s));
      hurts += s.events.filter((e) => e.type === 'player_hurt').length;
      s.events = [];
    }
    expect(s.phase).toBe('won');
    expect(hurts).toBe(0);
  });
});
