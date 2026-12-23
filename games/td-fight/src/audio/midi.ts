import { encodeScore } from '@shared/music/midi';
import { scoreFor, THEMES, type TrackId } from './soundtrack';

export function encodeMidi(id: TrackId): Uint8Array {
  const rock = id === 'menu';
  return encodeScore(scoreFor(id), THEMES[id].bpm, {
    lead: THEMES[id].program,
    bass: rock ? 34 : 38,
    harmony: rock ? 29 : 89,
    arp: 80,
  });
}
