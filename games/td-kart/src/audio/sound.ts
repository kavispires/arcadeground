import type { GameEvent } from '../engine/types';
import { createMusicPlayer } from './music';
import type { SongId } from './soundtrack';

type Wave = OscillatorType;

/** A bright four-note cycle for the roulette ticks. */
const ROULETTE_NOTES = [1319, 1568, 1760, 1568];

/**
 * Synthesized Web Audio effects for TD Kart (engine hum, drifts, items, callouts) plus the soundtrack, on
 * separate music/effects gains under one master. No asset files; mute and both volumes apply live.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private effectsVolume = 1;
  private noise: AudioBuffer | null = null;
  private music = createMusicPlayer();
  private song: SongId | null = 'menu';
  /** The boss fusion's riser and impact, on their own gain so a skip or pause can cut them. */
  private fusionBus: GainNode | null = null;
  private musicVolume = 0;
  private musicRate = 1;
  private nextRouletteTick = 0;
  private rouletteStep = 0;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private nextAlarm = 0;
  private alarmStep = 0;
  private rocketGain: GainNode | null = null;
  private rocketNodes: AudioScheduledSourceNode[] = [];
  /** The id of the kart whose events get the louder, personal sounds. */
  playerId = 'p1';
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

  /** Stops the soundtrack, so the next `setMusic` starts its song from the top (after the boss fusion). */
  stopMusic(): void {
    this.song = null;
    this.musicVolume = 0;
    this.music.stop();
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

  /**
   * The player's engine drone: pitch follows speed (0..1+), silent when `speed` is null (menus, pause).
   */
  setEngine(speed: number | null): void {
    if (!this.ctx || !this.effects) return;
    const t = this.ctx.currentTime;
    if (speed === null || this.silent) {
      this.engineGain?.gain.setTargetAtTime(0, t, 0.05);
      return;
    }
    if (!this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.effects);
      this.engineOsc.start();
    }
    const s = Math.max(0, Math.min(1.4, speed));
    this.engineOsc.frequency.setTargetAtTime(55 + s * 120, t, 0.06);
    this.engineGain?.gain.setTargetAtTime(0.035 + s * 0.03, t, 0.08);
  }

  /**
   * The item roulette's slot-machine ticking while the player's box spins. `left` is the share of the spin
   * still to go (1 → 0): ticks start fast and slow down as it settles. Null stops it (no spin, pause).
   */
  setRoulette(left: number | null): void {
    if (left === null || !this.ctx || this.silent) {
      this.nextRouletteTick = 0;
      this.rouletteStep = 0;
      return;
    }
    const t = this.ctx.currentTime;
    if (this.nextRouletteTick === 0) this.nextRouletteTick = t;
    if (t < this.nextRouletteTick) return;
    const note = ROULETTE_NOTES[this.rouletteStep % ROULETTE_NOTES.length];
    this.tone(note, note * 0.98, 0.045, 'square', 0.07);
    this.rouletteStep += 1;
    this.nextRouletteTick =
      Math.max(t, this.nextRouletteTick) + 0.05 + (1 - Math.max(0, Math.min(1, left))) * 0.09;
  }

  /** The leader's two-tone alarm while a Pão de Queijo Voador is about to land on them. */
  setAlarm(on: boolean): void {
    if (!on || !this.ctx || this.silent) {
      this.nextAlarm = 0;
      this.alarmStep = 0;
      return;
    }
    const t = this.ctx.currentTime;
    if (t < this.nextAlarm) return;
    const f = this.alarmStep % 2 === 0 ? 1480 : 1110;
    this.tone(f, f, 0.16, 'square', 0.09);
    this.alarmStep += 1;
    this.nextAlarm = t + 0.2;
  }

  /** The rojão's roar (looping noise + a growling saw) while the player rides one; off on pause. */
  setRocket(on: boolean): void {
    if (!this.ctx || !this.effects) return;
    const t = this.ctx.currentTime;
    if (!on || this.silent) {
      if (this.rocketGain) {
        const gain = this.rocketGain;
        const nodes = this.rocketNodes;
        gain.gain.setTargetAtTime(0, t, 0.06);
        window.setTimeout(() => {
          for (const n of nodes) n.stop();
          gain.disconnect();
        }, 400);
        this.rocketGain = null;
        this.rocketNodes = [];
      }
      return;
    }
    if (this.rocketGain || !this.noise) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.effects);
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.7;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.value = 0.5;
    source.connect(filter).connect(noiseGain).connect(gain);
    const growl = this.ctx.createOscillator();
    growl.type = 'sawtooth';
    growl.frequency.value = 70;
    const growlGain = this.ctx.createGain();
    growlGain.gain.value = 0.25;
    growl.connect(growlGain).connect(gain);
    source.start();
    growl.start();
    gain.gain.setTargetAtTime(0.22, t, 0.05);
    this.rocketGain = gain;
    this.rocketNodes = [source, growl];
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    wave: Wave = 'square',
    volume = 0.2,
    delay = 0,
    out?: AudioNode,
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
    osc.connect(gain).connect(out ?? this.effects);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private hiss(
    duration: number,
    volume: number,
    filterFreq: number,
    delay = 0,
    type: BiquadFilterType = 'bandpass',
    out?: AudioNode,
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
    source
      .connect(filter)
      .connect(gain)
      .connect(out ?? this.effects);
    source.start(t);
    source.stop(t + duration + 0.02);
  }

  private arpeggio(notes: number[], step: number, wave: Wave = 'square', volume = 0.12) {
    notes.forEach((note, i) => {
      this.tone(note, note, step * 1.6, wave, volume, i * step);
    });
  }

  /** The fusion: a rising sweep under the converging friends, then the impact as the boss appears. */
  private fusion(): void {
    if (this.silent || !this.ctx || !this.effects) return;
    this.cutFusion();
    const bus = this.ctx.createGain();
    bus.connect(this.effects);
    this.fusionBus = bus;
    this.tone(70, 420, 1.55, 'sawtooth', 0.12, 0, bus);
    this.tone(140, 840, 1.55, 'triangle', 0.1, 0, bus);
    [262, 294, 330, 392, 440, 523, 587, 659].forEach((f, i) => {
      this.tone(f, f, 0.18, 'triangle', 0.12, 0.35 + i * 0.14, bus);
    });
    this.hiss(1.5, 0.09, 1800, 0.1, 'highpass', bus);
    this.tone(110, 38, 0.9, 'sine', 0.5, 1.6, bus);
    this.hiss(0.7, 0.3, 900, 1.6, 'lowpass', bus);
    this.hiss(0.35, 0.16, 4200, 1.6, 'bandpass', bus);
    for (const f of [175, 262, 349, 523]) this.tone(f, f, 0.8, 'square', 0.06, 1.62, bus);
  }

  /** Fades out whatever is left of the fusion sounds (skipped, paused or over). */
  cutFusion(): void {
    const bus = this.fusionBus;
    if (!bus || !this.ctx) return;
    bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    window.setTimeout(() => bus.disconnect(), 400);
    this.fusionBus = null;
  }

  play(events: readonly GameEvent[]): void {
    if (this.silent) return;
    const me = this.playerId;
    let coins = 0;
    for (const e of events) {
      const mine = 'kartId' in e && e.kartId === me;
      switch (e.type) {
        case 'fusion':
          this.fusion();
          break;
        case 'fusion_end':
          if (e.skipped) this.cutFusion();
          break;
        case 'countdown':
          this.tone(440, 440, 0.18, 'square', 0.14);
          break;
        case 'go':
          this.tone(880, 880, 0.5, 'square', 0.16);
          break;
        case 'lap':
          if (!mine) break;
          if (e.final) this.arpeggio([659, 784, 988, 1319, 988, 1319], 0.07, 'square', 0.12);
          else this.arpeggio([784, 988, 1175], 0.07, 'square', 0.12);
          break;
        case 'finish':
          if (mine) this.arpeggio([523, 659, 784, 1046, 1319], 0.09, 'square', 0.14);
          break;
        case 'hop':
          if (mine) this.tone(300, 520, 0.08, 'square', 0.08);
          break;
        case 'drift_spark':
          if (mine) this.tone(1400, 1800, 0.08, 'triangle', 0.08);
          break;
        case 'mini_turbo':
          if (mine) {
            this.hiss(0.3, 0.16, 1800);
            this.tone(220, 660, 0.3, 'sawtooth', 0.1);
          }
          break;
        case 'boost':
          if (mine) {
            this.hiss(0.35, 0.18, 1400);
            this.tone(180, 520, 0.35, 'sawtooth', 0.1);
          }
          break;
        case 'jump':
          if (mine) this.tone(260, 700, 0.25, 'triangle', 0.12);
          break;
        case 'land':
          if (mine) this.hiss(0.12, 0.12, 500, 0, 'lowpass');
          break;
        case 'item_box':
          if (mine) this.hiss(0.08, 0.1, 3000);
          break;
        case 'item_got':
          if (mine) this.arpeggio([988, 1319], 0.05, 'square', 0.1);
          break;
        case 'item_use':
          if (e.item === 'pao_de_queijo') {
            // Everyone hears it take off: it is coming for the leader.
            this.hiss(0.9, mine ? 0.2 : 0.12, 1200, 0, 'bandpass');
            this.tone(260, 1100, 0.8, 'triangle', mine ? 0.12 : 0.07);
            break;
          }
          if (!mine) break;
          if (e.item === 'rojao') {
            this.hiss(0.5, 0.25, 2400, 0, 'highpass');
            this.tone(150, 900, 0.5, 'sawtooth', 0.12);
            break;
          }
          if (e.item === 'mushroom') this.tone(200, 600, 0.25, 'sawtooth', 0.12);
          else if (e.item === 'star')
            this.arpeggio([523, 659, 784, 1046, 784, 1046, 1319], 0.06, 'square', 0.1);
          else if (e.item === 'lightning') {
            this.hiss(0.5, 0.25, 900);
            this.tone(1200, 60, 0.5, 'sawtooth', 0.12);
          } else if (e.item === 'feather') this.tone(500, 1200, 0.3, 'triangle', 0.12);
          else this.tone(700, 400, 0.1, 'square', 0.1);
          break;
        case 'shell_bounce':
          this.tone(900, 700, 0.05, 'square', 0.06);
          break;
        case 'shell_break':
          this.hiss(0.15, 0.12, 2400);
          break;
        case 'hit':
          if (mine) {
            this.hiss(0.25, 0.25, 1600);
            this.tone(600, 120, 0.35, 'sawtooth', 0.14);
          } else {
            this.hiss(0.12, 0.08, 1600);
          }
          break;
        case 'spin':
          if (mine) this.arpeggio([900, 700, 900, 700], 0.06, 'triangle', 0.08);
          break;
        case 'bump':
          if (mine) this.tone(160, 90, 0.1, 'square', 0.14);
          break;
        case 'wall':
          if (mine) this.tone(120, 70, 0.1, 'square', 0.14);
          break;
        case 'coin':
          if (mine && coins++ < 2) this.arpeggio([1319, 1976], 0.045, 'square', 0.1);
          break;
        case 'coins_lost':
          if (mine) this.arpeggio([1319, 1175, 988], 0.04, 'square', 0.08);
          break;
        case 'rescue':
          if (mine) this.tone(800, 200, 0.6, 'triangle', 0.12);
          break;
        case 'rescue_done':
          if (mine) this.arpeggio([392, 523, 659], 0.06, 'triangle', 0.1);
          break;
        case 'wrong_way':
          if (mine) this.arpeggio([440, 330, 440, 330], 0.1, 'square', 0.1);
          break;
        case 'pao_blast': {
          const near = e.hits.includes(me);
          this.tone(120, 32, 0.9, 'sine', near ? 0.55 : 0.3);
          this.hiss(0.7, near ? 0.4 : 0.2, 700, 0, 'lowpass');
          this.hiss(0.3, near ? 0.18 : 0.1, 3200);
          break;
        }
        case 'rojao_end':
          if (mine) {
            this.hiss(0.35, 0.18, 1400);
            this.tone(500, 180, 0.35, 'sawtooth', 0.1);
          }
          break;
        case 'boss_telegraph':
          this.arpeggio([880, 1175, 880, 1175], 0.08, 'triangle', 0.1);
          break;
        case 'boss_attack':
          this.hiss(0.3, 0.2, 800);
          this.tone(300, 90, 0.4, 'sawtooth', 0.12);
          break;
        default:
          break;
      }
    }
  }

  /** A dog official barks: two quick yips. */
  bark(pitch: number, start = 0): void {
    if (this.silent) return;
    [start, start + 0.17].forEach((delay, i) => {
      const f = pitch * (i ? 0.92 : 1);
      this.tone(f * 1.25, f * 0.7, 0.11, 'sawtooth', 0.14, delay);
      this.hiss(0.08, 0.1, f * 3, delay);
    });
  }

  dispose(): void {
    this.music.stop();
    for (const n of this.rocketNodes) n.stop();
    this.rocketNodes = [];
    this.engineOsc?.stop();
    void this.ctx?.close();
    this.ctx = null;
    this.engineOsc = null;
  }
}
