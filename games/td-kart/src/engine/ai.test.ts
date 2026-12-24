import { describe, expect, it } from 'vitest';
import { laneWaveBand, rubberBand, stepBoss } from './ai';
import { BOSS_TELEGRAPH, FIXED_DT, LANE_WAVE_COVER, RUBBER_BAND_MAX, RUBBER_BAND_MIN } from './constants';
import { drainEvents } from './simulation';
import { human, makeRace, racing } from './testHelpers';
import { getTrack } from './tracks';
import type { GameEvent } from './types';

describe('rubber-banding', () => {
  it('stays within [0.92, 1.06]', () => {
    const state = racing(makeRace());
    const me = human(state);
    const cpu = state.karts.find((k) => !k.isHuman);
    if (!cpu) throw new Error('no cpu');
    me.lap = 2;
    cpu.lap = 2;
    me.raceProgress = 40;
    cpu.raceProgress = 8;
    expect(rubberBand(state, cpu, me)).toBe(RUBBER_BAND_MAX);
    cpu.raceProgress = 80;
    expect(rubberBand(state, cpu, me)).toBe(RUBBER_BAND_MIN);
    cpu.raceProgress = 41;
    const near = rubberBand(state, cpu, me);
    expect(near).toBeGreaterThan(RUBBER_BAND_MIN);
    expect(near).toBeLessThan(1);
  });

  it('switches off in the final 15% of the last lap', () => {
    const state = racing(makeRace());
    const me = human(state);
    const cpu = state.karts.find((k) => !k.isHuman);
    if (!cpu) throw new Error('no cpu');
    me.lap = 3;
    cpu.lap = 3;
    cpu.raceProgress = 3 * 16 + 5;
    me.raceProgress = 3 * 16 + 16 * 0.9;
    expect(rubberBand(state, cpu, me)).toBe(1);
    me.raceProgress = 3 * 16 + 16 * 0.5;
    expect(rubberBand(state, cpu, me)).not.toBe(1);
  });

  it('is off in Time Trial', () => {
    const state = makeRace({ mode: 'time_trial' });
    const me = human(state);
    expect(rubberBand(state, me, me)).toBe(1);
  });
});

describe('boss chaos items', () => {
  it('always telegraphs for 1.0 s before attacking', () => {
    const state = racing(makeRace({ mode: 'boss_showdown', trackId: 'fliperama_prism' }));
    const track = getTrack('fliperama_prism');
    const boss = state.karts.find((k) => k.isBoss);
    if (!boss) throw new Error('no boss');
    const timeline: { t: number; e: GameEvent }[] = [];
    for (let i = 0; i < 60 / FIXED_DT; i++) {
      stepBoss(state, boss, track, FIXED_DT);
      for (const e of drainEvents(state)) timeline.push({ t: i * FIXED_DT, e });
    }
    const attacks = timeline.filter((x) => x.e.type === 'boss_attack');
    expect(attacks.length).toBeGreaterThan(5);
    const kinds = new Set(attacks.map((a) => (a.e.type === 'boss_attack' ? a.e.attack : '')));
    expect(kinds.size).toBe(3);
    for (const a of attacks) {
      const warn = [...timeline].reverse().find((x) => x.t < a.t && x.e.type === 'boss_telegraph');
      expect(warn).toBeDefined();
      expect(a.t - (warn?.t ?? 0)).toBeGreaterThanOrEqual(BOSS_TELEGRAPH - FIXED_DT * 1.5);
      if (warn?.e.type === 'boss_telegraph' && a.e.type === 'boss_attack')
        expect(warn.e.attack).toBe(a.e.attack);
    }
  });

  it('lane waves always leave a clean lane', () => {
    const state = racing(makeRace({ mode: 'boss_showdown', trackId: 'fliperama_prism' }));
    for (let i = 0; i < 200; i++) {
      const { latMin, latMax } = laneWaveBand(state);
      expect(latMin).toBeGreaterThanOrEqual(-1);
      expect(latMax).toBeLessThanOrEqual(1);
      expect(latMax - latMin).toBeCloseTo(LANE_WAVE_COVER);
      // A clear lane at least 30% of the road wide (well over two karts) always remains.
      expect(Math.max(latMin + 1, 1 - latMax)).toBeGreaterThanOrEqual(0.6 - 1e-9);
    }
  });

  it('the boss never picks up item boxes', () => {
    const state = racing(makeRace({ mode: 'boss_showdown', trackId: 'fliperama_prism' }));
    expect(state.karts.find((k) => k.isBoss)?.heldItem).toBeNull();
  });
});
