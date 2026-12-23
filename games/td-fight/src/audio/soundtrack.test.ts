import { describe, expect, it } from 'vitest';
import { STAGES } from '../engine/progression';
import { encodeMidi } from './midi';
import { renderTrack, SAMPLE_RATE } from './musicPlayer';
import { LOOP_BEATS, scoreFor, THEMES } from './soundtrack';

describe('TD Fight soundtrack', () => {
  it('has a different melody for the menu and every arena, with notes contained in the loop', () => {
    const tracks = ['menu' as const, ...STAGES.map((stage) => stage.id)];
    const melodies = tracks.map((track) => {
      const score = scoreFor(track);
      expect(score.every((note) => note.beat >= 0 && note.beat + note.duration <= LOOP_BEATS)).toBe(true);
      return JSON.stringify(score.filter((note) => note.voice === 'lead'));
    });
    expect(new Set(melodies).size).toBe(tracks.length);
  });

  it('keeps every arena fast, with the boss fastest', () => {
    const arenas = STAGES.map((stage) => THEMES[stage.id].bpm);
    expect(Math.min(...arenas)).toBeGreaterThanOrEqual(160);
    expect(Math.max(...arenas)).toBe(THEMES.cosmic.bpm);
  });

  it('backs the menu riff with power chords and lengthens the chords for the chorus', () => {
    const harmony = scoreFor('menu').filter(({ voice }) => voice === 'harmony');
    const opening = harmony.filter(({ beat }) => beat === 0);
    expect(opening.map(({ pitch }) => pitch - opening[0].pitch)).toEqual([0, 7, 12]);
    expect(harmony.find(({ beat }) => beat === 32)?.duration).toBeGreaterThan(opening[0].duration);
    const samples = renderTrack('menu');
    expect(samples.some((sample) => Math.abs(sample) > 0.1)).toBe(true);
    expect(samples.every((sample) => Math.abs(sample) < 1)).toBe(true);
  });

  it('builds energy: busier drums, then a key lift in the last section', () => {
    const score = scoreFor('kavis');
    const section = (n: number) => score.filter((note) => Math.floor(note.beat / 16) === n);
    const drums = (n: number) => section(n).filter((note) => note.voice === 'drums').length;
    expect(drums(1)).toBeGreaterThan(drums(0));
    expect(section(2).some((note) => note.voice === 'arp')).toBe(true);
    const bass = (n: number) => section(n).find((note) => note.voice === 'bass')?.pitch ?? 0;
    expect(bass(3) - bass(2)).toBe(2);
  });

  it('renders a loop of the right length without clipping', () => {
    const samples = renderTrack('cosmic');
    expect(samples.length).toBe(Math.round(((LOOP_BEATS * 60) / THEMES.cosmic.bpm) * SAMPLE_RATE));
    expect(samples.every((value) => Math.abs(value) < 1)).toBe(true);
  });

  it('exports a complete standard MIDI track with beat timing and an end-of-track marker', () => {
    const midi = Buffer.from(encodeMidi('marcelo'));
    expect(midi.subarray(0, 4).toString()).toBe('MThd');
    expect(midi.readUInt16BE(10)).toBe(1);
    expect(midi.readUInt16BE(12)).toBe(480);
    expect(midi.subarray(14, 18).toString()).toBe('MTrk');
    expect(midi.readUInt32BE(18)).toBe(midi.length - 22);
    expect([...midi.subarray(-3)]).toEqual([0xff, 0x2f, 0]);
  });
});
