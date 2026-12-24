import { LOOP_BEATS } from '@shared/music/score';
import { SAMPLE_RATE } from '@shared/music/synth';
import { describe, expect, it } from 'vitest';
import { ARENA_IDS } from '../engine/arenas';
import type { HudSnapshot } from '../engine/types';
import { encodeMidi, renderTrack } from './music';
import { HURRY_RATE, musicRate, scoreFor, THEMES, TRACK_IDS } from './soundtrack';

describe('Kabum! soundtrack', () => {
  it('has a title song and a distinct song for every arena', () => {
    expect(TRACK_IDS).toEqual(expect.arrayContaining(['menu', ...ARENA_IDS]));
    const melodies = TRACK_IDS.map((id) => {
      const score = scoreFor(id);
      expect(score.every((note) => note.beat >= 0 && note.beat + note.duration <= LOOP_BEATS)).toBe(true);
      return JSON.stringify(score.filter((note) => note.voice === 'lead').map((note) => note.pitch));
    });
    expect(new Set(melodies).size).toBe(TRACK_IDS.length);
  });

  it('renders a loop at full length without clipping', () => {
    const samples = renderTrack('factory');
    expect(samples.length).toBe(Math.round(((LOOP_BEATS * 60) / THEMES.factory.bpm) * SAMPLE_RATE));
    expect(samples.some((value) => Math.abs(value) > 0.1)).toBe(true);
    expect(samples.every((value) => Math.abs(value) < 1)).toBe(true);
  });

  it('exports a standard MIDI file', () => {
    const midi = Buffer.from(encodeMidi('menu'));
    expect(midi.subarray(0, 4).toString()).toBe('MThd');
    expect([...midi.subarray(-3)]).toEqual([0xff, 0x2f, 0]);
  });

  it('speeds up for Hurry Up, Fever and tiebreaks only while the round is live', () => {
    const hud = (patch: Partial<HudSnapshot>) =>
      ({ phase: 'playing', hurryUp: false, fever: false, tiebreak: false, ...patch }) as HudSnapshot;
    expect(musicRate(hud({}))).toBe(1);
    expect(musicRate(hud({ hurryUp: true }))).toBe(HURRY_RATE);
    expect(musicRate(hud({ fever: true, phase: 'paused' }))).toBe(HURRY_RATE);
    expect(musicRate(hud({ hurryUp: true, phase: 'round_end' }))).toBe(1);
  });
});
