import { getMove } from '../engine/moves';
import type { GameEvent } from '../engine/types';
import { MusicPlayer } from './musicPlayer';
import type { TrackId } from './soundtrack';

type Wave = OscillatorType;
export type UiSound = 'move' | 'select' | 'confirm' | 'back' | 'pause' | 'resume' | 'fight';
const STINGERS = new Set<UiSound>(['fight', 'pause', 'resume']);

const THROTTLE_MS = 50;

/** Tiny Web Audio synthesizer for fight sound effects. No asset files. */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private effectsVolume = 1;
  private noise: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();
  private music = new MusicPlayer();
  private track: TrackId = 'menu';
  private musicVolume = 0;
  private uiQuietUntil = 0;
  muted = false;

  setEffectsVolume(volume: number): void {
    this.effectsVolume = volume;
    if (this.ctx && this.effects) {
      this.effects.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.035);
    }
  }

  setMusic(track: TrackId, volume: number): void {
    this.track = track;
    this.musicVolume = volume;
    if (this.ctx && this.master) this.music.play(this.ctx, this.master, track, volume);
  }

  stopMusic(): void {
    this.music.stop();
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
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
    this.effects = this.ctx.createGain();
    this.effects.gain.value = this.effectsVolume;
    this.effects.connect(this.master);
    const length = Math.floor(this.ctx.sampleRate * 0.6);
    this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.setMusic(this.track, this.musicVolume);
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    wave: Wave = 'square',
    volume = 0.25,
    delay = 0,
  ) {
    if (!this.ctx || !this.effects || this.muted || this.effectsVolume === 0) return;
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
    from: number,
    to = from,
    delay = 0,
    type: BiquadFilterType = 'bandpass',
  ) {
    if (!this.ctx || !this.effects || !this.noise || this.muted || this.effectsVolume === 0) return;
    const t = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter).connect(gain).connect(this.effects);
    source.start(t);
    source.stop(t + duration + 0.02);
  }

  /** Each sound id plays at most once per 50 ms. */
  private ready(id: string): boolean {
    const now = performance.now();
    const last = this.lastPlayed.get(id) ?? -Infinity;
    if (now - last < THROTTLE_MS) return false;
    this.lastPlayed.set(id, now);
    return true;
  }

  play(events: readonly GameEvent[]): void {
    if (!this.ctx || this.muted) return;
    for (const event of events) {
      switch (event.type) {
        case 'whoosh':
          if (this.ready('whoosh')) this.hiss(event.weight === 'light' ? 0.09 : 0.14, 0.18, 900, 2600);
          break;
        case 'jump':
          if (this.ready('jump')) this.tone(220, 360, 0.08, 'triangle', 0.1);
          break;
        case 'hit':
          if (!this.ready('hit')) break;
          if (event.weight === 'light') {
            this.tone(180, 70, 0.08, 'square', 0.22);
            this.hiss(0.05, 0.25, 2200);
          } else {
            this.tone(130, 40, 0.16, 'square', 0.3);
            this.hiss(0.1, 0.32, 1400, 500);
          }
          if (event.weight === 'big') this.tone(70, 30, 0.25, 'sine', 0.35);
          break;
        case 'block':
          if (this.ready('block')) {
            this.tone(240, 160, 0.06, 'triangle', 0.22);
            this.hiss(0.05, 0.15, 700);
          }
          break;
        case 'clink':
          if (this.ready('clink')) {
            this.tone(1800, 1700, 0.18, 'triangle', 0.18);
            this.tone(2700, 2600, 0.12, 'sine', 0.1);
          }
          break;
        case 'special': {
          if (!this.ready(`special-${event.moveId}`)) break;
          const style = event.style;
          const move = getMove(event.moveId);
          if (style === 'volt' || move.visual === 'beam' || move.visual === 'pillar')
            this.tone(2400, 900, 0.18, 'sawtooth', 0.11);
          else if (style === 'note')
            // A sung "la-la".
            [523, 659].forEach((f, i) => {
              this.tone(f, f * 1.02, 0.14, 'sine', 0.16, i * 0.11);
            });
          else if (style === 'cable') this.tone(1900, 2600, 0.28, 'sine', 0.07);
          else if (style === 'd20' || style === 'dice')
            // Dice clattering on a table.
            [0, 0.05, 0.09, 0.15, 0.19].forEach((delay, i) => {
              this.tone(1800 - i * 180, 1200 - i * 120, 0.03, 'square', 0.1, delay);
            });
          else if (style === 'mug') this.tone(1300, 1500, 0.12, 'triangle', 0.14);
          else if (style === 'heart')
            [660, 880].forEach((f, i) => {
              this.tone(f, f * 1.05, 0.12, 'sine', 0.12, i * 0.08);
            });
          else if (style === 'skull') this.tone(180, 90, 0.4, 'sawtooth', 0.16);
          else if (style === 'pumpkin')
            [523, 784, 659].forEach((f, i) => {
              this.tone(f, f, 0.08, 'triangle', 0.1, i * 0.05);
            });
          else if (style === 'card') {
            this.hiss(0.06, 0.22, 3200, 5200);
            this.hiss(0.05, 0.16, 2400, 4200, 0.07);
          } else if (style === 'ring') this.tone(1600, 2200, 0.14, 'triangle', 0.12);
          else if (style === 'shockwave') this.tone(90, 40, 0.35, 'sawtooth', 0.25);
          else if (move.effect?.type === 'rising' && move.visual === 'notes')
            this.tone(440, 1320, 0.32, 'triangle', 0.16);
          else if (move.effect?.type === 'rising') this.tone(200, 700, 0.25, 'square', 0.18);
          else if (move.effect?.type === 'heal') this.tone(500, 700, 0.3, 'sine', 0.12);
          else this.hiss(0.15, 0.2, 600, 2400);
          break;
        }
        case 'parry':
          if (this.ready('parry'))
            [1046, 1568].forEach((f, i) => {
              this.tone(f, f, 0.1, 'triangle', 0.18, i * 0.06);
            });
          break;
        case 'heal':
          if (this.ready('heal'))
            [784, 988, 1175].forEach((f, i) => {
              this.tone(f, f, 0.1, 'sine', 0.12, i * 0.07);
            });
          break;
        case 'reflect':
          if (this.ready('reflect')) this.tone(1800, 2600, 0.12, 'triangle', 0.16);
          break;
        case 'armor':
          if (this.ready('armor')) this.tone(150, 120, 0.12, 'square', 0.2);
          break;
        case 'teleport':
        case 'glare':
          if (this.ready('teleport')) this.tone(1200, 300, 0.14, 'sine', 0.15);
          break;
        case 'throw':
          if (this.ready('throw')) this.tone(160, 50, 0.3, 'square', 0.28);
          break;
        case 'knockdown':
          if (this.ready('knockdown')) this.tone(90, 45, 0.2, 'sine', 0.3);
          break;
        case 'projectile_clash':
          if (this.ready('clash')) this.hiss(0.2, 0.3, 3000, 600);
          break;
        case 'combo':
          if (this.ready('combo'))
            this.tone(660 + event.hits * 60, 660 + event.hits * 60, 0.06, 'square', 0.08);
          break;
        case 'combo_finish':
          [523, 659, 784, 1046].forEach((f, i) => {
            this.tone(f, f, 0.1, 'square', 0.12, i * 0.06);
          });
          break;
        case 'round_start':
          [392, 523].forEach((f, i) => {
            this.tone(f, f, 0.14, 'square', 0.14, i * 0.14);
          });
          break;
        case 'fusion_intro':
          this.tone(65, 130, 1.4, 'sawtooth', 0.16);
          [131, 147, 175, 196, 233, 262, 294, 349].forEach((f, i) => {
            this.tone(f, f, 0.22, 'triangle', 0.17, i * 0.16);
          });
          for (const f of [175, 262, 349, 523]) this.tone(f, f, 0.6, 'square', 0.07, 1.32);
          this.hiss(0.45, 0.18, 2200);
          break;
        case 'fight':
          this.tone(784, 784, 0.25, 'square', 0.2);
          this.hiss(0.25, 0.2, 2000);
          break;
        case 'ko':
          this.tone(300, 60, 0.9, 'sawtooth', 0.3);
          this.tone(150, 40, 1.1, 'square', 0.2, 0.1);
          break;
        case 'time_over':
          [523, 392, 262].forEach((f, i) => {
            this.tone(f, f, 0.18, 'square', 0.16, i * 0.18);
          });
          break;
        case 'match_end':
          break;
        case 'boss_telegraph':
          if (this.ready('telegraph'))
            this.tone(
              event.attack === 'eye_beam' ? 900 : 300,
              event.attack === 'eye_beam' ? 1800 : 500,
              0.3,
              'sawtooth',
              0.12,
            );
          break;
        case 'boss_fire':
          if (this.ready('boss_fire'))
            event.attack === 'eye_beam'
              ? this.tone(2000, 800, 0.25, 'sawtooth', 0.14)
              : this.hiss(0.4, 0.35, 1800, 300);
          break;
        case 'boss_slam':
          this.tone(60, 25, 0.6, 'sine', 0.45);
          this.hiss(0.4, 0.35, 500, 80);
          break;
        case 'boss_phase':
          [220, 196, 165].forEach((f, i) => {
            this.tone(f, f, 0.2, 'sawtooth', 0.15, i * 0.15);
          });
          break;
        default:
          break;
      }
    }
  }

  /**
   * Menu sounds. Stingers (fight, pause, resume) briefly silence the generic click sound that the same
   * button press also triggers.
   */
  ui(kind: UiSound): void {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (STINGERS.has(kind)) this.uiQuietUntil = now + 200;
    else if (now < this.uiQuietUntil || !this.ready(`ui-${kind}`)) return;
    switch (kind) {
      case 'move':
        this.tone(1250, 1250, 0.035, 'triangle', 0.06);
        break;
      case 'select':
        this.tone(660, 990, 0.06, 'square', 0.08);
        break;
      case 'confirm':
        [784, 1175].forEach((f, i) => {
          this.tone(f, f, 0.08, 'square', 0.1, i * 0.06);
        });
        break;
      case 'back':
        this.tone(520, 300, 0.1, 'triangle', 0.12);
        break;
      case 'pause':
        [988, 740, 494].forEach((f, i) => {
          this.tone(f, f, 0.07, 'square', 0.1, i * 0.05);
        });
        this.hiss(0.2, 0.1, 2400, 500, 0, 'lowpass');
        break;
      case 'resume':
        [494, 740, 988].forEach((f, i) => {
          this.tone(f, f, 0.07, 'square', 0.1, i * 0.05);
        });
        break;
      case 'fight':
        this.tone(110, 40, 0.35, 'sine', 0.4);
        this.hiss(0.35, 0.28, 3500, 400);
        [196, 294, 392].forEach((f, i) => {
          this.tone(f, f * 1.01, 0.18 + i * 0.08, 'sawtooth', 0.12, i * 0.07);
        });
        this.tone(784, 1568, 0.22, 'square', 0.1, 0.21);
        break;
    }
  }

  /** A dog barks: two quick yips with a breathy edge, on the effects channel. */
  bark(pitch: number, start = 0): void {
    if (!this.ctx || this.muted) return;
    [start, start + 0.17].forEach((delay, i) => {
      const f = pitch * (i ? 0.92 : 1);
      this.tone(f * 1.25, f * 0.7, 0.11, 'sawtooth', 0.16, delay);
      this.tone(f * 0.5, f * 0.35, 0.1, 'square', 0.1, delay);
      this.hiss(0.08, 0.12, f * 3, f * 1.5, delay);
    });
  }

  unlockJingle(): void {
    if (!this.ctx || this.muted) return;
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      this.tone(f, f, 0.14, 'square', 0.14, i * 0.08);
    });
  }
}
