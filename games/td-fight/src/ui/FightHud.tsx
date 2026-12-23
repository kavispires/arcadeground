import { useLanguage, useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import type { CSSProperties } from 'react';
import { FIGHTER_IDS, FUSION_FIGHTER } from '../engine/fighters';
import { getMove } from '../engine/moves';
import type { HudFighter, HudSnapshot, Slot } from '../engine/types';
import { moveName } from '../i18n/content';
import { tdFightText } from '../i18n/text';
import { Portrait } from './Portrait';

function Bar({ fighter, side, boss }: { fighter: HudFighter; side: 'left' | 'right'; boss?: boolean }) {
  const pct = Math.max(0, Math.min(1, fighter.hp / fighter.maxHp));
  const color = pct > 0.5 ? '#facc15' : pct > 0.25 ? '#fb923c' : '#ef4444';
  return (
    <div
      className={clsx('flex flex-col gap-[2px]', side === 'right' && 'items-end')}
      style={{ width: boss ? 210 : 196 }}
    >
      <div className="relative h-[11px] w-full overflow-hidden rounded-[2px] border border-black/80 bg-[#3b0a0a] shadow-[0_0_0_1px_rgba(255,255,255,0.25)]">
        <div
          className="absolute top-0 h-full transition-[width] duration-150"
          style={{
            width: `${pct * 100}%`,
            background: `linear-gradient(180deg, ${color}, #b45309)`,
            [side === 'left' ? 'right' : 'left']: 0,
          }}
        />
      </div>
      {!boss && (
        <div className="h-[3px] w-[70%] overflow-hidden rounded-full bg-black/60">
          <div
            className="h-full bg-cyan-300"
            style={{ width: `${fighter.run}%`, marginLeft: side === 'right' ? `${100 - fighter.run}%` : 0 }}
          />
        </div>
      )}
      <div className={clsx('flex items-center gap-1', side === 'right' && 'flex-row-reverse')}>
        <span className="font-display text-[10px] leading-none font-black tracking-wide text-white uppercase [text-shadow:0_1px_0_#000]">
          {fighter.name}
        </span>
      </div>
    </div>
  );
}

function Pips({ won, total }: { won: number; total: number }) {
  if (total <= 1) return null;
  return (
    <div className="flex gap-[3px]">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={clsx(
            'size-[6px] rounded-full border border-black/70',
            i < won ? 'bg-yellow-300' : 'bg-white/20',
          )}
        />
      ))}
    </div>
  );
}

function FusionReveal({ paused }: { paused: boolean }) {
  const t = useTranslation(tdFightText).fight;
  return (
    <div
      role="status"
      data-paused={paused}
      className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-sm bg-[#10071f]/95"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#a21caf99,transparent_64%)]"
      />
      <div className="relative grid h-[126px] w-full place-items-center" aria-hidden="true">
        {FIGHTER_IDS.map((id, index) => {
          const angle = (index * Math.PI) / 4;
          return (
            <div
              key={id}
              className="fusion-echo absolute"
              style={
                {
                  '--echo-x': `${Math.cos(angle) * 142}px`,
                  '--echo-y': `${Math.sin(angle) * 51}px`,
                } as CSSProperties
              }
            >
              <Portrait id={id} size={51} frame={13} flip={Math.cos(angle) > 0} />
            </div>
          );
        })}
        <div className="fusion-arrival relative [filter:drop-shadow(0_0_14px_#e879f9)]">
          <Portrait id="fusion" size={120} frame={13} flip />
        </div>
      </div>
      <p className="relative text-[10px] font-black tracking-[0.32em] text-fuchsia-200 uppercase">
        {t.fusionTagline}
      </p>
      <p className="fusion-arrival arcade-title font-display relative text-[28px] leading-tight font-black text-yellow-200">
        {FUSION_FIGHTER.name}
      </p>
    </div>
  );
}

/** Health bars, run meters, round pips, timer, combo and banners in the 480×270 logical space. */
export function FightHud({ hud }: { hud: HudSnapshot }) {
  if (hud.fusionReveal) return <FusionReveal paused={hud.paused} />;
  const boss = hud.p2.isBoss;
  return (
    <div className="relative h-full w-full select-none">
      <div className="absolute top-[6px] right-[8px] left-[8px] flex items-start justify-between">
        <div className="flex flex-col gap-[3px]">
          <Bar fighter={hud.p1} side="left" />
          <Pips won={hud.p1.rounds} total={hud.roundsToWin} />
        </div>
        <div className="font-display mt-[-1px] min-w-[34px] text-center text-[20px] leading-none font-black text-white [text-shadow:0_2px_0_#000]">
          {hud.timerSec === null ? '∞' : hud.timerSec}
        </div>
        <div className="flex flex-col items-end gap-[3px]">
          <Bar fighter={hud.p2} side="right" boss={boss} />
          {boss ? (
            <span className="text-[8px] font-bold tracking-widest text-pink-300 uppercase">
              Phase {hud.p2.bossPhase} · kicks only!
            </span>
          ) : (
            <Pips won={hud.p2.rounds} total={hud.roundsToWin} />
          )}
        </div>
      </div>
      {hud.combo && (
        <div
          className={clsx(
            'font-display absolute top-[64px] text-[13px] leading-tight font-black text-yellow-300 italic [text-shadow:0_2px_0_#7c2d12]',
            hud.combo.slot === 0 ? 'left-[10px]' : 'right-[10px] text-right',
          )}
        >
          {hud.combo.text}
        </div>
      )}
      {hud.bannerText && (
        <div className="absolute inset-x-0 top-[92px] flex flex-col items-center">
          <div
            key={hud.bannerText}
            className="arcade-title font-display animate-[pop_0.25s_ease-out] text-[34px] leading-none font-black tracking-wide text-yellow-300 italic"
          >
            {hud.bannerText}
          </div>
          {hud.bannerSub && (
            <div className="font-display mt-1 text-[14px] font-black text-white [text-shadow:0_2px_0_#000]">
              {hud.bannerSub}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface SpecialCallout {
  key: number;
  slot: Slot;
  moveId: string;
}

// Jagged comic-burst outline, stretched behind the move name.
const SPLASH_POINTS =
  '0,50 7,30 2,10 20,18 28,0 40,14 52,2 60,16 74,0 80,18 98,8 92,30 100,50 92,70 98,92 80,82 74,100 60,84 52,98 40,86 28,100 20,82 2,90 7,70';

/** Special move names, splashed on the attacker's side just under the combo counter. */
export function SpecialCallouts({
  callouts,
  paused,
  onDone,
}: {
  callouts: SpecialCallout[];
  paused: boolean;
  onDone: (key: number) => void;
}) {
  const language = useLanguage();
  return (
    <div className="pointer-events-none absolute inset-0 select-none" data-paused={paused}>
      {callouts.map(({ key, slot, moveId }) => {
        const move = getMove(moveId);
        const name = moveName(moveId, language);
        const left = slot === 0;
        return (
          <div
            key={key}
            role="status"
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) onDone(key);
            }}
            data-side={left ? 'left' : 'right'}
            className={clsx('special-callout absolute top-[92px]', left ? 'left-[14px]' : 'right-[14px]')}
          >
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute top-[-7px] left-[-6px] overflow-visible"
              style={{ width: 'calc(100% + 12px)', height: 'calc(100% + 14px)' }}
              aria-hidden="true"
            >
              <polygon
                points={SPLASH_POINTS}
                fill={move.vfxColor ?? '#fde047'}
                stroke="#1a1022"
                strokeWidth="3"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-display relative block px-[10px] py-[5px] text-[14px] leading-none font-black whitespace-nowrap text-white italic [-webkit-text-stroke:3px_#1a1022] [paint-order:stroke_fill]">
              {name.endsWith('!') ? name : `${name}!`}
            </span>
          </div>
        );
      })}
    </div>
  );
}
