import { useSyncExternalStore } from 'react';

/**
 * Which controller's instructions the games show (How to play, pause menus, hint lines). Every input
 * still works whatever is picked; this only decides what the player is told. The player picks it on the
 * hub; it lives in localStorage, which the hub and every game page share.
 */
export type ControlScheme = 'keyboard' | 'xbox' | 'touch';

export const CONTROL_SCHEMES: readonly ControlScheme[] = ['keyboard', 'xbox', 'touch'];
export const CONTROLS_STORAGE_KEY = 'tdfliperama:controls';

/** First visit: phones and tablets (touch only) get touch, computers get keyboard. */
export function detectControls(): ControlScheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'keyboard';
  const touchOnly =
    window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
  return touchOnly ? 'touch' : 'keyboard';
}

function isControlScheme(value: unknown): value is ControlScheme {
  return value === 'keyboard' || value === 'xbox' || value === 'touch';
}

export function getControls(): ControlScheme {
  try {
    const stored = localStorage.getItem(CONTROLS_STORAGE_KEY);
    if (isControlScheme(stored)) return stored;
  } catch {
    // Storage can be blocked (private mode); fall back to detection.
  }
  return detectControls();
}

const listeners = new Set<() => void>();

/** Saves the pick (even when it matches the detected default) and updates every open screen. */
export function setControls(scheme: ControlScheme): void {
  try {
    if (localStorage.getItem(CONTROLS_STORAGE_KEY) === scheme) return;
    localStorage.setItem(CONTROLS_STORAGE_KEY, scheme);
  } catch {
    // Still switch for this page even if it can't be remembered.
  }
  for (const listener of listeners) listener();
}

/**
 * Follows the player's hands: a real key press switches the shown instructions to keyboard and a finger
 * tap to touch (gamepad buttons switch to Xbox in `gamepad.ts`). Mouse clicks leave the pick alone, so the
 * hub picker still works. Call once per page; returns a cleanup for tests.
 */
export function watchControlInput(): () => void {
  const onKey = () => setControls('keyboard');
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === 'touch') setControls('touch');
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerdown', onPointer, true);
  return () => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('pointerdown', onPointer, true);
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === CONTROLS_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useControls(): ControlScheme {
  return useSyncExternalStore(subscribe, getControls, () => 'keyboard');
}
