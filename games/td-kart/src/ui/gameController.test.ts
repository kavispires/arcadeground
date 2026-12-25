import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameController } from './gameController';

const config = {
  mode: 'single_race',
  trackId: 'bias_pitch',
  cc: '100cc',
  playerRacer: 'kavis',
  cpuRacers: ['bia'],
  equalStats: false,
  seed: 1,
} as const;

/** A connected Xbox-layout pad with the given button indices held. */
function stubPad(...held: number[]) {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i), value: 0 }));
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, buttons, axes: [0, 0] }] });
}

const showdown = { ...config, mode: 'boss_showdown', trackId: 'fliperama_prism', cpuRacers: [] } as const;

describe('GameController', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('maps the Xbox pad: B brakes and X uses the item', () => {
    const c = new GameController(config);
    stubPad(1);
    c.pollGamepad();
    expect(c.currentInput()).toMatchObject({ brake: true, itemPressed: false });
    stubPad(2);
    c.pollGamepad();
    expect(c.currentInput()).toMatchObject({ brake: false, itemPressed: true });
  });

  it('auto-gas accelerates unless the brake is held', () => {
    const c = new GameController(config);
    expect(c.currentInput().accel).toBe(false);
    c.autoGas = true;
    expect(c.currentInput().accel).toBe(true);
    c.setTouch('brake', true);
    expect(c.currentInput()).toMatchObject({ accel: false, brake: true });
  });

  it('a held item key fires once, and only on a fresh press', () => {
    const c = new GameController(config);
    c.keyDown('Space', false);
    expect(c.currentInput().itemPressed).toBe(true);
    c.advance(1 / 60);
    c.keyDown('Space', true);
    expect(c.currentInput().itemPressed).toBe(false);
  });

  it('pause keys toggle pause, freeze the clock and drop held controls', () => {
    const c = new GameController(config);
    c.keyDown('ArrowRight', false);
    c.keyDown('KeyP', false);
    expect(c.paused).toBe(true);
    const time = c.state.time;
    c.advance(0.5);
    expect(c.state.time).toBe(time);
    c.keyDown('Escape', false);
    expect(c.paused).toBe(false);
    expect(c.currentInput().steer).toBe(0);
  });

  it('confirm skips the boss fusion after a second without pausing or firing an item', () => {
    const c = new GameController(showdown);
    const wait = (seconds: number) => {
      for (let t = 0; t < seconds * 60; t++) c.advance(1 / 60);
    };
    wait(0.5);
    c.keyDown('Enter', false);
    expect(c.paused).toBe(false);
    expect(c.state.phase).toBe('fusion');
    wait(0.6);
    c.keyDown('Space', false);
    expect(c.state.phase).toBe('countdown');
    expect(c.currentInput().itemPressed).toBe(false);
    c.keyDown('Enter', false);
    expect(c.paused).toBe(true);
  });

  it('a pad A held from the menu cannot skip, and a skip press stays off the gas until released', () => {
    stubPad(0);
    const c = new GameController(showdown, { instantFusionSkip: true });
    c.pollGamepad();
    expect(c.state.phase).toBe('fusion');
    stubPad();
    c.pollGamepad();
    stubPad(0);
    c.pollGamepad();
    expect(c.state.phase).toBe('countdown');
    c.pollGamepad();
    expect(c.currentInput().accel).toBe(false);
    stubPad();
    c.pollGamepad();
    stubPad(0);
    c.pollGamepad();
    expect(c.currentInput().accel).toBe(true);
  });
});
