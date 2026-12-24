import { encodeScore } from '@shared/music/midi';
import { MusicPlayer, renderScore } from '@shared/music/synth';
import { STAGES } from '../engine/stages';
import { kitFor } from './remixer';
import { stageScore, type ThemeId, type TrackId, themeScore, themeSettings } from './soundtrack';

export function renderTheme(id: ThemeId): Float32Array<ArrayBuffer> {
  const { bpm, wave, loopBeats } = themeSettings(id);
  return renderScore(themeScore(id), bpm, wave, false, loopBeats);
}

export function createMusicPlayer(): MusicPlayer<ThemeId> {
  return new MusicPlayer(renderTheme);
}

/** A Standard MIDI File of a menu loop or a stage's opening verse. */
export function encodeMidi(id: TrackId): Uint8Array {
  if (id.startsWith('stage-')) {
    const stageId = Number(id.slice(6));
    const { notes, bpm, program } = stageScore(stageId);
    const kit = kitFor(STAGES[stageId - 1].verses[0].style ?? STAGES[stageId - 1].style);
    return encodeScore(notes, bpm, {
      lead: program,
      bass: kit.bassProgram,
      harmony: kit.harmonyProgram,
      arp: 80,
    });
  }
  const theme = themeSettings(id as ThemeId);
  return encodeScore(themeScore(id as ThemeId), theme.bpm, {
    lead: theme.program,
    bass: 33,
    harmony: 89,
    arp: 80,
  });
}
