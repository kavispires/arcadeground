import { useTranslation } from '@shared/i18n';
import { Logo, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { Lock } from 'lucide-react';
import { BOSS_ID, PLAYABLE_IDS, RACER_IDS, RACERS, racerStats } from '../engine/racers';
import type { RacerId, Stats } from '../engine/types';
import { tdKartText } from '../i18n/text';
import { SheetCell } from './SheetCell';

const STAT_KEYS: (keyof Stats)[] = ['speed', 'accel', 'handling', 'weight'];

export function StatBars({ id, className }: { id: RacerId; className?: string }) {
  const t = useTranslation(tdKartText).setup.stats;
  const stats = racerStats(id);
  return (
    <dl className={clsx('grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-0.5 text-[11px]', className)}>
      {STAT_KEYS.map((key) => (
        <div key={key} className="contents">
          <dt className="text-left text-white/60">{t[key]}</dt>
          <dd className="flex gap-0.5">
            <span className="sr-only">{`${stats[key]} / 5`}</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className={clsx('h-2 flex-1 rounded-sm', n <= stats[key] ? 'bg-accent' : 'bg-white/15')}
              />
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function RacerButton({
  id,
  locked,
  selected,
  onPick,
}: {
  id: RacerId;
  locked: boolean;
  selected?: boolean;
  onPick: (id: RacerId) => void;
}) {
  const t = useTranslation(tdKartText).setup;
  const racer = RACERS[id];
  return (
    <button
      type="button"
      disabled={locked}
      aria-pressed={selected}
      aria-label={locked ? t.lockedRacer : racer.name}
      onClick={() => onPick(id)}
      className={clsx(
        'group flex flex-col items-center gap-1 rounded-2xl border p-2 text-white transition focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed',
        selected
          ? 'border-accent bg-accent/20 shadow-[0_0_0_2px_var(--color-accent)]'
          : 'border-white/10 bg-white/5 enabled:hover:-translate-y-0.5 enabled:hover:border-accent/70 enabled:hover:bg-white/10',
      )}
    >
      <span
        className="relative block aspect-square w-full max-w-24 overflow-hidden rounded-xl"
        style={{ background: `linear-gradient(160deg, ${racer.primaryColor}55, ${racer.secondaryColor}88)` }}
      >
        <SheetCell
          sheet={{ kind: 'racer', id }}
          frame="portrait_happy"
          className={clsx('size-full', locked && 'brightness-0 opacity-60')}
        />
        {locked && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Lock className="size-6 text-white/80" aria-hidden="true" />
          </span>
        )}
      </span>
      <span className="font-display text-sm leading-tight font-black break-all sm:text-base">
        {locked ? '???' : racer.name}
      </span>
    </button>
  );
}

/** First launch: "Who are you?" as a 3x3 grid of names only; the pick is the only unlocked racer. */
export function ChooseRacer({ onPick }: { onPick: (id: RacerId) => void }) {
  const t = useTranslation(tdKartText).choose;
  return (
    <Screen>
      <Logo>TD Kart</Logo>
      <div className="text-center">
        <h2 className="font-display text-3xl font-black text-white">{t.heading}</h2>
        <p className="mt-1 text-white/70">{t.intro}</p>
      </div>
      <div className="grid w-full max-w-2xl grid-cols-3 gap-3">
        {[...PLAYABLE_IDS].sort(byName).map((id, index) => (
          <button
            key={id}
            type="button"
            onClick={() => onPick(id)}
            data-pad-default={index === 0 ? '' : undefined}
            className="rounded-2xl border border-white/10 bg-white/5 px-3 py-5 font-display text-xl font-black text-white transition hover:-translate-y-1 hover:border-accent-bright/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-accent-bright"
          >
            {RACERS[id].name}
          </button>
        ))}
      </div>
    </Screen>
  );
}

/** The roster row on setup screens: every racer, locked ones as silhouettes. */
const byName = (a: RacerId, b: RacerId) =>
  RACERS[a].name.localeCompare(RACERS[b].name, undefined, { sensitivity: 'base' });

/** Unlocked racers first, then locked ones, each group alphabetical by name. */
export function pickerOrder(ids: readonly RacerId[], isUnlocked: (id: RacerId) => boolean): RacerId[] {
  return [...ids].sort((a, b) => Number(!isUnlocked(a)) - Number(!isUnlocked(b)) || byName(a, b));
}

export function RacerPicker({
  value,
  isUnlocked,
  onPick,
}: {
  value: RacerId;
  isUnlocked: (id: RacerId) => boolean;
  onPick: (id: RacerId) => void;
}) {
  const ids = pickerOrder(
    RACER_IDS.filter((id) => id !== BOSS_ID || isUnlocked(id)),
    isUnlocked,
  );
  return (
    <div className="grid w-full grid-cols-5 gap-2 sm:grid-cols-10">
      {ids.map((id) => (
        <RacerButton key={id} id={id} locked={!isUnlocked(id)} selected={id === value} onPick={onPick} />
      ))}
    </div>
  );
}
