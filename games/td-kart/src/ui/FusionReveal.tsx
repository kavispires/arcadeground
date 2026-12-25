import { useControls } from '@shared/controls';
import { useTranslation } from '@shared/i18n';
import { type Binding, ButtonPrompt } from '@shared/ui/controls';
import type { CSSProperties } from 'react';
import { FUSION_SKIP_AFTER, FUSION_TIME } from '../engine/constants';
import { BOSS_ID, FUSION_MEMBERS, RACERS } from '../engine/racers';
import { tdKartText } from '../i18n/text';
import { SheetCell } from './SheetCell';

const SKIP_BINDING: Binding = { keyboard: ['Enter'], xbox: ['A'], touch: [] };

/**
 * The Rainbow Showdown's opening (engine phase `fusion`): the eight friends converge on the stage and
 * fuse into Kafladidristemarmaris, then the countdown starts. A tap (or confirm) skips it.
 */
export function FusionReveal({
  instantSkip,
  onSkip,
}: {
  /** Already seen this visit: the skip prompt shows from the start. */
  instantSkip: boolean;
  onSkip: () => void;
}) {
  const t = useTranslation(tdKartText).race;
  const scheme = useControls();
  const boss = RACERS[BOSS_ID];
  return (
    <div
      role="status"
      aria-label={t.fusion(boss.name)}
      onPointerDown={onSkip}
      style={
        {
          '--fusion-time': `${FUSION_TIME}s`,
          '--fusion-skip': `${instantSkip ? 0 : FUSION_SKIP_AFTER}s`,
        } as CSSProperties
      }
      className="fusion-out absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#10071f]/95 select-none"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#a21caf99,transparent_64%)]"
      />
      <div className="relative grid h-[34cqw] w-full place-items-center" aria-hidden="true">
        <div className="fusion-ring absolute aspect-square w-[32cqw] rounded-full bg-[conic-gradient(#ef4444,#f59e0b,#facc15,#22c55e,#38bdf8,#a855f7,#ec4899,#ef4444)] opacity-70 blur-[0.8cqw] [mask:radial-gradient(circle,transparent_56%,black_60%,black_68%,transparent_72%)]" />
        {FUSION_MEMBERS.map((id, index) => {
          const angle = (index * Math.PI * 2) / FUSION_MEMBERS.length - Math.PI / 2;
          return (
            <div
              key={id}
              className="fusion-echo absolute"
              style={
                {
                  '--echo-x': `${Math.cos(angle) * 36}cqw`,
                  '--echo-y': `${Math.sin(angle) * 13}cqw`,
                  animationDelay: `${index * 0.02}s`,
                } as CSSProperties
              }
            >
              <span
                className="block size-[10cqw] overflow-hidden rounded-[1.4cqw] border-[0.4cqw] bg-black/40"
                style={{ borderColor: RACERS[id].primaryColor }}
              >
                <SheetCell sheet={{ kind: 'racer', id }} frame="portrait_happy" className="size-full" />
              </span>
            </div>
          );
        })}
        <div className="fusion-arrival relative [filter:drop-shadow(0_0_1.6cqw_#e879f9)]">
          <span className="fusion-pulse block size-[24cqw] overflow-hidden rounded-[2.4cqw] border-[0.6cqw] border-fuchsia-300 bg-black/40">
            <SheetCell sheet={{ kind: 'racer', id: BOSS_ID }} frame="portrait_happy" className="size-full" />
          </span>
        </div>
      </div>
      <p className="fusion-title relative mt-[1.4cqw] text-[2.2cqw] font-black tracking-[0.32em] text-fuchsia-200 uppercase">
        {t.fusionTagline}
      </p>
      <p className="fusion-title arcade-title relative px-2 text-center font-display text-[5.6cqw] leading-tight font-black text-yellow-200 italic">
        {boss.name}
      </p>
      <div aria-hidden="true" className="fusion-flash pointer-events-none absolute inset-0 bg-white" />
      <p className="fusion-hint absolute right-[2%] bottom-[3%] rounded-full bg-black/55 px-[1.4cqw] py-[0.6cqw] text-[clamp(10px,1.8cqw,15px)] font-bold text-white/85 uppercase">
        {scheme === 'touch' ? t.tapToSkip : <ButtonPrompt binding={SKIP_BINDING}>{t.skip}</ButtonPrompt>}
      </p>
    </div>
  );
}
