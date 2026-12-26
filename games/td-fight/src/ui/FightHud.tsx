import { useLanguage, useTranslation } from '@shared/i18n';
import { CalloutBurst } from '@shared/ui/CalloutBurst';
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
      className={clsx('flex min-w-0 flex-col gap-[3px]', side === 'right' && 'items-end')}
      style={{ width: boss ? 146 : 138 }}
    >
      <div className="relative h-[22px] w-full overflow-hidden rounded-[3px] border border-black/80 bg-[#3b0a0a] shadow-[0_0_0_1px_rgba(255,255,255,0.25)]">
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
        <div className="h-[6px] w-[70%] overflow-hidden rounded-full bg-black/60">
          <div
            className="h-full bg-cyan-300"
            style={{ width: `${fighter.run}%`, marginLeft: side === 'right' ? `${100 - fighter.run}%` : 0 }}
          />
        </div>
      )}
      <div className={clsx('flex max-w-full items-center gap-1', side === 'right' && 'flex-row-reverse')}>
        <span
          className={clsx(
            'font-display truncate leading-none font-black tracking-wide text-white uppercase [text-shadow:0_2px_0_#000]',
            // Kafladidristemarmaris's name would overflow the bar at full size.
            fighter.name.length > 12 ? 'text-[12px]' : 'text-[20px]',
          )}
        >
          {fighter.name}
        </span>
      </div>
    </div>
  );
}

function Pips({ won, total }: { won: number; total: number }) {
  if (total <= 1) return null;
  return (
    <div className="flex gap-[5px]">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={clsx(
            'size-[12px] rounded-full border-2 border-black/70',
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

/** Health bars, run meters, round pips, timer, combo and banners in the 360×270 logical space. */
export function FightHud({ hud }: { hud: HudSnapshot }) {
  const t = useTranslation(tdFightText).fight;
  if (hud.fusionReveal) return <FusionReveal paused={hud.paused} />;
  const boss = hud.p2.isBoss;
  return (
    <div className="relative h-full w-full select-none">
      <div className="absolute top-[6px] right-[8px] left-[8px] flex items-start justify-between">
        <div className="flex flex-col gap-[4px]">
          <Bar fighter={hud.p1} side="left" />
          <Pips won={hud.p1.rounds} total={hud.roundsToWin} />
        </div>
        <div className="font-display mt-[-2px] min-w-[52px] text-center text-[40px] leading-none font-black text-white [text-shadow:0_3px_0_#000]">
          {hud.timerSec === null ? '∞' : hud.timerSec}
        </div>
        <div className="flex flex-col items-end gap-[4px]">
          <Bar fighter={hud.p2} side="right" boss={boss} />
          {boss ? (
            <span className="text-[16px] leading-none font-bold tracking-widest text-pink-300 uppercase [text-shadow:0_2px_0_#000]">
              {t.bossPhase(hud.p2.bossPhase ?? 1)}
            </span>
          ) : (
            <Pips won={hud.p2.rounds} total={hud.roundsToWin} />
          )}
        </div>
      </div>
      {hud.combo && (
        <div
          className={clsx(
            'font-display absolute top-[86px] text-[13px] leading-tight font-black text-yellow-300 italic [text-shadow:0_2px_0_#7c2d12]',
            hud.combo.slot === 0 ? 'left-[10px]' : 'right-[10px] text-right',
          )}
        >
          {hud.combo.text}
        </div>
      )}
      {hud.bannerText && (
        <div className="absolute inset-x-0 top-[108px] flex flex-col items-center">
          <div
            key={hud.bannerText}
            className={clsx(
              'arcade-title font-display animate-[pop_0.25s_ease-out] leading-none font-black tracking-wide text-yellow-300 italic',
              // The fusion's long name would overflow the 360-wide view at full size.
              hud.bannerText.length > 18 ? 'text-[20px]' : 'text-[34px]',
            )}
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
          <CalloutBurst
            key={key}
            text={name}
            side={left ? 'left' : 'right'}
            color={move.vfxColor ?? '#fde047'}
            className={clsx('top-[108px]', left ? 'left-[14px]' : 'right-[14px]')}
            onDone={() => onDone(key)}
          />
        );
      })}
    </div>
  );
}
