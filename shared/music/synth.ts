import { DRUM, LOOP_BEATS, type Note, type Voice } from './score';

export const SAMPLE_RATE = 22050;

const VOLUMES: Record<Voice, number> = { lead: 0.22, bass: 0.27, harmony: 0.08, arp: 0.08, drums: 0.2 };
const TOMS: Partial<Record<number, number>> = { [DRUM.lowTom]: 110, [DRUM.midTom]: 147, [DRUM.highTom]: 196 };
/** Noise decay per second for the cymbal-like drums. */
const NOISE_DECAY: Partial<Record<number, number>> = {
  [DRUM.hat]: 70,
  [DRUM.openHat]: 12,
  [DRUM.crash]: 3.5,
  [DRUM.snare]: 22,
};

function waveSample(wave: OscillatorType, cycle: number): number {
  const phase = cycle % 1;
  if (wave === 'square') return Math.tanh(3 * Math.sin(cycle * Math.PI * 2));
  if (wave === 'sawtooth') return Math.sin(cycle * Math.PI * 2) + 0.3 * Math.sin(cycle * Math.PI * 4);
  if (wave === 'triangle') return 1 - 4 * Math.abs(phase - 0.5);
  return Math.sin(cycle * Math.PI * 2);
}

function drumSample(pitch: number, time: number, noise: number): number {
  if (pitch === DRUM.kick)
    return Math.sin(2 * Math.PI * (48 * time + 0.7 * (1 - Math.exp(-65 * time)))) * Math.exp(-32 * time);
  const tom = TOMS[pitch];
  if (tom)
    return Math.sin(2 * Math.PI * tom * (time + 0.012 * (1 - Math.exp(-40 * time)))) * Math.exp(-14 * time);
  const hiss = noise * Math.exp(-(NOISE_DECAY[pitch] ?? 28) * time);
  if (pitch === DRUM.snare)
    return 0.75 * hiss + 0.5 * Math.sin(2 * Math.PI * 185 * time) * Math.exp(-30 * time);
  return pitch === DRUM.crash ? 0.55 * hiss : hiss;
}

function mixNote(
  samples: Float32Array,
  note: Note,
  secondsPerBeat: number,
  lead: OscillatorType,
  rock: boolean,
) {
  const start = Math.round(note.beat * secondsPerBeat * SAMPLE_RATE);
  const duration = Math.min(samples.length - start, Math.round(note.duration * secondsPerBeat * SAMPLE_RATE));
  const frequency = 440 * 2 ** ((note.pitch - 69) / 12);
  const volume = (VOLUMES[note.voice] * note.velocity) / 127;
  const guitar = rock && (note.voice === 'lead' || note.voice === 'harmony');
  const wave =
    note.voice === 'lead'
      ? lead
      : note.voice === 'bass'
        ? 'triangle'
        : note.voice === 'arp'
          ? 'square'
          : 'sine';
  let seed = 1 + start;
  for (let i = 0; i < duration; i++) {
    const time = i / SAMPLE_RATE;
    const envelope = Math.min(1, i / 90, (duration - i) / 220) * (1 - (0.5 * i) / duration);
    let value: number;
    if (note.voice === 'drums') {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      value = drumSample(note.pitch, time, seed / 0x80000000 - 1);
    } else if (guitar) {
      const phase = 2 * Math.PI * frequency * time;
      const pluck = Math.exp(-14 * time);
      const string = Math.sin(phase) + 0.38 * Math.sin(2 * phase) + pluck * 0.35 * Math.sin(3 * phase);
      value = 0.8 * Math.tanh(2.4 * string) + 0.15 * Math.sin(phase * 1.003);
    } else {
      value = waveSample(wave, frequency * time);
    }
    samples[start + i] += value * envelope * volume;
  }
}

/**
 * Renders one loop to mono samples; soft-clipped so dense sections never distort. `rock` swaps the lead
 * and harmony synths for an overdriven guitar; `loopBeats` sets the loop length (default `LOOP_BEATS`).
 */
export function renderScore(
  notes: readonly Note[],
  bpm: number,
  leadWave: OscillatorType,
  rock = false,
  loopBeats = LOOP_BEATS,
): Float32Array<ArrayBuffer> {
  const beat = 60 / bpm;
  const samples = new Float32Array(Math.round(loopBeats * beat * SAMPLE_RATE));
  for (const note of notes) mixNote(samples, note, beat, leadWave, rock);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.tanh(samples[i]);
  return samples;
}

/** Loops one rendered track at a time on its own gain; tracks render once and are cached. */
export class MusicPlayer<Id extends string> {
  private source: AudioBufferSourceNode | null = null;
  private volume: GainNode | null = null;
  private buffers = new Map<Id, AudioBuffer>();
  private current: Id | null = null;
  private rate = 1;

  constructor(private readonly render: (id: Id) => Float32Array<ArrayBuffer>) {}

  play(ctx: AudioContext, target: AudioNode, id: Id, volume: number) {
    if (id !== this.current) {
      this.stop();
      let buffer = this.buffers.get(id);
      if (!buffer) {
        const samples = this.render(id);
        buffer = ctx.createBuffer(1, samples.length, SAMPLE_RATE);
        buffer.copyToChannel(samples, 0);
        this.buffers.set(id, buffer);
      }
      this.source = ctx.createBufferSource();
      this.source.buffer = buffer;
      this.source.loop = true;
      this.source.playbackRate.value = this.rate;
      this.volume = ctx.createGain();
      this.volume.gain.value = volume;
      this.source.connect(this.volume).connect(target);
      this.source.start();
      this.current = id;
    } else {
      this.volume?.gain.setTargetAtTime(volume, ctx.currentTime, 0.035);
    }
  }

  /** Playback speed (1 = normal); faster also raises the pitch, like an arcade hurry-up. Kept across tracks. */
  setRate(ctx: AudioContext, rate: number) {
    if (rate === this.rate) return;
    this.rate = rate;
    this.source?.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.15);
  }

  stop() {
    this.source?.stop();
    this.source?.disconnect();
    this.volume?.disconnect();
    this.source = null;
    this.volume = null;
    this.current = null;
  }
}
