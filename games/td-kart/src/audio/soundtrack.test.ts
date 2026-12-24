import { LOOP_BEATS } from '@shared/music/score';
import { describe, expect, it } from 'vitest';
import type { HudSnapshot } from '../engine/types';
import { encodeMidi, renderSong } from './music';
import { brigadeiroRush, FINAL_LAP_RATE, musicRate, SONG_IDS, scoreFor, THEMES } from './soundtrack';

describe('TD Kart soundtrack', () => {
  it('has a distinct original loop for every song', () => {
    const melodies = SONG_IDS.map((id) => {
      const score = scoreFor(id);
      expect(score.every((n) => n.beat >= 0 && n.beat + n.duration <= LOOP_BEATS)).toBe(true);
      return JSON.stringify(score.filter((n) => n.voice === 'lead').map((n) => n.pitch));
    });
    expect(new Set(melodies).size).toBe(SONG_IDS.length);
  });

  it('renders without clipping and exports MIDI', () => {
    const samples = renderSong('pitch');
    expect(samples.some((v) => Math.abs(v) > 0.1)).toBe(true);
    expect(samples.every((v) => Math.abs(v) < 1)).toBe(true);
    expect(Buffer.from(encodeMidi('menu')).subarray(0, 4).toString()).toBe('MThd');
  });

  it('speeds up on the final lap only while racing', () => {
    const hud = (patch: Partial<HudSnapshot>) =>
      ({ phase: 'racing', lap: 1, laps: 3, finished: false, ...patch }) as HudSnapshot;
    expect(musicRate(hud({}))).toBe(1);
    expect(musicRate(hud({ lap: 3 }))).toBe(FINAL_LAP_RATE);
    expect(musicRate(hud({ lap: 3, finished: true }))).toBe(1);
    expect(musicRate(hud({ lap: 3, phase: 'countdown' }))).toBe(1);
  });

  it('swaps to the faster brigadeiro rush only while the player races under a Super Brigadeiro', () => {
    const hud = (patch: Partial<HudSnapshot>) =>
      ({ phase: 'racing', lap: 3, laps: 3, finished: false, star: true, ...patch }) as HudSnapshot;
    expect(brigadeiroRush(hud({}))).toBe(true);
    expect(musicRate(hud({}))).toBe(1);
    expect(brigadeiroRush(hud({ star: false }))).toBe(false);
    expect(brigadeiroRush(hud({ finished: true }))).toBe(false);
    expect(THEMES.brigadeiro.bpm).toBeGreaterThan(Math.max(THEMES.boss.bpm, THEMES.cinder.bpm));
  });
});
