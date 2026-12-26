import { DRUM } from '@shared/music/score';
import type { Chart } from '../engine/chartBuilder';
import type { GameEvent } from '../engine/types';
import { createMusicPlayer } from './music';
import { CLACK } from './remixer';
import { type ScheduledNote, SongScheduler } from './scheduler';
import type { ThemeId } from './soundtrack';

type Wave = OscillatorType;

const VOICE_VOLUME = { lead: 0.16, bass: 0.2, harmony: 0.06, arp: 0.05, drums: 0.2 } as const;
const TICK_MS = 25;
/** Silence between pressing Start and song beat 0. */
export const LEAD_IN_SEC = 0.6;

/**
 * Web Audio for the League: the live remix (scheduled against `currentTime` through the tempo map),
 * the menu loops, and synthesized effects (wood clack, referee whistle, bonk, record scratch, crowd).
 * Music and effects have separate gains under one master; mute silences the master. Pausing suspends
 * the whole AudioContext so the song clock freezes with it.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private effects: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private themes = createMusicPlayer();
  private theme: ThemeId | null = 'menu';
  private scheduler: SongScheduler | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private songStart = 0;
  private musicVolume = 0.7;
  private effectsVolume = 1;
  private muted = false;

  get context(): AudioContext | null {
    return this.ctx;
  }

  /** Browsers only allow audio after a user gesture; call this from one. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.paused) void this.ctx.resume();
      return;
    }
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.35;
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    this.master.connect(limiter).connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicVolume;
    this.musicBus.connect(this.master);
    this.effects = this.ctx.createGain();
    this.effects.gain.value = this.effectsVolume;
    this.effects.connect(this.master);
    const length = Math.floor(this.ctx.sampleRate * 0.8);
    this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.setTheme(this.theme);
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private paused = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master)
      this.master.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.02);
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = volume;
    if (this.ctx && this.musicBus) this.musicBus.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.035);
  }

  setEffectsVolume(volume: number): void {
    this.effectsVolume = volume;
    if (this.ctx && this.effects) this.effects.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.035);
  }

  /** Loops a menu theme (null for silence, e.g. during a match). */
  setTheme(theme: ThemeId | null): void {
    this.theme = theme;
    if (!this.ctx || !this.musicBus) return;
    if (theme) this.themes.play(this.ctx, this.musicBus, theme, 0.8);
    else this.themes.stop();
  }

  /** Starts the live remix; returns false without an AudioContext (the UI then uses a wall clock). */
  startSong(chart: Chart, options: { swing?: number; cheerOnZa?: boolean }): boolean {
    this.stopSong();
    this.setTheme(null);
    if (!this.ctx) return false;
    this.paused = false;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.songStart = this.ctx.currentTime + LEAD_IN_SEC;
    this.scheduler = new SongScheduler(chart, this.songStart, options);
    const tick = () => {
      if (this.ctx && this.scheduler)
        this.scheduler.tick(this.ctx.currentTime, (note, when, sec) => this.note(note, when, sec));
    };
    tick();
    this.timer = setInterval(tick, TICK_MS);
    return true;
  }

  stopSong(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.scheduler = null;
  }

  /** Seconds since song beat 0 on the audio clock (before the calibration offset). */
  songTime(): number | null {
    return this.ctx && this.scheduler ? this.ctx.currentTime - this.songStart : null;
  }

  /** Freezes everything (song clock included) by suspending the AudioContext. */
  pause(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx) return;
    if (paused) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private get silent(): boolean {
    return !this.ctx || !this.effects || this.muted || this.effectsVolume === 0;
  }

  private osc(
    target: AudioNode,
    freq: number,
    endFreq: number,
    duration: number,
    wave: Wave,
    volume: number,
    when: number,
    attack = 0.005,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, when);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), when + duration);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(duration, attack + 0.01));
    osc.connect(gain).connect(target);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  private noiseBurst(
    target: AudioNode,
    duration: number,
    volume: number,
    filterFreq: number,
    when: number,
    type: BiquadFilterType = 'bandpass',
  ): void {
    if (!this.ctx || !this.noise) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter).connect(gain).connect(target);
    source.start(when);
    source.stop(when + duration + 0.02);
  }

  /** One scheduled note of the remix on the music bus. */
  private note(note: ScheduledNote, when: number, seconds: number): void {
    const bus = this.musicBus;
    if (!bus) return;
    const velocity = note.velocity / 127;
    if (note.voice === 'drums') {
      this.drum(bus, note.pitch, velocity, when);
      return;
    }
    const freq = 440 * 2 ** ((note.pitch - 69) / 12);
    const volume = VOICE_VOLUME[note.voice] * velocity;
    if (note.hum) {
      this.osc(bus, freq, freq, seconds, 'sine', volume * 0.8, when, 0.04);
      return;
    }
    const wave: Wave =
      note.voice === 'lead'
        ? note.kit.wave
        : note.voice === 'bass'
          ? 'triangle'
          : note.voice === 'arp'
            ? 'square'
            : note.kit.rock
              ? 'sawtooth'
              : 'triangle';
    this.osc(
      bus,
      freq,
      freq,
      Math.max(0.05, seconds),
      wave,
      volume,
      when,
      note.voice === 'harmony' ? 0.02 : 0.006,
    );
  }

  private drum(bus: AudioNode, pitch: number, velocity: number, when: number): void {
    const v = VOICE_VOLUME.drums * velocity;
    switch (pitch) {
      case CLACK:
        this.osc(bus, 1250, 1100, 0.05, 'triangle', v * 1.6, when, 0.002);
        this.noiseBurst(bus, 0.03, v * 0.8, 2600, when);
        break;
      case DRUM.kick:
        this.osc(bus, 130, 42, 0.16, 'sine', v * 1.6, when, 0.002);
        break;
      case DRUM.snare:
        this.noiseBurst(bus, 0.12, v, 1800, when);
        this.osc(bus, 185, 185, 0.06, 'triangle', v * 0.5, when, 0.002);
        break;
      case DRUM.hat:
        this.noiseBurst(bus, 0.035, v * 0.5, 7500, when, 'highpass');
        break;
      case DRUM.openHat:
        this.noiseBurst(bus, 0.18, v * 0.45, 7000, when, 'highpass');
        break;
      case DRUM.crash:
        this.noiseBurst(bus, 0.6, v * 0.6, 5000, when, 'highpass');
        break;
      default: {
        const tom = pitch === DRUM.lowTom ? 110 : pitch === DRUM.midTom ? 147 : 196;
        this.osc(bus, tom * 1.3, tom, 0.18, 'sine', v * 1.3, when, 0.002);
      }
    }
  }

  private fx(freq: number, endFreq: number, duration: number, wave: Wave, volume: number, delay = 0): void {
    if (this.silent || !this.ctx || !this.effects) return;
    this.osc(this.effects, freq, endFreq, duration, wave, volume, this.ctx.currentTime + delay);
  }

  private hiss(
    duration: number,
    volume: number,
    freq: number,
    delay = 0,
    type: BiquadFilterType = 'bandpass',
  ): void {
    if (this.silent || !this.ctx || !this.effects) return;
    this.noiseBurst(this.effects, duration, volume, freq, this.ctx.currentTime + delay, type);
  }

  /** The referee's two-tone pea whistle. */
  whistle(long = false): void {
    for (let i = 0; i < 6; i++)
      this.fx(
        2900 + (i % 2) * 260,
        2900 + (i % 2) * 260,
        long ? 0.09 : 0.05,
        'sine',
        0.08,
        i * (long ? 0.06 : 0.035),
      );
  }

  private bonk(): void {
    this.fx(240, 90, 0.18, 'sine', 0.3);
    this.hiss(0.08, 0.15, 900);
  }

  private scratch(): void {
    this.fx(900, 180, 0.22, 'sawtooth', 0.06);
    this.hiss(0.22, 0.12, 1400);
  }

  cheer(): void {
    for (let i = 0; i < 4; i++) this.hiss(0.5, 0.06, 1200 + i * 500, i * 0.05);
  }

  private arpeggio(freqs: number[], step: number, wave: Wave, volume: number): void {
    freqs.forEach((freq, i) => {
      this.fx(freq, freq, step * 1.6, wave, volume, i * step);
    });
  }

  /** The Grand Final's fusion: a rising drone, a climbing run and a bright chord as the boss appears. */
  fusion(): void {
    this.fx(65, 130, 1.4, 'sawtooth', 0.16);
    [131, 147, 175, 196, 233, 262, 294, 349].forEach((f, i) => {
      this.fx(f, f, 0.22, 'triangle', 0.17, i * 0.16);
    });
    for (const f of [175, 262, 349, 523]) this.fx(f, f, 0.6, 'square', 0.07, 1.32);
    this.hiss(0.45, 0.18, 2200, 1.32);
  }

  /** A tap on an empty beat or menu blip. */
  blip(): void {
    this.fx(880, 880, 0.05, 'square', 0.06);
  }

  play(events: readonly GameEvent[]): void {
    if (this.silent) return;
    for (const event of events) {
      switch (event.type) {
        case 'judged':
          if (event.judgment === 'miss') this.bonk();
          else if (event.saved === 'frost') this.arpeggio([1568, 2093, 2637], 0.04, 'sine', 0.08);
          else if (event.action === 'slam') this.fx(220, 70, 0.12, 'square', event.emphasis ? 0.22 : 0.14);
          else if (event.action === 'freeze') this.arpeggio([2093, 2637], 0.03, 'sine', 0.07);
          else if (event.action !== 'hold')
            this.fx(
              event.judgment === 'perfect' ? 1600 : 1100,
              900,
              0.05,
              'triangle',
              event.emphasis ? 0.18 : 0.1,
            );
          break;
        case 'hold_blocked':
          this.fx(160, 140, 0.15, 'square', 0.12);
          this.arpeggio([660, 990], 0.05, 'square', 0.06);
          break;
        case 'd20':
          for (let i = 0; i < 4; i++) this.hiss(0.03, 0.15, 3000, i * 0.05);
          if (event.saved) this.arpeggio([784, 988, 1175, event.hype ? 1568 : 1175], 0.05, 'square', 0.08);
          break;
        case 'fumble':
          this.scratch();
          break;
        case 'colour_meter_full':
          // Chime: the meter is charged.
          this.arpeggio([1319, 1760], 0.06, 'sine', 0.09);
          break;
        case 'colour_spawn':
          this.fx(1568, 1568, 0.12, 'sine', 0.06);
          break;
        case 'colour_collected':
          this.arpeggio(
            event.complete ? [1046, 1319, 1568, 2093, 2637] : [1568, 2093, 2637],
            0.04,
            'triangle',
            0.1,
          );
          this.hiss(0.18, 0.05, 6000);
          break;
        case 'colour_lost':
          this.fx(660, 330, 0.4, 'sine', 0.07);
          break;
        case 'collect_fumble':
          if (event.absorbed) this.arpeggio([660, 990], 0.05, 'square', 0.05);
          else this.fx(200, 120, 0.1, 'sine', 0.16);
          break;
        case 'cue':
          switch (event.cue.type) {
            case 'count':
              this.whistle(event.cue.count === 4);
              break;
            case 'tempo_warning':
              this.whistle(false);
              break;
            case 'reverse_warning':
              this.arpeggio([392, 330, 392, 330], 0.07, 'sawtooth', 0.06);
              break;
            case 'boss_foul':
              this.fx(180, 360, 0.45, 'sawtooth', 0.12);
              this.fx(185, 365, 0.45, 'square', 0.06);
              break;
            case 'd20_roll':
              for (let i = 0; i < 6; i++) this.hiss(0.03, 0.15, 2800, i * 0.06);
              break;
            case 'new_move':
              this.arpeggio([523, 784, 1046], 0.06, 'square', 0.07);
              break;
            default:
              break;
          }
          break;
        case 'match_end':
          if (event.result.cleared || event.result.mode === 'endless') {
            this.cheer();
            this.arpeggio([523, 659, 784, 1046], 0.09, 'square', 0.1);
          } else this.arpeggio([392, 370, 349, 330], 0.14, 'triangle', 0.12);
          break;
      }
    }
  }

  /** A Dog Referee barks: two quick yips on the effects channel. */
  bark(pitch: number): void {
    if (this.silent) return;
    [0, 0.17].forEach((delay, i) => {
      const f = pitch * (i ? 0.92 : 1);
      this.fx(f * 1.25, f * 0.7, 0.11, 'sawtooth', 0.14, delay);
      this.hiss(0.08, 0.1, f * 3, delay);
    });
  }

  dispose(): void {
    this.stopSong();
    this.themes.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
