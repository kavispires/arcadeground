import { useLanguage } from '@shared/i18n';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { hubText } from './i18n';

/** Chrome's install prompt event (not in the DOM typings yet). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type InstallMode = 'prompt' | 'ios' | null;

function isInstalled(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone and iPad (iPadOS reports itself as a Mac with touch) have no install prompt. */
function isIos(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  return /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/**
 * How the hub can offer installing the app: Chrome and Edge hand over their install prompt; iOS only
 * installs through Share > Add to Home Screen, so it gets instructions. Null once installed.
 */
export function useInstall() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isInstalled);

  useEffect(() => {
    // Without preventDefault the browser keeps showing its own install banner too.
    const onPrompt = (event: Event) => setPrompt(event as InstallPromptEvent);
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const mode: InstallMode = installed ? null : prompt ? 'prompt' : isIos() ? 'ios' : null;
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    setPrompt(null);
    if (outcome === 'accepted') setInstalled(true);
  };
  return { mode, install };
}

export function InstallButton() {
  const t = hubText[useLanguage()].install;
  const { mode, install } = useInstall();
  const [showSteps, setShowSteps] = useState(false);
  if (!mode) return null;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => (mode === 'prompt' ? void install() : setShowSteps((open) => !open))}
        aria-expanded={mode === 'ios' ? showSteps : undefined}
        className="flex items-center gap-2 rounded-full border border-cyan-300/40 bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-300/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Download aria-hidden="true" className="size-4" /> {t.button}
      </button>
      {mode === 'ios' && showSteps && (
        <div
          role="dialog"
          aria-label={t.iosTitle}
          className="absolute right-0 z-10 mt-2 w-72 rounded-2xl border border-white/15 bg-[#121a33] p-4 text-sm shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <p className="font-semibold">{t.iosTitle}</p>
            <button
              type="button"
              onClick={() => setShowSteps(false)}
              aria-label={t.close}
              className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
          <ol className="flex flex-col gap-2 text-white/80">
            <li className="flex items-center gap-2">
              <Share aria-hidden="true" className="size-4 shrink-0 text-cyan-300" /> {t.iosShare}
            </li>
            <li className="flex items-center gap-2">
              <SquarePlus aria-hidden="true" className="size-4 shrink-0 text-cyan-300" /> {t.iosAdd}
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}
