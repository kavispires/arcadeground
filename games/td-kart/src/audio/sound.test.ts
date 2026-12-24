import { afterEach, describe, expect, it, vi } from 'vitest';
import { SoundEngine } from './sound';

/** A minimal Web Audio stand-in that records each oscillator's start frequency and time. */
function fakeAudio() {
  const tones: { freq: number; at: number }[] = [];
  const ctx = { currentTime: 0 };
  const param = () => ({
    value: 0,
    setValueAtTime: (value: number, at: number) => tones.push({ freq: value, at }),
    exponentialRampToValueAtTime: () => undefined,
    setTargetAtTime: () => undefined,
  });
  const node = () => ({
    connect: (next: unknown) => next,
    start: () => undefined,
    stop: () => undefined,
    gain: param(),
    frequency: param(),
    playbackRate: param(),
    threshold: param(),
    ratio: param(),
  });
  class FakeContext {
    state = 'running';
    sampleRate = 44100;
    destination = node();
    get currentTime() {
      return ctx.currentTime;
    }
    createGain = node;
    createOscillator = node;
    createBiquadFilter = node;
    createDynamicsCompressor = node;
    createBufferSource = node;
    createBuffer = (_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
      copyToChannel: () => undefined,
    });
    resume = () => Promise.resolve();
  }
  vi.stubGlobal('window', { AudioContext: FakeContext });
  return { ctx, tones };
}

const ROULETTE = new Set([1319, 1568, 1760]);

describe('item roulette sound', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('ticks while the roulette spins, slowing down as it settles, and stops with it', () => {
    const { ctx, tones } = fakeAudio();
    const sound = new SoundEngine();
    sound.unlock();
    const ticks = () => tones.filter((t) => ROULETTE.has(t.freq)).map((t) => t.at);

    for (let frame = 0; frame <= 72; frame++) {
      ctx.currentTime = frame / 60;
      sound.setRoulette(1 - frame / 72);
    }
    const times = ticks();
    expect(times.length).toBeGreaterThanOrEqual(8);
    const first = times[1] - times[0];
    const last = times[times.length - 1] - times[times.length - 2];
    expect(last).toBeGreaterThan(first);

    const count = times.length;
    for (let frame = 73; frame < 120; frame++) {
      ctx.currentTime = frame / 60;
      sound.setRoulette(null);
    }
    expect(ticks().length).toBe(count);
  });

  it('stays silent when muted', () => {
    const { ctx, tones } = fakeAudio();
    const sound = new SoundEngine();
    sound.unlock();
    sound.muted = true;
    for (let frame = 0; frame < 60; frame++) {
      ctx.currentTime = frame / 60;
      sound.setRoulette(0.5);
    }
    expect(tones.some((t) => ROULETTE.has(t.freq))).toBe(false);
  });
});
