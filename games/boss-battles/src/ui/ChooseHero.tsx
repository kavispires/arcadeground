import { useTranslation } from '@shared/i18n';
import { Logo, MenuButton, Overlay, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { byName, CHARACTERS, REGULAR_IDS } from '../engine/characters';
import type { CharacterId, RegularId } from '../engine/types';
import { bossBattlesText } from '../i18n/text';
import { SheetCell } from './SheetCell';

/** Alphabetical order (case- and accent-insensitive) used by every hero list. */
export function heroOrder<T extends CharacterId>(ids: readonly T[]): T[] {
  return [...ids].sort(byName);
}

/** First launch: "Who are you?" as a 3-column grid of plain names; the pick is the only unlocked hero. */
export function ChooseHero({ onPick }: { onPick: (id: RegularId) => void }) {
  const t = useTranslation(bossBattlesText).choose;
  return (
    <Screen>
      <Logo>Boss Battles</Logo>
      <div className="text-center">
        <h2 className="font-display text-3xl font-black text-white">{t.heading}</h2>
        <p className="mt-1 text-white/70">{t.intro}</p>
      </div>
      <div className="grid w-full max-w-2xl grid-cols-3 gap-3">
        {heroOrder(REGULAR_IDS).map((id, index) => (
          <button
            key={id}
            type="button"
            onClick={() => onPick(id)}
            data-pad-default={index === 0 ? '' : undefined}
            className="rounded-2xl border border-white/10 bg-white/5 px-3 py-5 font-display text-xl font-black text-white transition hover:-translate-y-1 hover:border-accent-bright/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-accent-bright"
          >
            {CHARACTERS[id].name}
          </button>
        ))}
      </div>
    </Screen>
  );
}

/** Overworld Swap Hero: every recruited friend with their idle frame. */
export function SwapHero({
  ids,
  current,
  onPick,
  onClose,
  heading,
}: {
  ids: readonly CharacterId[];
  current: CharacterId | null;
  onPick: (id: CharacterId) => void;
  onClose: () => void;
  heading?: string;
}) {
  const t = useTranslation(bossBattlesText).swap;
  return (
    <Overlay wide>
      <h2 className="font-display text-3xl font-black text-accent-bright">{heading ?? t.heading}</h2>
      <div className="grid w-full grid-cols-3 gap-2 sm:grid-cols-5">
        {heroOrder(ids).map((id) => {
          const c = CHARACTERS[id];
          const selected = id === current;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              data-pad-default={selected ? '' : undefined}
              onClick={() => onPick(id)}
              className={clsx(
                'flex flex-col items-center gap-1 rounded-2xl border p-2 text-white transition focus-visible:outline-2 focus-visible:outline-accent-bright',
                selected
                  ? 'border-accent bg-accent/20 shadow-[0_0_0_2px_var(--color-accent)]'
                  : 'border-white/10 bg-white/5 hover:-translate-y-0.5 hover:border-accent/70 hover:bg-white/10',
              )}
            >
              <span
                className="block aspect-square w-full max-w-20 overflow-hidden rounded-xl"
                style={{ background: `linear-gradient(160deg, ${c.color}33, ${c.color}88)` }}
              >
                <SheetCell sheet={{ kind: 'hero', id }} frame="idle_1" className="size-full" />
              </span>
              <span className="font-display text-sm leading-tight font-black break-all">{c.name}</span>
            </button>
          );
        })}
      </div>
      <MenuButton back onClick={onClose}>
        {t.close}
      </MenuButton>
    </Overlay>
  );
}
