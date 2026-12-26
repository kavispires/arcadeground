import type { GameEvent } from '../engine/types';
import { createMusicPlayer } from './music';
import type { TrackId } from './soundtrack';

type Wave = OscillatorType;

/** Explosions inside this window share one voice budget, so a big chain never clips. */
const BOOM_WINDOW_SEC = 0.12;
const BOOMS_PER_WINDOW = 3;

/**
 * Synthesized Web Audio effects for Kabum! plus the soundtrack, on separate gains under one master.
 * No asset files; mute and both volume settings apply live.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private effectsVolume = 1;
  private noise: AudioBuffer | null = null;
  private music = createMusicPlayer();
  private track: TrackId | null = 'menu';
  private musicVolume = 0;
  private musicRate = 1;
  private boomWindowStart = -Infinity;
  private boomsInWindow = 0;
  muted = false;

  setEffectsVolume(volume: number): void {
    this.effectsVolume = volume;
    if (this.ctx && this.effects) this.effects.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.035);
  }

  /**
   * Loops a song on its own gain; switching tracks restarts it, the same track only changes the volume.
   * `null` stops the song, so the next track (even the same one) starts from the top.
   */
  setMusic(track: TrackId | null, volume: number): void {
    this.track = track;
    this.musicVolume = volume;
    if (track === null) this.music.stop();
    else if (this.ctx && this.master) this.music.play(this.ctx, this.master, track, volume);
  }

  /** Speeds the song up (and back down) without restarting it. */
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
    this.setMusic(this.track, this.musicVolume);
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

  /** A deep thump plus a noise crack; chained and stacked blasts get quieter instead of piling up. */
  private boom(chained: boolean, size: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.boomWindowStart > BOOM_WINDOW_SEC) {
      this.boomWindowStart = now;
      this.boomsInWindow = 0;
    }
    if (this.boomsInWindow >= BOOMS_PER_WINDOW) return;
    const damp = 1 / (1 + this.boomsInWindow);
    this.boomsInWindow += 1;
    const big = Math.min(1, size / 12);
    this.tone(150 + big * 30, 38, 0.42, 'sine', (chained ? 0.3 : 0.42) * damp);
    this.hiss(0.32 + big * 0.18, (chained ? 0.3 : 0.42) * damp, 900, 0, 'lowpass');
    this.hiss(0.12, 0.18 * damp, 3200);
  }

  play(events: readonly GameEvent[]): void {
    if (this.silent) return;
    let coins = 0;
    let blocks = 0;
    for (const event of events) {
      switch (event.type) {
        case 'fusion_intro':
          this.tone(65, 130, 1.4, 'sawtooth', 0.16);
          [131, 147, 175, 196, 233, 262, 294, 349].forEach((f, i) => {
            this.tone(f, f, 0.22, 'triangle', 0.17, i * 0.16);
          });
          for (const f of [175, 262, 349, 523]) this.tone(f, f, 0.6, 'square', 0.07, 1.32);
          this.hiss(0.45, 0.18, 2200, 1.32);
          break;
        case 'round_intro':
          this.tone(523, 523, 0.1, 'square', 0.1);
          this.tone(523, 523, 0.1, 'square', 0.1, 0.5);
          break;
        case 'round_start':
          this.arpeggio([523, 784, 1046], 0.06, 'square', 0.14);
          break;
        case 'hurry_up':
        case 'fever_start':
        case 'tiebreak_start':
          this.arpeggio([880, 660, 880, 660, 880], 0.08, 'square', 0.12);
          break;
        case 'pressure_block':
          this.tone(220, 70, 0.12, 'square', 0.1);
          break;
        case 'bomb_placed':
          this.tone(320, 180, 0.07, 'triangle', 0.18);
          break;
        case 'bomb_exploded':
          this.boom(event.chained, event.flameTiles);
          break;
        case 'block_destroyed':
          if (blocks++ < 2) this.hiss(0.14, 0.12, 2200);
          break;
        case 'bomb_kicked':
          this.tone(200, 520, 0.08, 'square', 0.16);
          break;
        case 'bomb_punched':
          this.hiss(0.06, 0.2, 1500);
          this.tone(260, 600, 0.1, 'square', 0.14);
          break;
        case 'bomb_lifted':
          this.tone(300, 600, 0.1, 'triangle', 0.14);
          break;
        case 'bomb_thrown':
          this.tone(600, 260, 0.18, 'triangle', 0.14);
          break;
        case 'bomb_bounced':
        case 'bomb_landed':
          this.tone(180, 110, 0.06, 'square', 0.12);
          break;
        case 'bomb_stopped':
          this.tone(400, 300, 0.05, 'square', 0.12);
          break;
        case 'bomber_stunned':
          this.arpeggio([1200, 900, 1200, 900], 0.05, 'triangle', 0.1);
          break;
        case 'line_bomb':
          for (let i = 0; i < Math.min(event.count, 5); i++)
            this.tone(300 + i * 60, 180, 0.06, 'triangle', 0.12, i * 0.04);
          break;
        case 'remote_detonate':
          this.tone(1600, 1600, 0.04, 'square', 0.1);
          this.tone(2000, 2000, 0.04, 'square', 0.1, 0.05);
          break;
        case 'powerup_collected':
          if (event.powerUp === 'skull_curse') break;
          if (event.powerUp === 'slow_down') this.arpeggio([660, 520, 400], 0.06, 'square', 0.12);
          else this.arpeggio([660, 880, 1100, 1320], 0.045, 'square', 0.12);
          break;
        case 'curse_applied':
        case 'curse_transferred':
          this.arpeggio([300, 283, 267, 252], 0.09, 'sawtooth', 0.1);
          break;
        case 'skull_bounced':
          this.tone(500, 900, 0.12, 'triangle', 0.1);
          break;
        case 'heart_lost':
          this.hiss(0.2, 0.25, 2000);
          this.tone(900, 220, 0.25, 'triangle', 0.15);
          break;
        case 'swap':
        case 'warp':
          this.tone(400, 1600, 0.18, 'sine', 0.14);
          break;
        case 'boss_shimmer':
          this.arpeggio([880, 1175, 880, 1175, 880], 0.08, 'triangle', 0.1);
          break;
        case 'boss_warp':
          this.tone(1800, 200, 0.22, 'sine', 0.16);
          if (event.bombs > 0) this.tone(220, 110, 0.2, 'square', 0.12, 0.1);
          break;
        case 'boss_hit':
          this.hiss(0.25, 0.3, 1500);
          this.tone(300, 90, 0.4, 'sawtooth', 0.18);
          break;
        case 'bomber_ko':
          this.tone(700, 80, 0.55, 'sawtooth', 0.18);
          this.hiss(0.3, 0.2, 700);
          break;
        case 'coin_collected':
          if (coins++ > 1) break;
          if (event.kind === 'bag') this.arpeggio([988, 1319, 1568, 1976], 0.05, 'square', 0.12);
          else this.arpeggio(event.kind === 'bronze' ? [988, 1319] : [1175, 1568, 1976], 0.05, 'square', 0.1);
          break;
        case 'coins_dropped':
          this.arpeggio([1319, 1175, 988, 784], 0.04, 'square', 0.1);
          break;
        case 'parachute_incoming':
          this.tone(1400, 900, 0.2, 'sine', 0.06);
          break;
        case 'respawn':
          this.arpeggio([392, 523, 659], 0.06, 'triangle', 0.12);
          break;
        case 'round_end':
          if (event.draw) this.arpeggio([392, 370, 349], 0.14, 'triangle', 0.14);
          else this.arpeggio([523, 659, 784, 1046], 0.09, 'square', 0.13);
          break;
        case 'match_end':
          if (event.winnerId === 'p1') this.winJingle();
          else this.loseJingle();
          break;
        default:
          break;
      }
    }
  }

  /** A short major fanfare over a rising bass: the player won the match. */
  private winJingle(): void {
    const lead: [number, number, number][] = [
      [523, 0, 0.12],
      [659, 0.12, 0.12],
      [784, 0.24, 0.12],
      [1046, 0.36, 0.3],
      [784, 0.72, 0.12],
      [1046, 0.84, 0.9],
    ];
    for (const [f, at, len] of lead) this.tone(f, f, len, 'square', 0.13, at);
    for (const [f, at] of [
      [131, 0],
      [196, 0.36],
      [262, 0.84],
    ] as const)
      this.tone(f, f, 0.34, 'triangle', 0.2, at);
    for (const f of [659, 784]) this.tone(f, f, 0.9, 'square', 0.06, 0.84);
  }

  /** A short minor tumble that sags at the end: the player lost (or drew) the match. */
  private loseJingle(): void {
    const lead: [number, number, number][] = [
      [392, 0, 0.22],
      [370, 0.26, 0.22],
      [349, 0.52, 0.22],
      [330, 0.78, 0.8],
    ];
    for (const [f, at, len] of lead) this.tone(f, f * (len > 0.5 ? 0.94 : 1), len, 'square', 0.12, at);
    for (const [f, at] of [
      [98, 0],
      [87, 0.52],
      [82, 0.78],
    ] as const)
      this.tone(f, f, 0.4, 'triangle', 0.2, at);
  }

  /** A dog barks: two quick yips with a breathy edge, on the effects channel. */
  bark(pitch: number, start = 0): void {
    if (this.silent) return;
    [start, start + 0.17].forEach((delay, i) => {
      const f = pitch * (i ? 0.92 : 1);
      this.tone(f * 1.25, f * 0.7, 0.11, 'sawtooth', 0.16, delay);
      this.tone(f * 0.5, f * 0.35, 0.1, 'square', 0.1, delay);
      this.hiss(0.08, 0.12, f * 3, delay);
    });
  }

  dispose(): void {
    this.music.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
