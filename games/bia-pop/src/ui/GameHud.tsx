import { useLanguage, useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { Heart, Pause, Shield, Snowflake, Timer, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { HURRY_TIME } from '../engine/constants';
import type { HudSnapshot, PickupType } from '../engine/types';
import { stageText, weaponName } from '../i18n/content';
import { biaPopText } from '../i18n/text';
import { drawPickupIcon } from '../renderer/sprites';

/** Draws a pickup's vector icon into a tiny canvas so the HUD matches the in-game badges. */
export function PickupIcon({ type, size = 20 }: { type: PickupType | 'single'; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    if (type === 'single') {
      ctx.strokeStyle = '#7df9ff';
      ctx.fillStyle = '#7df9ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(size / 2, size * 0.85);
      ctx.lineTo(size / 2, size * 0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(size / 2, size * 0.12);
      ctx.lineTo(size * 0.33, size * 0.38);
      ctx.lineTo(size * 0.67, size * 0.38);
      ctx.fill();
      return;
    }
    drawPickupIcon(ctx, type, size / 2, size / 2, size / 10);
  }, [type, size]);
  return (
    <span aria-hidden="true" className="inline-flex">
      <canvas ref={ref} style={{ width: size, height: size }} />
    </span>
  );
}

const LABEL = 'font-display text-[10px] font-black tracking-widest text-accent-bright uppercase italic';
const NUMBER = 'font-display font-black tabular-nums italic [text-shadow:0_2px_0_#000]';

interface Props {
  hud: HudSnapshot;
  highScore: number;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export function GameHud({ hud, highScore, muted, onToggleMute, onPause }: Props) {
  const t = useTranslation(biaPopText).hud;
  const language = useLanguage();
  const number = (value: number) => value.toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US');
  const weapon = weaponName(hud.weapon, language);
  const stageName = stageText(hud.stageIndex, language).name;
  const best = Math.max(highScore, hud.score);
  return (
    <div className="@container">
      <section
        aria-label={t.status}
        className={clsx(
          'relative flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-t-xl border-b-2 bg-[linear-gradient(180deg,#1c1633_0%,#0d0a1a_100%)] px-3 py-1 transition-colors @xl:gap-x-5 @xl:px-4 @xl:py-1.5',
          hud.inDanger
            ? 'border-danger shadow-[inset_0_-12px_24px_-12px_rgba(239,68,68,0.6)]'
            : 'border-accent shadow-[inset_0_-12px_24px_-14px_rgba(56,189,248,0.55)]',
        )}
      >
        <div className="flex min-w-16 flex-col leading-none @xl:min-w-24">
          <span className={LABEL}>{t.score}</span>
          <span className={clsx(NUMBER, 'text-xl text-white @xl:text-2xl')}>{number(hud.score)}</span>
        </div>
        <div className="hidden min-w-20 flex-col leading-none @2xl:flex">
          <span className={LABEL}>{t.best}</span>
          <span className={clsx(NUMBER, 'text-base text-accent-bright')}>{number(best)}</span>
        </div>
        <div className="flex items-center gap-0.5" role="img" aria-label={t.lives(hud.lives)}>
          {Array.from({ length: Math.min(hud.lives, 5) }, (_, i) => (
            <Heart
              key={i}
              className="size-4 fill-danger text-[#1a1022] drop-shadow-[0_1px_0_#000] @xl:size-5"
              strokeWidth={2.5}
              aria-hidden="true"
            />
          ))}
          {hud.lives > 5 && <span className={clsx(NUMBER, 'text-sm')}>+{hud.lives - 5}</span>}
        </div>
        <div
          className="flex items-center gap-1.5 rounded-md border border-white/15 bg-black/40 px-1.5 py-0.5"
          title={weapon}
        >
          <PickupIcon type={hud.weapon} />
          <span className="font-display hidden text-xs font-black tracking-wide uppercase italic @lg:inline">
            {weapon}
          </span>
          {hud.hasShield && <Shield className="size-4 text-mint" aria-label={t.shield} />}
        </div>
        {hud.comboMultiplier > 1 && (
          <span className="font-display -rotate-3 rounded-md border-2 border-[#1a1022] bg-accent px-1.5 text-sm font-black text-ink italic">
            ×{hud.comboMultiplier}
          </span>
        )}
        {hud.freezeTimer > 0 && (
          <span className={clsx(NUMBER, 'flex items-center gap-1 text-sm text-sky-300')}>
            <Snowflake className="size-3.5" aria-hidden="true" /> {hud.freezeTimer}s
          </span>
        )}
        {hud.slowTimer > 0 && (
          <span className={clsx(NUMBER, 'flex items-center gap-1 text-sm text-violet-300')}>
            <Timer className="size-3.5" aria-hidden="true" /> {t.slow(hud.slowTimer)}
          </span>
        )}

        <div className="ml-auto flex items-center gap-2 @xl:gap-3">
          {hud.mode === 'tour' ? (
            <>
              <div className="hidden flex-col text-right leading-none @xl:flex">
                <span className={LABEL}>{t.stage(hud.stageCode)}</span>
                <span className="font-display text-sm font-black text-white italic">{stageName}</span>
              </div>
              <div
                className={clsx(
                  NUMBER,
                  'min-w-12 rounded-md border-2 px-2 text-center text-2xl',
                  hud.timeRemaining <= HURRY_TIME
                    ? 'animate-pulse border-danger bg-danger/30 text-white'
                    : 'border-accent/60 bg-black/60 text-accent-bright',
                )}
                role="timer"
                aria-label={t.secondsLeft(hud.timeRemaining)}
              >
                {hud.timeRemaining}
              </div>
            </>
          ) : (
            <div className="flex min-w-24 flex-col gap-1 @xl:min-w-36">
              <div className="flex justify-between leading-none">
                <span className={LABEL}>{t.level(hud.panicLevel)}</span>
                {hud.inDanger && <span className={clsx(LABEL, 'text-danger!')}>{t.danger}</span>}
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full border border-white/20 bg-black/60"
                role="progressbar"
                aria-label={t.gauge}
                aria-valuenow={Math.round(hud.panicGauge * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,#ff4d6d,#ffd166,#5ee07a,#4cc9f0,#c4b5fd)] transition-[width] duration-300"
                  style={{ width: `${Math.max(3, hud.panicGauge * 100)}%` }}
                />
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className="rounded-md p-1 text-white/80 hover:bg-white/10"
            aria-label={muted ? t.unmute : t.mute}
          >
            {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            disabled={hud.phase !== 'playing'}
            className="rounded-md p-1 text-white/80 hover:bg-white/10 disabled:opacity-40"
            aria-label={t.pause}
          >
            <Pause className="size-5" />
          </button>
        </div>
      </section>
    </div>
  );
}
