import { DogPicture } from '@shared/dogs';
import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { kabumText } from '../i18n/text';
import type { Cameo } from './dogCameos';

/** A dog pops up over a bottom corner of the stage, beside the arena, barks and ducks out. Freezes with the match. */
export function DogCameoView({
  cameo,
  paused,
  onDone,
}: {
  cameo: Cameo;
  paused: boolean;
  onDone: () => void;
}) {
  const t = useTranslation(kabumText).hud;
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
      className={clsx(
        'dog-cameo pointer-events-none absolute bottom-0 z-10 aspect-square w-[17%]',
        left ? 'left-0' : 'right-0',
      )}
    >
      <DogPicture dog={cameo.dog} flip={!left} />
      <span
        className={clsx(
          'dog-bark font-display absolute top-[2%] rounded-md border-2 border-black bg-white px-1 text-[clamp(9px,1.6vw,13px)] leading-tight font-black text-black italic',
          left ? 'left-[72%]' : 'right-[72%]',
        )}
      >
        WOOF!
      </span>
    </div>
  );
}
