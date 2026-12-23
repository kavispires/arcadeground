import { DogPicture } from '@shared/dogs';
import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { tdFightText } from '../i18n/text';
import type { Cameo } from './dogCameos';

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
      <DogPicture dog={cameo.dog} flip={!left} />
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
