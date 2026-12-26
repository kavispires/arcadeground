import { useTranslation } from '@shared/i18n';
import type { CSSProperties } from 'react';
import { BOSS_ID, FUSION_MEMBERS, JOSISTAS } from '../engine/josistas';
import { josistasText } from '../i18n/text';
import { Portrait } from './Portrait';

/** How long the Grand Final's fusion plays before the briefing / count-in. Matches the CSS timings. */
export const FUSION_REVEAL_MS = 3800;

/** The Grand Final's opening: the eight friends converge on the table and fuse into Kafladidristemarmaris. */
export function FusionReveal() {
  const t = useTranslation(josistasText).fusion;
  return (
    <div
      role="status"
      style={{ containerType: 'size' }}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-[#10071f]/95"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#a21caf99,transparent_64%)]"
      />
      <div className="relative grid h-[52cqh] w-full place-items-center" aria-hidden="true">
        {FUSION_MEMBERS.map((id, index) => {
          const angle = (index * Math.PI * 2) / FUSION_MEMBERS.length;
          return (
            <div
              key={id}
              className="fusion-echo absolute"
              style={
                {
                  '--echo-x': `${Math.cos(angle) * 34}cqw`,
                  '--echo-y': `${Math.sin(angle) * 19}cqh`,
                } as CSSProperties
              }
            >
              <Portrait id={id} size={96} className="size-[15cqmin]! rounded-xl" />
            </div>
          );
        })}
        <div className="fusion-arrival relative [filter:drop-shadow(0_0_14px_#e879f9)]">
          <Portrait id={BOSS_ID} size={192} className="size-[36cqmin]! rounded-2xl" />
        </div>
      </div>
      <p className="relative text-[clamp(10px,2.4cqw,16px)] font-black tracking-[0.32em] text-fuchsia-200 uppercase">
        {t.tagline}
      </p>
      <p className="fusion-arrival font-display relative px-2 text-center text-[clamp(20px,5.4cqw,44px)] leading-tight font-black text-yellow-200">
        {JOSISTAS[BOSS_ID].name}
      </p>
    </div>
  );
}
