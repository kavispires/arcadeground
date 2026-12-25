import { fireEvent, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEMO_GRACE_MS, useDemoExit } from './demo';

afterEach(() => vi.restoreAllMocks());

describe('useDemoExit', () => {
  it('ignores input during the grace period, then exits once on a key or tap and swallows it', () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const onExit = vi.fn();
    const gameKeys = vi.fn();
    window.addEventListener('keydown', gameKeys);
    renderHook(() => useDemoExit(true, onExit));

    fireEvent.keyDown(window, { key: ' ' });
    expect(onExit).not.toHaveBeenCalled();

    now += DEMO_GRACE_MS;
    fireEvent.pointerDown(window);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(gameKeys).not.toHaveBeenCalled();
    window.removeEventListener('keydown', gameKeys);
  });

  it('does nothing while inactive', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => 1e9);
    const onExit = vi.fn();
    renderHook(() => useDemoExit(false, onExit));
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onExit).not.toHaveBeenCalled();
  });
});
