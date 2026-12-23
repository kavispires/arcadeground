import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTROLS_STORAGE_KEY, getControls, setControls, watchControlInput } from './controls';
import { connectedGamepad } from './gamepad';

function pointer({ coarse, fine }: { coarse: boolean; fine: boolean }) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(pointer: coarse)' ? coarse : query === '(any-pointer: fine)' ? fine : false,
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('controls setting', () => {
  it('starts on touch for phones and keyboard for computers', () => {
    pointer({ coarse: true, fine: false });
    expect(getControls()).toBe('touch');
    pointer({ coarse: false, fine: true });
    expect(getControls()).toBe('keyboard');
    pointer({ coarse: true, fine: true });
    expect(getControls()).toBe('keyboard');
  });

  it('remembers the pick and ignores junk in storage', () => {
    pointer({ coarse: true, fine: false });
    setControls('touch');
    expect(localStorage.getItem(CONTROLS_STORAGE_KEY)).toBe('touch');
    setControls('xbox');
    expect(getControls()).toBe('xbox');
    localStorage.setItem(CONTROLS_STORAGE_KEY, 'joystick');
    expect(getControls()).toBe('touch');
  });

  it('switches to Xbox when a gamepad button is pressed', () => {
    pointer({ coarse: false, fine: true });
    const pad = (pressed: boolean) => [
      { connected: true, axes: [0, 0], buttons: [{ pressed }, { pressed: false }] },
    ];
    vi.stubGlobal('navigator', { ...navigator, getGamepads: () => pad(false) });
    connectedGamepad();
    expect(getControls()).toBe('keyboard');

    vi.stubGlobal('navigator', { ...navigator, getGamepads: () => pad(true) });
    connectedGamepad();
    expect(getControls()).toBe('xbox');
  });

  it('switches to keyboard on a key press and to touch on a finger tap, but not on a mouse click', () => {
    pointer({ coarse: false, fine: true });
    const stop = watchControlInput();
    const pointerDown = (pointerType: string) =>
      window.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType }));

    setControls('xbox');
    pointerDown('mouse');
    expect(getControls()).toBe('xbox');

    pointerDown('touch');
    expect(getControls()).toBe('touch');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(getControls()).toBe('keyboard');

    stop();
    pointerDown('touch');
    expect(getControls()).toBe('keyboard');
  });

  it('ignores a gamepad button that was already down or stays down', () => {
    pointer({ coarse: false, fine: true });
    const stuck = [{ connected: true, axes: [0, 0], buttons: [{ pressed: false }, { pressed: true }] }];
    vi.stubGlobal('navigator', { ...navigator, getGamepads: () => [] });
    connectedGamepad();
    vi.stubGlobal('navigator', { ...navigator, getGamepads: () => stuck });
    connectedGamepad();
    connectedGamepad();
    expect(getControls()).toBe('keyboard');
  });
});
