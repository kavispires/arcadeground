import { type ReactNode, useEffect, useState } from 'react';
import { type Localized, useTranslation } from '../i18n';
import { preloadImages } from '../preload';

const text: Localized<{ loading: string }> = { en: { loading: 'Loading…' }, pt: { loading: 'Carregando…' } };

/**
 * Shows a loading screen until every image in `urls` is downloaded and decoded, then renders the game.
 * Matches the static placeholder in each game's index.html, so the hand-off from HTML to React is seamless.
 */
export function GamePreloader({
  title,
  urls,
  children,
}: {
  title: string;
  urls: readonly (string | undefined)[];
  children: ReactNode;
}) {
  const t = useTranslation(text);
  const [progress, setProgress] = useState({ done: 0, total: 1 });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    preloadImages(urls, (done, total) => {
      if (alive) setProgress({ done, total });
    }).then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [urls]);

  if (ready) return children;
  const percent = progress.total ? Math.round((progress.done / progress.total) * 100) : 100;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ink px-6 text-white">
      <p className="font-display text-3xl font-black tracking-wide text-accent-bright italic">{title}</p>
      <div
        className="h-2.5 w-56 overflow-hidden rounded-full border border-white/20 bg-black/60"
        role="progressbar"
        aria-label={t.loading}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-sm text-white/60">{t.loading}</p>
    </main>
  );
}
