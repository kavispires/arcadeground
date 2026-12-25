import { LOOP_BEATS } from '@shared/music/score';
import { describe, expect, it } from 'vitest';
import type { HudSnapshot } from '../engine/types';
import { encodeMidi, renderSong } from './music';
import { musicRate, SONG_IDS, scoreFor } from './soundtrack';

describe('Boss Battles soundtrack', () => {
  it('has a distinct original loop for every song', () => {
    const melodies = SONG_IDS.map((id) => {
      const score = scoreFor(id);
      expect(score.every((n) => n.beat >= 0 && n.beat + n.duration <= LOOP_BEATS)).toBe(true);
      return JSON.stringify(score.filter((n) => n.voice === 'lead').map((n) => n.pitch));
    });
    expect(new Set(melodies).size).toBe(SONG_IDS.length);
  });

  it('renders without clipping and exports MIDI', () => {
    const samples = renderSong('boss');
    expect(samples.some((v) => Math.abs(v) > 0.1)).toBe(true);
    expect(samples.every((v) => Math.abs(v) < 1)).toBe(true);
    expect(Buffer.from(encodeMidi('castle')).subarray(0, 4).toString()).toBe('MThd');
  });

  it('speeds up with each boss phase while fighting', () => {
    const hud = (patch: Partial<HudSnapshot>) =>
      ({ phase: 'fighting', bossPhase: 1, isFinal: false, ...patch }) as HudSnapshot;
    expect(musicRate(hud({}))).toBe(1);
    expect(musicRate(hud({ bossPhase: 2 }))).toBeCloseTo(1.12);
    expect(musicRate(hud({ bossPhase: 3 }))).toBeCloseTo(1.25);
    expect(musicRate(hud({ bossPhase: 5, isFinal: true }))).toBeCloseTo(1.32);
    expect(musicRate(hud({ bossPhase: 3, phase: 'won' }))).toBe(1);
  });
});
