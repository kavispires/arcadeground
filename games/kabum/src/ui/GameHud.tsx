import { useLanguage, useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { CHARACTERS } from '../engine/characters';
import type { HudSnapshot } from '../engine/types';
import { arenaText, modeText } from '../i18n/content';
import { kabumText } from '../i18n/text';
import { formatClock } from '../renderer/layout';

interface Props {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

const ICON_BUTTON =
  'flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-accent-bright';

/**
 * The thin bar above the stage: mode, arena and round, plus pause and mute. The cards, timer and
 * power-ups live on the canvas; a screen-reader summary of them is kept here.
 */
export function GameHud({ hud, muted, onToggleMute, onPause }: Props) {
  const text = useTranslation(kabumText);
  const t = text.hud;
  const matchLabel = hud.boss
    ? text.campaign.boss
    : hud.campaignStage
      ? text.campaign.stage(hud.campaignStage)
      : hud.mode === 'battle'
        ? t.round(hud.round)
        : null;
  const language = useLanguage();
  const standings = hud.bombers
    .map((b) => {
      const name = CHARACTERS[b.characterId].name;
      const score = hud.mode === 'battle' ? t.trophies(b.trophies, hud.trophiesToWin) : t.coins(b.coins);
      const state = b.alive ? '' : b.respawnIn > 0 ? `, ${t.respawn(b.respawnIn)}` : `, ${t.out}`;
      return `${name}: ${score}${state}`;
    })
    .join('; ');
  return (
    <section
      aria-label={t.status(formatClock(hud.timeRemaining), standings)}
      className={clsx(
        'flex h-10 items-center gap-2 border-b-2 bg-[linear-gradient(180deg,#2a1a12_0%,#0d0a14_100%)] px-2 text-sm',
        hud.hurryUp || hud.fever || hud.tiebreak ? 'border-rose-500' : 'border-accent',
      )}
    >
      <p className="font-display min-w-0 truncate font-black tracking-wide uppercase italic">
        <span className="text-accent-bright">{modeText(hud.mode, language).name}</span>
        <span className="text-white/40"> · </span>
        <span className="text-white/85">{arenaText(hud.arena, language).name}</span>
        {matchLabel && (
          <>
            <span className="text-white/40"> · </span>
            <span className="text-white/85">{matchLabel}</span>
          </>
        )}
      </p>
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={muted ? t.unmute : t.mute}
          aria-pressed={muted}
          onClick={onToggleMute}
        >
          {muted ? (
            <VolumeX className="size-4" aria-hidden="true" />
          ) : (
            <Volume2 className="size-4" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={t.pause}
          onClick={onPause}
          disabled={hud.phase === 'match_end'}
        >
          <Pause className="size-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
