import type { GameEvent } from '../engine/types';
import { createMusicPlayer } from './music';
import type { SongId } from './soundtrack';

type Wave = OscillatorType;

/**
 * Synthesized Web Audio effects for Boss Battles (jump, spin jump, stomp, hazard ting, shots, the d20 crit,
 * Yakult and Paçoquinha chimes, anger roars, the axe chop, victory) plus the soundtrack, on separate
 * music / effects gains under one master. No asset files; mute and both volumes apply live.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private effectsVolume = 1;
  private noise: AudioBuffer | null = null;
  private music = createMusicPlayer();
  private song: SongId | null = 'menu';
  private musicVolume = 0;
  private musicRate = 1;
  muted = false;

  setEffectsVolume(volume: number): void {
    this.effectsVolume = volume;
    if (this.ctx && this.effects) this.effects.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.035);
  }

  setMusic(song: SongId, volume: number): void {
    this.song = song;
    this.musicVolume = volume;
    if (this.ctx && this.master) this.music.play(this.ctx, this.master, song, volume);
  }

  setMusicRate(rate: number): void {
    this.musicRate = rate;
    if (this.ctx) this.music.setRate(this.ctx, rate);
  }

  /** Browsers only allow audio after a user gesture; call this from one. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    this.master.connect(limiter).connect(this.ctx.destination);
    this.effects = this.ctx.createGain();
    this.effects.gain.value = this.effectsVolume;
    this.effects.connect(this.master);
    const length = Math.floor(this.ctx.sampleRate * 0.6);
    this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.music.setRate(this.ctx, this.musicRate);
    if (this.song) this.setMusic(this.song, this.musicVolume);
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private get silent(): boolean {
    return !this.ctx || !this.effects || this.muted || this.effectsVolume === 0;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    wave: Wave = 'square',
    volume = 0.2,
    delay = 0,
  ) {
    if (this.silent || !this.ctx || !this.effects) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(this.effects);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private hiss(
    duration: number,
    volume: number,
    filterFreq: number,
    delay = 0,
    type: BiquadFilterType = 'bandpass',
  ) {
    if (this.silent || !this.ctx || !this.effects || !this.noise) return;
    const t = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter).connect(gain).connect(this.effects);
    source.start(t);
    source.stop(t + duration + 0.02);
  }

  private arpeggio(notes: number[], step: number, wave: Wave = 'square', volume = 0.12) {
    notes.forEach((note, i) => {
      this.tone(note, note, step * 1.6, wave, volume, i * step);
    });
  }

  /** A dog barks: two quick yips (parachute drop, victory cheer). */
  bark(pitch: number, start = 0): void {
    if (this.silent) return;
    [start, start + 0.17].forEach((delay, i) => {
      const f = pitch * (i ? 0.92 : 1);
      this.tone(f * 1.25, f * 0.7, 0.11, 'sawtooth', 0.12, delay);
      this.hiss(0.08, 0.08, f * 3, delay);
    });
  }

  /** Overworld hop / menu blip. */
  blip(): void {
    this.tone(520, 780, 0.07, 'square', 0.08);
  }

  play(events: readonly GameEvent[]): void {
    if (this.silent) return;
    let hits = 0;
    for (const e of events) {
      switch (e.type) {
        case 'fight':
          this.arpeggio([523, 659, 784, 1046], 0.06, 'square', 0.12);
          break;
        case 'jump':
          if (e.spin) this.tone(500, 1100, 0.18, 'triangle', 0.1);
          else this.tone(260, 700, 0.18, 'square', 0.09);
          break;
        case 'land':
          this.hiss(0.06, 0.06, 500, 0, 'lowpass');
          break;
        case 'stomp':
          this.tone(220, 80, 0.16, 'square', 0.2);
          this.hiss(0.1, 0.12, 900);
          break;
        case 'bonk':
          this.tone(180, 140, 0.08, 'square', 0.12);
          break;
        case 'spin_bounce':
          this.tone(1760, 1760, 0.12, 'triangle', 0.1);
          this.tone(2637, 2637, 0.1, 'sine', 0.06, 0.03);
          break;
        case 'shot':
          this.tone(900, 1300, 0.06, 'square', 0.06);
          break;
        case 'crit':
          this.arpeggio([1046, 1319, 1568, 2093], 0.04, 'square', 0.12);
          break;
        case 'boss_hit':
          if (hits++ < 2) this.tone(e.source === 'stomp' ? 330 : 660, 110, 0.12, 'sawtooth', 0.1);
          break;
        case 'clink':
          this.tone(2400, 2000, 0.06, 'triangle', 0.08);
          break;
        case 'phase_shift':
        case 'roar':
          this.tone(140, 60, 0.7, 'sawtooth', 0.18);
          this.hiss(0.6, 0.18, 400, 0, 'lowpass');
          break;
        case 'telegraph':
          this.arpeggio([660, 880], 0.07, 'triangle', 0.06);
          break;
        case 'dm_roll':
          this.arpeggio([700, 900, 800, 1000, 1200], 0.05, 'square', 0.07);
          break;
        case 'slam':
          this.tone(90, 40, 0.35, 'sine', 0.35);
          this.hiss(0.3, 0.2, 300, 0, 'lowpass');
          break;
        case 'teleport':
          this.tone(1200, 300, 0.2, 'triangle', 0.1);
          break;
        case 'player_hurt':
          this.tone(600, 150, 0.3, 'square', 0.14);
          break;
        case 'stunned':
          this.arpeggio([1200, 1000, 1200, 1000], 0.05, 'triangle', 0.06);
          break;
        case 'ko':
          this.arpeggio([784, 659, 523, 392, 330, 262], 0.1, 'square', 0.12);
          break;
        case 'block_drop':
          this.bark(480 + e.dog * 70);
          break;
        case 'block_pop':
          this.tone(400, 800, 0.1, 'square', 0.12);
          break;
        case 'power_up':
          if (e.kind === 'brigadeiro')
            this.arpeggio([523, 659, 784, 1046, 784, 1046, 1319, 1568], 0.05, 'square', 0.12);
          else if (e.kind === 'pacoquinha') this.arpeggio([523, 784, 1046, 1568, 2093], 0.05, 'square', 0.12);
          else if (e.kind === 'yakult') this.arpeggio([392, 523, 659, 784, 1046], 0.06, 'triangle', 0.12);
          else this.arpeggio([1319, 1976], 0.045, 'square', 0.1);
          break;
        case 'star_smash':
          this.tone(1800, 2600, 0.06, 'triangle', 0.06);
          break;
        case 'star_end':
          if (!e.touched) this.arpeggio([1046, 784, 523], 0.06, 'triangle', 0.08);
          break;
        case 'bonus':
          this.arpeggio([988, 1319, 1568], 0.04, 'square', 0.08);
          break;
        case 'checkpoint':
          this.arpeggio([523, 659, 784, 1046, 784, 1046], 0.07, 'triangle', 0.12);
          break;
        case 'boss_defeated':
          this.hiss(0.8, 0.22, 600, 0, 'lowpass');
          this.tone(200, 40, 0.9, 'sawtooth', 0.14);
          break;
        case 'boss_exit':
          this.hiss(0.5, 0.3, 900, 0, 'lowpass');
          this.tone(160, 50, 0.5, 'square', 0.16);
          if (e.style === 'blast_off') {
            this.tone(320, 1800, 1.1, 'triangle', 0.1, 0.05);
            this.tone(2637, 2637, 0.12, 'triangle', 0.1, 1.3);
            this.tone(3136, 3136, 0.3, 'triangle', 0.1, 1.38);
          } else if (e.style === 'poof') {
            this.hiss(0.6, 0.18, 2600, 0.1);
            this.arpeggio([784, 587, 440], 0.07, 'square', 0.08);
          } else {
            this.tone(300, 120, 0.5, 'sawtooth', 0.1, 0.1);
            this.tone(90, 40, 0.4, 'sine', 0.3, 0.52);
          }
          break;
        case 'barrier_drop':
          this.tone(300, 900, 0.4, 'triangle', 0.12);
          break;
        case 'axe':
          this.tone(1400, 200, 0.15, 'sawtooth', 0.16);
          this.hiss(0.2, 0.2, 2400);
          break;
        case 'collapse':
          this.hiss(1.6, 0.25, 250, 0, 'lowpass');
          this.tone(110, 30, 1.6, 'sine', 0.3);
          break;
        case 'victory':
          this.arpeggio([523, 659, 784, 1046, 1319, 1568], 0.08, 'square', 0.14);
          if (e.noHit) this.arpeggio([2093, 2637, 3136], 0.06, 'triangle', 0.08);
          break;
        case 'defeat':
          this.tone(300, 80, 0.8, 'triangle', 0.14);
          break;
        default:
          break;
      }
    }
  }

  dispose(): void {
    this.music.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
