import { describe, expect, it } from 'vitest';
import { emptyInput } from './ai';
import { PLAYABLE_IDS } from './racers';
import { createRace, stepRace } from './simulation';
import { TRACK_IDS } from './tracks';
import type { EngineClass, GameMode, TrackId } from './types';

const idle = emptyInput();
/** Generous cap per 3-lap race (bots lap every course in well under 30 s at 150cc). */
const LIMIT_SECONDS = 150;

function botRace(trackId: TrackId, mode: GameMode, seed: string, cc: EngineClass = '150cc') {
  const state = createRace({
    mode,
    trackId,
    cc,
    playerRacer: 'kavis',
    cpuRacers: PLAYABLE_IDS.filter((id) => id !== 'kavis').slice(0, 7),
    equalStats: false,
    seed,
    autopilot: true,
  });
  while (state.phase !== 'finished' && state.time < LIMIT_SECONDS) stepRace(state, idle);
  return state;
}

describe('every course is completable by the CPU driver', () => {
  for (const trackId of TRACK_IDS) {
    it(`${trackId}: a bot finishes 3 laps solo`, () => {
      const state = botRace(trackId, 'time_trial', `bot-${trackId}`);
      const me = state.karts[0];
      expect(me.finished).toBe(true);
      expect(me.lapTimesMs).toHaveLength(3);
    });
  }

  for (const trackId of TRACK_IDS) {
    it(`${trackId}: a bot finishes 3 laps solo at 200cc`, () => {
      const state = botRace(trackId, 'time_trial', `bot200-${trackId}`, '200cc');
      expect(state.karts[0].finished).toBe(true);
    });
  }

  it('an 8-kart race (items, bumps and all) gets the player home', () => {
    const state = botRace('cinder_grudge_circuit', 'single_race', 'bot-full');
    expect(state.phase).toBe('finished');
    expect(state.karts.find((k) => k.isHuman)?.finished).toBe(true);
  });

  it('the boss showdown runs to the line', () => {
    const state = botRace('fliperama_prism', 'boss_showdown', 'bot-boss');
    expect(state.phase).toBe('finished');
    expect(state.finishOrder).toHaveLength(2);
  });
});
