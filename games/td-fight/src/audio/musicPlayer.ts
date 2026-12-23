import { MusicPlayer as LoopPlayer, renderScore, SAMPLE_RATE } from '@shared/music/synth';
import { scoreFor, THEMES, type TrackId } from './soundtrack';

export { SAMPLE_RATE };

/** Renders one loop of a track; the menu's riff plays on an overdriven guitar. */
export function renderTrack(id: TrackId): Float32Array<ArrayBuffer> {
  return renderScore(scoreFor(id), THEMES[id].bpm, THEMES[id].wave, id === 'menu');
}

export class MusicPlayer extends LoopPlayer<TrackId> {
  constructor() {
    super(renderTrack);
  }
}
