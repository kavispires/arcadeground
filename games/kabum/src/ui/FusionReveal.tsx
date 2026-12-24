import { useTranslation } from '@shared/i18n';
import type { CSSProperties } from 'react';
import { CHARACTERS, FUSION_MEMBERS } from '../engine/characters';
import { kabumText } from '../i18n/text';
import { Portrait } from './SpriteFrame';

/** The boss match's opening: the eight friends converge on the board and fuse into Kafladidristemarmaris. */
export function FusionReveal({ paused }: { paused: boolean }) {
  const t = useTranslation(kabumText).campaign;
  return (
    <div
      role="status"
      data-paused={paused}
      style={{ containerType: 'size' }}
      className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden bg-[#10071f]/95"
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
                  '--echo-x': `${Math.cos(angle) * 38}cqw`,
                  '--echo-y': `${Math.sin(angle) * 19}cqh`,
                } as CSSProperties
              }
            >
              <Portrait id={id} size={96} className="size-[15cqmin]! rounded-xl bg-black/30" />
            </div>
          );
        })}
        <div className="fusion-arrival relative [filter:drop-shadow(0_0_14px_#e879f9)]">
          <Portrait id="kafladidristemarmaris" size={192} className="size-[36cqmin]! rounded-2xl" />
        </div>
      </div>
      <p className="relative text-[clamp(10px,2.4cqw,16px)] font-black tracking-[0.32em] text-fuchsia-200 uppercase">
        {t.fusionTagline}
      </p>
      <p className="fusion-arrival arcade-title font-display relative px-2 text-center text-[clamp(20px,5.4cqw,44px)] leading-tight font-black text-yellow-200">
        {CHARACTERS.kafladidristemarmaris.name}
      </p>
    </div>
  );
}
