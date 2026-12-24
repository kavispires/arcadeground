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
});
