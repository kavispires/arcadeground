import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadedImage, preloadImages } from './preload';

/** jsdom never fetches images; this stand-in loads any URL except ones containing "missing". */
class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  decode = () => Promise.resolve();
  set src(url: string) {
    queueMicrotask(() => (url.includes('missing') ? this.onerror?.() : this.onload?.()));
  }
}

describe('preloadImages', () => {
  beforeEach(() => vi.stubGlobal('Image', FakeImage));
  afterEach(() => vi.unstubAllGlobals());

  it('reports progress once per unique URL and caches what loaded', async () => {
    const progress: string[] = [];
    await preloadImages(['a.png', 'b.png', 'a.png', undefined], (done, total) =>
      progress.push(`${done}/${total}`),
    );
    expect(progress).toEqual(['0/2', '1/2', '2/2']);
    expect(loadedImage('a.png')).toBeInstanceOf(FakeImage);
  });

  it('counts a failed image as done so the game still starts', async () => {
    const onProgress = vi.fn();
    await expect(preloadImages(['missing.png', 'c.png'], onProgress)).resolves.toBeUndefined();
    expect(onProgress).toHaveBeenLastCalledWith(2, 2);
    expect(loadedImage('missing.png')).toBeUndefined();
  });
});
