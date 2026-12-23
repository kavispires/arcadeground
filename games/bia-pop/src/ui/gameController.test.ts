import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIXED_DT } from '../engine/constants';
import { GameController } from './gameController';

function playing(): GameController {
  const controller = new GameController({ mode: 'tour', seed: 'input', stageIndex: 0 });
  controller.state.phase = 'playing';
  controller.state.freezeTimer = 100;
  return controller;
}

const ropes = (c: GameController) => c.state.projectiles.length;

describe('GameController input', () => {
  it('fires once per press even when a slow frame runs several ticks', () => {
    const controller = playing();
    controller.state.player.weapon = 'double';
    controller.keyDown('Space', false);
    controller.advance(FIXED_DT * 3);
    expect(ropes(controller)).toBe(1);
  });

  it('keeps a press until a tick consumes it', () => {
    const controller = playing();
    controller.keyDown('Space', false);
    controller.advance(FIXED_DT * 0.2);
    expect(ropes(controller)).toBe(0);
    controller.advance(FIXED_DT);
    expect(ropes(controller)).toBe(1);
  });

  it('ignores key auto-repeat for firing', () => {
    const controller = playing();
    controller.state.player.weapon = 'double';
    controller.keyDown('Space', false);
    controller.advance(FIXED_DT * 20);
    controller.keyDown('Space', true);
    controller.advance(FIXED_DT * 20);
    expect(ropes(controller)).toBeLessThanOrEqual(1);
  });

  it('clamps huge frame gaps so a background tab cannot fast-forward the game', () => {
    const controller = playing();
    const tick = controller.state.tick;
    controller.advance(5);
    expect(controller.state.tick - tick).toBeLessThanOrEqual(3);
  });

  it('toggles pause from the keyboard and releases held keys on pause', () => {
    const controller = playing();
    controller.keyDown('ArrowRight', false);
    controller.keyDown('KeyP', false);
    controller.advance(FIXED_DT);
    expect(controller.state.phase).toBe('paused');
    controller.resume();
    controller.pause();
    controller.resume();
    const x = controller.state.player.x;
    controller.advance(FIXED_DT * 5);
    expect(controller.state.player.x).toBe(x);
  });
});

describe('Xbox controller', () => {
  afterEach(() => vi.unstubAllGlobals());

  function plugIn(pressed: number[], axes: number[] = [0, 0]) {
    const buttons = Array.from({ length: 16 }, (_, index) => ({ pressed: pressed.includes(index) }));
    vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, buttons, axes }] });
  }

  it('moves with the stick and fires once per A press', () => {
    const controller = playing();
    controller.state.player.weapon = 'double';
    const x = controller.state.player.x;
    plugIn([0], [1, 0]);
    controller.advance(FIXED_DT * 10);
    expect(controller.state.player.x).toBeGreaterThan(x);
    expect(ropes(controller)).toBe(1);
  });

  it('pauses on Start and ignores the A press that resumes play', () => {
    const controller = playing();
    plugIn([9]);
    controller.advance(FIXED_DT);
    expect(controller.state.phase).toBe('paused');

    plugIn([0]);
    controller.advance(FIXED_DT);
    controller.resume();
    controller.advance(FIXED_DT * 5);
    expect(ropes(controller)).toBe(0);

    plugIn([]);
    controller.advance(FIXED_DT);
    plugIn([0]);
    controller.advance(FIXED_DT);
    expect(ropes(controller)).toBe(1);
  });
});
