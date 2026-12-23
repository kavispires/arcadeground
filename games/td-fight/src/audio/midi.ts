import { LOOP_BEATS, scoreFor, THEMES, type TrackId } from './soundtrack';

const PPQ = 480;
const CHANNEL = { lead: 0, bass: 1, harmony: 2, arp: 3, drums: 9 };

function bytesOf(value: number, length: number): number[] {
  return Array.from({ length }, (_, i) => (value >>> ((length - i - 1) * 8)) & 255);
}

function deltaBytes(ticks: number): number[] {
  const bytes = [ticks & 127];
  for (ticks >>>= 7; ticks; ticks >>>= 7) bytes.unshift((ticks & 127) | 128);
  return bytes;
}

export function encodeMidi(id: TrackId): Uint8Array {
  const theme = THEMES[id];
  const events: { tick: number; order: number; bytes: number[] }[] = [];
  for (const note of scoreFor(id)) {
    const channel = CHANNEL[note.voice];
    events.push({
      tick: Math.round(note.beat * PPQ),
      order: 1,
      bytes: [0x90 | channel, note.pitch, note.velocity],
    });
    events.push({
      tick: Math.min(LOOP_BEATS * PPQ, Math.round((note.beat + note.duration) * PPQ)),
      order: 0,
      bytes: [0x80 | channel, note.pitch, 0],
    });
  }
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);

  const tempo = Math.round(60_000_000 / theme.bpm);
  const track = [
    0,
    0xff,
    0x51,
    3,
    ...bytesOf(tempo, 3),
    0,
    0xc0,
    theme.program,
    0,
    0xc1,
    id === 'menu' ? 34 : 38,
    0,
    0xc2,
    id === 'menu' ? 29 : 89,
    0,
    0xc3,
    80,
  ];
  let time = 0;
  for (const { tick, bytes } of events) {
    track.push(...deltaBytes(tick - time), ...bytes);
    time = tick;
  }
  track.push(...deltaBytes(LOOP_BEATS * PPQ - time), 0xff, 0x2f, 0);
  return Uint8Array.from([
    0x4d,
    0x54,
    0x68,
    0x64,
    0,
    0,
    0,
    6,
    0,
    0,
    0,
    1,
    ...bytesOf(PPQ, 2),
    0x4d,
    0x54,
    0x72,
    0x6b,
    ...bytesOf(track.length, 4),
    ...track,
  ]);
}
