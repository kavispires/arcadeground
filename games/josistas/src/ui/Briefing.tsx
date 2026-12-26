import { useLanguage, useTranslation } from '@shared/i18n';
import { MenuButton, Overlay } from '@shared/ui/kit';
import {
  ArrowLeft,
  ChevronsDown,
  Dices,
  Ear,
  Gauge,
  Hand,
  Moon,
  Play,
  Swords,
  TrendingDown,
  Zap,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import type { Briefing, BriefingItem, TwistId } from '../engine/briefing';
import { stageDef } from '../engine/stages';
import type { InputDir, VariantId } from '../engine/types';
import { MOVE_NAMES, stageText, VARIANT_NAMES } from '../i18n/content';
import { josistasText } from '../i18n/text';
import { CollectGlyph, DirectionGlyphs, MoveButtonGlyph } from './MoveButton';

const ICON = 'size-5 text-accent-bright';

const VARIANT_DIRS: Partial<Record<VariantId, InputDir[]>> = {
  tira_bota_twice: ['up', 'down', 'up', 'down'],
  double_zigue: ['right', 'left', 'right', 'left'],
  double_time: ['right', 'right'],
};

const TWIST_ICONS: Record<Exclude<TwistId, 'reverse'>, ReactNode> = {
  slow_down: <TrendingDown className={ICON} aria-hidden="true" />,
  tempo_drop: <ChevronsDown className={ICON} aria-hidden="true" />,
  dim: <Moon className={ICON} aria-hidden="true" />,
  d20: <Dices className={ICON} aria-hidden="true" />,
  boss: <Swords className={ICON} aria-hidden="true" />,
  composure: <Gauge className={ICON} aria-hidden="true" />,
};

/** One briefing line: the control glyph (or an icon), the name in bold and a short how-to. */
function useLine(item: BriefingItem): { glyph: ReactNode; name: string; text: string } {
  const text = useTranslation(josistasText);
  const language = useLanguage();
  const t = text.briefing;
  const swipe = text.controls.touchMove;
  switch (item.kind) {
    case 'basic': {
      const glyph =
        item.id === 'pass' ? (
          <DirectionGlyphs dirs={['right']} swipe={swipe} />
        ) : item.id === 'tira_bota' ? (
          <DirectionGlyphs dirs={['up', 'down']} swipe={swipe} />
        ) : item.id === 'zigue' ? (
          <DirectionGlyphs dirs={['right', 'left', 'right']} swipe={swipe} />
        ) : item.id === 'colours' ? (
          <CollectGlyph />
        ) : (
          <Hand className={ICON} aria-hidden="true" />
        );
      return { glyph, ...t.basics[item.id] };
    }
    case 'move':
      return {
        glyph:
          item.id === 'glitch' ? (
            <Zap className={ICON} aria-hidden="true" />
          ) : (
            <MoveButtonGlyph move={item.id} />
          ),
        name: MOVE_NAMES[language][item.id],
        text: t.moves[item.id],
      };
    case 'variant': {
      const dirs = VARIANT_DIRS[item.id];
      return {
        glyph: dirs ? (
          <DirectionGlyphs dirs={dirs} swipe={swipe} />
        ) : item.id === 'boca_fechada' ? (
          <Ear className={ICON} aria-hidden="true" />
        ) : (
          <Hand className={ICON} aria-hidden="true" />
        ),
        name: VARIANT_NAMES[language][item.id],
        text: t.variants[item.id],
      };
    }
    case 'twist':
      return {
        glyph:
          item.id === 'reverse' ? <DirectionGlyphs dirs={['left']} swipe={swipe} /> : TWIST_ICONS[item.id],
        ...t.twists[item.id],
      };
  }
}

/** The control glyph (or icon) a briefing line shows for an item, with the picked controller's buttons. */
export function BriefingGlyph({ item }: { item: BriefingItem }) {
  return <>{useLine(item).glyph}</>;
}

function Line({ item }: { item: BriefingItem }) {
  const { glyph, name, text } = useLine(item);
  return (
    <li className="col-span-2 grid grid-cols-subgrid items-center gap-3 rounded-xl bg-white/5 px-3 py-1.5 text-left short:py-1">
      <span className="flex justify-center">{glyph}</span>
      <span className="text-sm leading-snug text-white/85">
        <strong className="font-display text-base font-black text-white">{name}</strong>
        <span className="text-white/50"> · </span>
        {text}
      </span>
    </li>
  );
}

/**
 * The pre-stage briefing, over the table before the count-in (and again from the pause menu): stage 1's
 * basics, a later stage's firsts, or the Final's boss rules. Enter / Space, the pad's A or a tap confirm.
 */
export function BriefingCard({
  briefing,
  review,
  onDone,
}: {
  briefing: Briefing;
  /** Opened from the pause menu: the button goes back to it. */
  review?: boolean;
  onDone: () => void;
}) {
  const text = useTranslation(josistasText);
  const t = text.briefing;
  const language = useLanguage();
  const stage = stageDef(briefing.stageId);
  const title = stage.boss ? t.bossTitle : briefing.basics ? t.basicsTitle : t.newTitle;
  const done = useRef(onDone);
  done.current = onDone;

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
    <Overlay wide>
      <div className="flex flex-col items-center gap-0.5" data-testid="briefing">
        <p className="text-xs font-bold tracking-wider text-white/70 uppercase">
          {t.stage(stage.id, stageText(stage.id, language).name)}
        </p>
        <h2 className="recruit-pop font-display text-3xl font-black text-accent-bright italic uppercase sm:text-4xl short:text-2xl">
          {title}
        </h2>
      </div>
      <ul className="grid w-full grid-cols-[max-content_1fr] gap-1.5 short:gap-1">
        {briefing.items.map((item) => (
          <Line key={`${item.kind}:${item.id}`} item={item} />
        ))}
      </ul>
      <MenuButton primary autoFocus back onClick={onDone} className="px-6! py-2! text-base! short:py-1.5!">
        <span className="inline-flex items-center gap-2">
          {review ? (
            <>
              <ArrowLeft className="size-4" aria-hidden="true" /> {t.back}
            </>
          ) : (
            <>
              <Play className="size-4" aria-hidden="true" /> {t.go}
            </>
          )}
        </span>
      </MenuButton>
    </Overlay>
  );
}
