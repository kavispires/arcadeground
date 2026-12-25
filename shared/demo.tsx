import { useEffect, useRef } from 'react';
import { connectedGamepad } from './gamepad';
import { type Localized, useLanguage } from './i18n';

/**
 * Title-screen Demo mode: the CPU plays the player's slot for show. Any key, tap, click or gamepad button
 * returns to the title. Input in the first moments is ignored so the press that started the demo doesn't end it.
 */
export const DEMO_GRACE_MS = 700;

export const DEMO_TEXT: Localized<{ button: string; badge: string }> = {
  en: { button: 'Demo', badge: 'DEMO · press any button to exit' },
  pt: { button: 'Demo', badge: 'DEMO · aperte qualquer botão para sair' },
};

export function anyPadButton(pad: Gamepad | null): boolean {
  return !!pad?.buttons.some((b) => b.pressed);
}

/** While `active`, the next fresh key, pointer press or pad button calls `onExit` (and is swallowed). */
export function useDemoExit(active: boolean, onExit: () => void): void {
  const exitRef = useRef(onExit);
  exitRef.current = onExit;

  useEffect(() => {
    if (!active) return;
    const started = performance.now();
    const ready = () => performance.now() - started >= DEMO_GRACE_MS;
    let done = false;
    const exit = (event?: Event) => {
      event?.preventDefault();
      event?.stopPropagation();
      if (done || !ready()) return;
      done = true;
      exitRef.current();
    };
    const onKey = (event: KeyboardEvent) => {
      if (!event.repeat) exit(event);
      else {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const onPointer = (event: PointerEvent) => exit(event);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    // Buttons already held when the demo starts count only after they're released.
    let held = true;
    let raf = 0;
    const poll = () => {
      const pressed = anyPadButton(connectedGamepad());
      if (pressed && !held) exit();
      held = pressed;
      if (!done) raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
      cancelAnimationFrame(raf);
    };
  }, [active]);
}

/** The pulsing "DEMO" banner shown while a demo plays. */
export function DemoBadge() {
  const language = useLanguage();
  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 14,
        transform: 'translateX(-50%)',
        zIndex: 2100,
        padding: '6px 14px',
        borderRadius: 999,
        background: 'rgba(20, 17, 31, 0.85)',
        color: '#fde047',
        border: '1px solid rgba(253, 224, 71, 0.5)',
        font: '800 13px/1.2 "Avenir Next", Avenir, "Segoe UI", sans-serif',
        letterSpacing: '0.06em',
        pointerEvents: 'none',
        animation: 'td-demo-pulse 1.6s ease-in-out infinite',
      }}
    >
      <style>
        {
          '@keyframes td-demo-pulse{0%,100%{opacity:1}50%{opacity:.55}}@media (prefers-reduced-motion: reduce){[role=status]{animation:none!important}}'
        }
      </style>
      {DEMO_TEXT[language].badge}
    </div>
  );
}
