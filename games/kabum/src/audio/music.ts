import { encodeScore } from '@shared/music/midi';
import { MusicPlayer, renderScore } from '@shared/music/synth';
import { scoreFor, THEMES, type TrackId } from './soundtrack';

export function renderTrack(id: TrackId): Float32Array<ArrayBuffer> {
  return renderScore(scoreFor(id), THEMES[id].bpm, THEMES[id].wave);
}

export function createMusicPlayer(): MusicPlayer<TrackId> {
  return new MusicPlayer(renderTrack);
}

export function encodeMidi(id: TrackId): Uint8Array {
  return encodeScore(scoreFor(id), THEMES[id].bpm, {
    lead: THEMES[id].program,
    bass: 38,
    harmony: 89,
    arp: 80,
  });
}
