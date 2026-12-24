import { encodeScore } from '@shared/music/midi';
import { MusicPlayer, renderScore } from '@shared/music/synth';
import { type SongId, scoreFor, THEMES } from './soundtrack';

const rendered = new Map<SongId, Float32Array<ArrayBuffer>>();

/** Renders a song once and caches it, so a mid-race switch (the Super Brigadeiro rush) can start instantly. */
export function renderSong(id: SongId): Float32Array<ArrayBuffer> {
  let samples = rendered.get(id);
  if (!samples) {
    samples = renderScore(scoreFor(id), THEMES[id].bpm, THEMES[id].wave);
    rendered.set(id, samples);
  }
  return samples;
}

export function createMusicPlayer(): MusicPlayer<SongId> {
  return new MusicPlayer(renderSong);
}

export function encodeMidi(id: SongId): Uint8Array {
  return encodeScore(scoreFor(id), THEMES[id].bpm, {
    lead: THEMES[id].program,
    bass: 38,
    harmony: 89,
    arp: 80,
  });
}
