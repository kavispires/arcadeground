import { useTranslation } from '@shared/i18n';
import { MenuButton, Overlay } from '@shared/ui/kit';
import { Check, Play } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { BasicItem } from '../engine/briefing';
import { TUTORIAL_INTRO, type TutorialStep } from '../engine/tutorial';
import { josistasText } from '../i18n/text';
import { BriefingGlyph } from './Briefing';

const STEP_GLYPH: Partial<Record<TutorialStep, BasicItem>> = {
  pass: 'pass',
  tira_bota: 'tira_bota',
  deixa: 'deixa',
  zigue: 'zigue',
  colour: 'colours',
};

/**
 * A Tutorial coach card over the frozen table: what the next part of the song asks for, with the picked
 * controller's glyph. Enter / Space, the pad's A or a tap continue.
 */
export function CoachCard({ step, onDone }: { step: TutorialStep; onDone: () => void }) {
  const t = useTranslation(josistasText).tutorial;
  const glyph = STEP_GLYPH[step];
  const done = useRef(onDone);
  done.current = onDone;
  const last = step === TUTORIAL_INTRO.at(-1);

  // Enter / Space confirm even when focus has left the button (a focused button clicks natively).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || (event.code !== 'Enter' && event.code !== 'Space')) return;
      if ((event.target as HTMLElement | null)?.closest('button, input, select, textarea, a')) return;
      event.preventDefault();
      done.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <Overlay>
      <div className="flex flex-col items-center gap-0.5" data-testid="coach" data-step={step}>
        <p className="text-xs font-bold tracking-wider text-white/70 uppercase">{t.label}</p>
        <h2 className="font-display text-3xl font-black text-accent-bright italic uppercase short:text-2xl">
          {t.steps[step].title}
        </h2>
      </div>
      {glyph && (
        <div className="flex scale-150 justify-center py-2">
          <BriefingGlyph item={{ kind: 'basic', id: glyph }} />
        </div>
      )}
      <p className="max-w-sm text-center text-sm leading-snug text-white/85">{t.steps[step].text}</p>
      <MenuButton primary autoFocus back onClick={onDone} className="px-6! py-2! text-base! short:py-1.5!">
        <span className="inline-flex items-center gap-2">
          {last ? (
            <Play className="size-4" aria-hidden="true" />
          ) : (
            <Check className="size-4" aria-hidden="true" />
          )}
          {last ? t.go : t.next}
        </span>
      </MenuButton>
    </Overlay>
  );
}
