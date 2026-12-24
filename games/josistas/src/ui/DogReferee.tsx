import { DOGS, type DogDef, DogPicture } from '@shared/dogs';
import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import type { GameEvent } from '../engine/types';
import { josistasText } from '../i18n/text';

export interface RefereeCall {
  key: number;
  dog: DogDef;
  side: 'left' | 'right';
}

export const REFEREE_COOLDOWN_MS = 4000;

/** The dogs referee the LNEJ: one pops in to blow the whistle on a fumble or a tempo shift. */
export function isRefereeMoment(event: GameEvent): boolean {
  return event.type === 'fumble' || (event.type === 'cue' && event.cue.type === 'tempo_warning');
}

export class DogReferees {
  private lastDog = -1;
  private lastAt = -Infinity;
  private count = 0;

  constructor(private random: () => number = Math.random) {}

  handle(events: readonly GameEvent[], now: number): RefereeCall | null {
    if (!events.some(isRefereeMoment) || now - this.lastAt < REFEREE_COOLDOWN_MS) return null;
    this.lastAt = now;
    let index = Math.floor(this.random() * (DOGS.length - (this.lastDog < 0 ? 0 : 1)));
    if (this.lastDog >= 0 && index >= this.lastDog) index += 1;
    this.lastDog = index;
    this.count += 1;
    return { key: this.count, dog: DOGS[index], side: this.random() < 0.5 ? 'left' : 'right' };
  }
}

/** A referee dog pops up over a bottom corner of the stage, barks and ducks out; freezes with the match. */
export function DogReferee({
  call,
  paused,
  onDone,
}: {
  call: RefereeCall;
  paused: boolean;
  onDone: () => void;
}) {
  const t = useTranslation(josistasText);
  const left = call.side === 'left';
  return (
    <div
      role="img"
      aria-label={t.referee}
      data-paused={paused}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onDone();
      }}
      className={clsx(
        'dog-cameo pointer-events-none absolute bottom-0 z-10 aspect-square w-[15%]',
        left ? 'left-0' : 'right-0',
      )}
    >
      <DogPicture dog={call.dog} flip={!left} />
      <span
        className={clsx(
          'dog-bark absolute top-[2%] rounded-md border-2 border-black bg-white px-1 font-display text-[clamp(9px,1.6vw,13px)] leading-tight font-black text-black italic',
          left ? 'left-[72%]' : 'right-[72%]',
        )}
      >
        {t.referee}
      </span>
    </div>
  );
}
