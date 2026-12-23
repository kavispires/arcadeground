import { DOGS, DogPicture } from '@shared/dogs';
import { useTranslation } from '@shared/i18n';
import { biaPopText } from '../i18n/text';

/** dog-3 is Bia's cheerleader. */
export const PRAISE_DOG = DOGS[2];

export interface Praise {
  key: number;
  /** Index into the praise lines, so the line survives a language switch. */
  line: number;
}

/** dog-3 pops up from the arena's bottom-right corner after a stage clear and cheers Bia on. */
export function DogPraise({
  praise,
  paused,
  onDone,
}: {
  praise: Praise;
  paused: boolean;
  onDone: () => void;
}) {
  const t = useTranslation(biaPopText).dog;
  const line = t.praise[praise.line % t.praise.length];
  return (
    <div
      role="img"
      aria-label={`${t.label(PRAISE_DOG.name)}: ${line}`}
      data-paused={paused}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onDone();
      }}
      className="dog-praise pointer-events-none absolute right-2 bottom-0 z-20 aspect-square w-[36%]"
    >
      <DogPicture dog={PRAISE_DOG} flip />
      <span className="dog-praise-bubble font-display absolute right-[78%] top-[4%] w-max max-w-[min(16rem,60vw)] origin-bottom-right rounded-xl border-2 border-ink bg-white px-2.5 py-1 text-[clamp(0.75rem,2.2vw,1.35rem)] leading-tight font-black text-ink italic shadow-lg">
        {line}
      </span>
    </div>
  );
}
