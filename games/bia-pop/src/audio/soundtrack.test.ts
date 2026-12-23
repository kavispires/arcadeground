import { LOOP_BEATS } from '@shared/music/score';
import { SAMPLE_RATE } from '@shared/music/synth';
import { describe, expect, it } from 'vitest';
import { STAGES } from '../engine/stages';
import type { HudSnapshot } from '../engine/types';
import { encodeMidi, renderTrack } from './music';
import { HURRY_RATE, musicRate, scoreFor, stageTrack, THEMES, TRACK_IDS } from './soundtrack';

describe('Bia Pop! soundtrack', () => {
  it('has its own song for the title, every stage and Panic', () => {
    const tracks = new Set(STAGES.map((_, index) => stageTrack(index)));
    expect(tracks.size).toBe(STAGES.length);
    for (const id of tracks) expect(THEMES[id]).toBeDefined();
    expect(TRACK_IDS).toEqual(expect.arrayContaining(['menu', 'panic']));
    expect(TRACK_IDS).toHaveLength(STAGES.length + 2);

    const melodies = TRACK_IDS.map((id) => {
      const score = scoreFor(id);
      expect(score.every((note) => note.beat >= 0 && note.beat + note.duration <= LOOP_BEATS)).toBe(true);
      return JSON.stringify(score.filter((note) => note.voice === 'lead').map((note) => note.pitch));
    });
    expect(new Set(melodies).size).toBe(TRACK_IDS.length);
  });

  it('renders the Panic loop at full length without clipping', () => {
    const samples = renderTrack('panic');
    expect(samples.length).toBe(Math.round(((LOOP_BEATS * 60) / THEMES.panic.bpm) * SAMPLE_RATE));
    expect(samples.some((value) => Math.abs(value) > 0.1)).toBe(true);
    expect(samples.every((value) => Math.abs(value) < 1)).toBe(true);
  });

  it('exports a standard MIDI file', () => {
    const midi = Buffer.from(encodeMidi('menu'));
    expect(midi.subarray(0, 4).toString()).toBe('MThd');
    expect(midi.subarray(14, 18).toString()).toBe('MTrk');
    expect([...midi.subarray(-3)]).toEqual([0xff, 0x2f, 0]);
  });
});

describe('hurry-up music', () => {
  const hud = (patch: Partial<HudSnapshot>) =>
    ({ mode: 'tour', phase: 'playing', timeRemaining: 60, ...patch }) as HudSnapshot;

  it('speeds up with 15 seconds left on a Tour stage', () => {
    expect(musicRate(hud({ timeRemaining: 16 }))).toBe(1);
    expect(musicRate(hud({ timeRemaining: 15 }))).toBe(HURRY_RATE);
    expect(musicRate(hud({ timeRemaining: 3, phase: 'paused' }))).toBe(HURRY_RATE);
  });

  it('calms down once the stage is over and never hurries Panic mode', () => {
    expect(musicRate(hud({ timeRemaining: 5, phase: 'stage_clear' }))).toBe(1);
    expect(musicRate(hud({ timeRemaining: 5, phase: 'game_over' }))).toBe(1);
    expect(musicRate(hud({ timeRemaining: 5, mode: 'panic' }))).toBe(1);
  });
});
