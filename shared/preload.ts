/**
 * One image cache for every game. Loaders call `loadImage` (or `loadedImage` for a synchronous hit) so
 * each file is fetched and decoded once, and `GamePreloader` can wait for a game's whole art set up front.
 */
const pending = new Map<string, Promise<HTMLImageElement>>();
const loaded = new Map<string, HTMLImageElement>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  let promise = pending.get(url);
  if (!promise) {
    promise = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        // decode() keeps the first draw from stalling; a decode failure still leaves a usable image.
        img
          .decode()
          .catch(() => undefined)
          .then(() => {
            loaded.set(url, img);
            resolve(img);
          });
      };
      img.onerror = () => reject(new Error(`Could not load ${url}`));
      img.src = url;
    });
    pending.set(url, promise);
  }
  return promise;
}

/** The image if it has already finished loading, so draw code can use it without waiting a frame. */
export function loadedImage(url: string): HTMLImageElement | undefined {
  return loaded.get(url);
}

/**
 * Loads every URL (duplicates and blanks ignored), reporting progress as files finish. A file that fails
 * still counts as done, so one missing image never blocks a game; its loader falls back to drawn art.
 */
export async function preloadImages(
  urls: readonly (string | undefined)[],
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  const unique = [...new Set(urls.filter((url): url is string => !!url))];
  let done = 0;
  onProgress?.(0, unique.length);
  await Promise.all(
    unique.map((url) =>
      loadImage(url)
        .catch(() => undefined)
        .then(() => {
          done += 1;
          onProgress?.(done, unique.length);
        }),
    ),
  );
}
