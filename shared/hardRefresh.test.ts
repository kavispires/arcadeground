import { afterEach, describe, expect, it, vi } from 'vitest';
import { hardRefresh } from './hardRefresh';

afterEach(() => vi.unstubAllGlobals());

describe('hardRefresh', () => {
  it('unregisters service workers, clears every cache, then reloads', async () => {
    const unregister = vi.fn(() => Promise.resolve(true));
    vi.stubGlobal('navigator', {
      ...navigator,
      serviceWorker: { getRegistrations: () => Promise.resolve([{ unregister }, { unregister }]) },
    });
    const remove = vi.fn((_key: string) => Promise.resolve(true));
    vi.stubGlobal('caches', { keys: () => Promise.resolve(['workbox-precache', 'runtime']), delete: remove });
    const reload = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', { value: { reload }, configurable: true });

    await hardRefresh();
    Object.defineProperty(window, 'location', { value: original, configurable: true });

    expect(unregister).toHaveBeenCalledTimes(2);
    expect(remove.mock.calls.map(([key]) => key)).toEqual(['workbox-precache', 'runtime']);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
