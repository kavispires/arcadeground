import { useLanguage, useTranslation } from '@shared/i18n';
import { CalloutBurst } from '@shared/ui/CalloutBurst';
import { ButtonPrompt } from '@shared/ui/controls';
import clsx from 'clsx';
import { Star } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CHARACTERS } from '../engine/characters';
import { HITS_PER_PHASE, SUB_HP_PER_HIT } from '../engine/constants';
import type { CharacterId, HudSnapshot } from '../engine/types';
import { projectileName } from '../i18n/content';
import { bossBattlesText } from '../i18n/text';
import { CELL, frameCell } from '../renderer/sheets';
import { getSpriteBank } from '../renderer/spriteBank';
import { FIRE_BINDING } from './Menus';

const POD_HP = HITS_PER_PHASE * SUB_HP_PER_HIT;

/** The boss bar: one pod per phase (3, or 5 for the castle boss), three hit squares each with five ticks. */
export function BossBar({ hud }: { hud: HudSnapshot }) {
  const t = useTranslation(bossBattlesText).hud;
  const boss = CHARACTERS[hud.bossId];
  const hitsLeft = Math.ceil(hud.bossHp / SUB_HP_PER_HIT);
  const totalHits = Math.round(hud.bossMaxHp / SUB_HP_PER_HIT);
  const rage = hud.isFinal ? hud.bossPhase >= 5 : hud.bossPhase >= 3;
  return (
    <div className="flex flex-col items-end gap-1">
      <meter
        className="sr-only"
        aria-label={t.bossHealth(hitsLeft, totalHits)}
        min={0}
        max={hud.bossMaxHp}
        value={hud.bossHp}
      />
      <div className="flex items-baseline gap-2 text-[clamp(11px,3.2cqw,28px)] leading-none font-black [text-shadow:0_2px_3px_#000]">
        <span style={{ color: boss.color }} className="brightness-150">
          {boss.name}
        </span>
        <span className="text-white/75">{t.phase(hud.bossPhase, hud.maxPhases)}</span>
      </div>
      <div
        className={clsx(
          'flex gap-2 rounded-lg bg-black/55 p-2',
          rage && (hud.isFinal ? 'bb-rainbow' : 'bb-pulse'),
        )}
      >
        {Array.from({ length: hud.maxPhases }, (_, pod) => {
          const podHp = Math.max(0, Math.min(POD_HP, hud.bossHp - pod * POD_HP));
          return (
            <div key={pod} className="flex gap-0.5 rounded bg-white/10 p-0.5">
              {Array.from({ length: HITS_PER_PHASE }, (_, square) => {
                const fill = Math.max(0, Math.min(SUB_HP_PER_HIT, podHp - square * SUB_HP_PER_HIT));
                return (
                  <div
                    key={square}
                    className={clsx(
                      'flex h-[clamp(8px,2.4cqw,22px)] gap-px bg-black/60 p-0.5',
                      // The castle boss's 5 pods get narrower squares so the bar never meets the hero panel.
                      hud.maxPhases > 3 ? 'w-[clamp(9px,2.2cqw,24px)]' : 'w-[clamp(14px,3.8cqw,36px)]',
                    )}
                  >
                    {Array.from({ length: SUB_HP_PER_HIT }, (_, tick) => (
                      <span
                        key={tick}
                        className={clsx(
                          'flex-1',
                          tick < fill ? (rage ? 'bg-red-400' : 'bg-accent-bright') : 'bg-white/10',
                        )}
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Hero tier, score, time and the No-Hit star chance. */
export function HeroPanel({ hud }: { hud: HudSnapshot }) {
  const t = useTranslation(bossBattlesText).hud;
  const hero = CHARACTERS[hud.heroId];
  return (
    <div className="flex flex-col gap-1 text-[clamp(11px,3.2cqw,28px)] leading-none font-black [text-shadow:0_2px_3px_#000]">
      <div className="flex items-center gap-2">
        <span style={{ color: hero.color }} className="brightness-150">
          {hero.name}
        </span>
        <span
          className={clsx(
            'rounded px-1 py-0.5 text-[0.8em] uppercase',
            hud.tier === 'powered'
              ? 'bg-amber-400 text-black'
              : hud.tier === 'big'
                ? 'bg-accent text-white'
                : 'bg-white/20',
          )}
        >
          {t.tier[hud.tier]}
        </span>
        {hud.starTime > 0 && (
          <span
            className={clsx(
              'rounded bg-gradient-to-r from-pink-400 via-amber-300 to-sky-400 px-1 py-0.5 text-[0.8em] text-black uppercase tabular-nums',
              hud.starTime <= 2 && 'motion-safe:animate-pulse',
            )}
          >
            {t.star} {hud.starTime}
          </span>
        )}
        {!hud.tookDamage && (
          <span className="inline-flex items-center gap-0.5 text-amber-300" title={t.noHit}>
            <Star className="size-[1em] fill-current" aria-hidden="true" />
            <span className="sr-only">{t.noHit}</span>
          </span>
        )}
      </div>
      <div className="flex gap-2 font-mono text-white/85 tabular-nums">
        <span>
          {t.score} {String(hud.score).padStart(6, '0')}
        </span>
        <span>
          {Math.floor(hud.time / 60)}:{String(hud.time % 60).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
}

export type Banner = { id: number; text: string; tone: 'vs' | 'fight' | 'phase' | 'good' | 'bad' };

const TONES: Record<Banner['tone'], string> = {
  vs: 'text-white',
  fight: 'text-amber-300',
  phase: 'text-red-400',
  good: 'text-emerald-300',
  bad: 'text-rose-300',
};

/** Big centred callouts (VS, FIGHT!, phase shifts, checkpoint, grab the axe…). */
export function BannerCallout({ banner, onDone }: { banner: Banner | null; onDone: () => void }) {
  if (!banner) return null;
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
      aria-live="polite"
    >
      <p
        key={banner.id}
        onAnimationEnd={onDone}
        className={clsx(
          'bb-banner font-display text-[clamp(16px,6cqw,44px)] font-black tracking-wide',
          TONES[banner.tone],
        )}
      >
        {banner.text}
      </p>
    </div>
  );
}

export function BattleHud({ hud }: { hud: HudSnapshot | null }) {
  if (!hud) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-[1.5cqw]">
      <HeroPanel hud={hud} />
      <BossBar hud={hud} />
    </div>
  );
}

export type PowerUpKind = 'yakult' | 'pacoquinha' | 'brigadeiro';
export type PowerUpSplashData = { id: number; kind: PowerUpKind; heroId: CharacterId };

const SPLASH_COLORS: Record<PowerUpKind, string> = {
  yakult: '#e11d48',
  pacoquinha: '#d97706',
  brigadeiro: '#92400e',
};

/** The item's cell from the items sheet (custom art or the procedural fallback). */
function ItemIcon({ kind }: { kind: PowerUpKind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const { col, row } = frameCell('items', kind);
    ctx.clearRect(0, 0, 64, 64);
    ctx.drawImage(
      getSpriteBank().get({ kind: 'items' }).canvas,
      col * CELL,
      row * CELL,
      CELL,
      CELL,
      0,
      0,
      64,
      64,
    );
  }, [kind]);
  return <canvas ref={ref} width={64} height={64} className="-my-[0.35em] size-[1.7em]" />;
}

/** Comic-burst splash naming a fresh power-up, with a one-line tip of what it does. */
export function PowerUpSplash({ splash, onDone }: { splash: PowerUpSplashData | null; onDone: () => void }) {
  const t = useTranslation(bossBattlesText).powerUps;
  const language = useLanguage();
  if (!splash) return null;
  const { kind } = splash;
  const tip =
    kind === 'pacoquinha' ? (
      <>
        {t.pacoquinha.press}{' '}
        <ButtonPrompt binding={FIRE_BINDING}>
          {t.pacoquinha.tip(projectileName(splash.heroId, language))}
        </ButtonPrompt>
      </>
    ) : (
      t[kind].tip
    );
  return (
    <div key={splash.id} className="pointer-events-none absolute inset-0 z-10">
      <CalloutBurst
        text={t[kind].title}
        side="left"
        color={SPLASH_COLORS[kind]}
        className="top-[19%] left-1/2 -translate-x-1/2"
        textClassName="text-[clamp(16px,4.6cqw,36px)]"
        style={{ animationDuration: '2.8s' }}
        icon={<ItemIcon kind={kind} />}
        onDone={onDone}
      />
      <p className="bb-tip absolute top-[calc(19%+clamp(34px,9cqw,70px))] left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/75 px-3 py-1 text-center text-[clamp(10px,2.3cqw,16px)] whitespace-nowrap text-white shadow-lg">
        {tip}
      </p>
    </div>
  );
}
