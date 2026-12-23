import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { tdFightText } from '../i18n/text';
import { type Cameo, dogImageUrl } from './dogCameos';

/** Foreground dog that pops in from a bottom corner, barks and leaves. Lives in the 480×270 HUD layer. */
export function DogCameoView({
  cameo,
  paused,
  onDone,
}: {
  cameo: Cameo;
  paused: boolean;
  onDone: () => void;
}) {
  const t = useTranslation(tdFightText).fight;
  const url = dogImageUrl(cameo.dog.id);
  const left = cameo.side === 'left';
  return (
    <div
      role="img"
      aria-label={t.dogBarks(Number(cameo.dog.id.split('-')[1]))}
      data-side={cameo.side}
      data-paused={paused}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onDone();
      }}
      className={clsx('dog-cameo absolute bottom-0 size-[104px]', left ? 'left-0' : 'right-0')}
    >
      {url ? (
        <img
          src={url}
          alt=""
          draggable={false}
          className={clsx('size-full object-contain object-bottom', !left && '-scale-x-100')}
        />
      ) : (
        <PlaceholderDog coat={cameo.dog.coat} flip={!left} />
      )}
      <span
        className={clsx(
          'dog-bark font-display absolute top-1 rounded-md border-2 border-black bg-white px-1 text-[13px] leading-tight font-black text-black italic',
          left ? 'left-[78px]' : 'right-[78px]',
        )}
      >
        WOOF!
      </span>
    </div>
  );
}

function PlaceholderDog({ coat, flip }: { coat: string; flip: boolean }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={clsx('size-full', flip && '-scale-x-100')}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M22 100 Q20 64 44 60 L70 60 Q88 64 86 100 Z" fill={coat} stroke="#111" strokeWidth="3" />
      <ellipse cx="52" cy="44" rx="26" ry="23" fill={coat} stroke="#111" strokeWidth="3" />
      <path d="M30 30 Q18 32 20 56 Q30 50 34 40 Z" fill={coat} stroke="#111" strokeWidth="3" />
      <path d="M74 30 Q88 32 86 56 Q76 50 70 40 Z" fill={coat} stroke="#111" strokeWidth="3" />
      <ellipse cx="66" cy="54" rx="12" ry="9" fill="#f5efe6" stroke="#111" strokeWidth="2.5" />
      <ellipse cx="73" cy="50" rx="4.5" ry="3.5" fill="#111" />
      <circle cx="38" cy="40" r="3.5" fill="#111" />
      <circle cx="56" cy="40" r="3.5" fill="#111" />
      <path d="M60 60 Q66 68 72 60" fill="#e5484d" stroke="#111" strokeWidth="2" />
    </svg>
  );
}
