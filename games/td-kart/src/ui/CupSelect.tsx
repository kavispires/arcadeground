import { useLanguage, useTranslation } from '@shared/i18n';
import { Logo, MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { Lock, Trophy as TrophyIcon } from 'lucide-react';
import {
  bestTime,
  isCcUnlocked,
  isCupOpen,
  isRacerUnlocked,
  isTrackUnlocked,
  type Progress,
  playableCc,
  type Trophy,
} from '../engine/progression';
import { BOSS_ID, RACERS } from '../engine/racers';
import { CUP_IDS, CUP_TRACKS, TRACK_IDS, TRACKS } from '../engine/tracks';
import type { CupId, GameMode } from '../engine/types';
import { cupName, trackName } from '../i18n/content';
import { tdKartText } from '../i18n/text';
import { CC_CLASSES, type RaceSetup } from '../state/useSaveStore';
import { RacerPicker, StatBars } from './ChooseRacer';
import { formatTime } from './Hud';

const TROPHY_COLORS: Record<Trophy, string> = { gold: '#facc15', silver: '#e2e8f0', bronze: '#d97706' };

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  locked,
  hintId,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  /** Options shown with a lock and disabled. */
  locked?: (option: T) => boolean;
  hintId?: string;
}) {
  return (
    <fieldset className="flex flex-wrap items-center justify-center gap-2">
      <legend className="sr-only">{label}</legend>
      <span aria-hidden="true" className="text-sm text-white/70">
        {label}
      </span>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          disabled={locked?.(option)}
          aria-describedby={locked?.(option) ? hintId : undefined}
          onClick={() => onChange(option)}
          className={clsx(
            'inline-flex items-center gap-1 rounded-lg border px-3 py-1 font-display text-sm font-black focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-45',
            option === value
              ? 'border-accent bg-accent text-ink'
              : 'border-white/20 bg-white/10 text-white hover:bg-white/20',
          )}
        >
          {locked?.(option) && <Lock className="size-3.5" aria-hidden="true" />}
          {option}
        </button>
      ))}
    </fieldset>
  );
}

function CupCard({
  cup,
  progress,
  selected,
  onPick,
}: {
  cup: CupId;
  progress: Progress;
  selected: boolean;
  onPick: () => void;
}) {
  const language = useLanguage();
  const t = useTranslation(tdKartText).setup;
  const open = isCupOpen(progress, cup);
  return (
    <button
      type="button"
      disabled={!open}
      aria-pressed={selected}
      onClick={onPick}
      className={clsx(
        'flex flex-col gap-1 rounded-2xl border p-3 text-left text-white transition focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-50',
        selected ? 'border-accent bg-accent/20' : 'border-white/10 bg-white/5 enabled:hover:border-accent/70',
        cup === 'rainbow' && 'bg-[linear-gradient(120deg,#ef444433,#f59e0b33,#22c55e33,#3b82f633,#a855f733)]',
      )}
    >
      <span className="flex items-center justify-between gap-2 font-display text-lg font-black">
        {cupName(cup, language)}
        {!open && <Lock className="size-4" aria-hidden="true" />}
      </span>
      <ul className="text-xs text-white/75">
        {CUP_TRACKS[cup].map((id) => (
          <li key={id}>{trackName(id, language)}</li>
        ))}
      </ul>
      {cup !== 'rainbow' && (
        <span className="mt-1 flex gap-2">
          {CC_CLASSES.map((cc) => {
            const trophy = progress.cupTrophies[`${cup}_${cc}`];
            return (
              <span key={cc} className="flex items-center gap-0.5 text-[10px] text-white/60">
                <TrophyIcon
                  className="size-3.5"
                  aria-label={trophy ? `${cc}: ${t.trophy[trophy]}` : undefined}
                  aria-hidden={trophy ? undefined : true}
                  style={{ color: trophy ? TROPHY_COLORS[trophy] : 'rgb(255 255 255 / 0.2)' }}
                />
                {cc}
              </span>
            );
          })}
        </span>
      )}
    </button>
  );
}

/** Course grid for Single Race and Time Trial; courses unlock with their owner. */
function CoursePicker({
  progress,
  value,
  onPick,
}: {
  progress: Progress;
  value: RaceSetup['trackId'];
  onPick: (id: RaceSetup['trackId']) => void;
}) {
  const language = useLanguage();
  const t = useTranslation(tdKartText).setup;
  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-5">
      {TRACK_IDS.map((id) => {
        const open = isTrackUnlocked(progress, id);
        const owner = RACERS[TRACKS[id].ownerId].name;
        return (
          <button
            key={id}
            type="button"
            disabled={!open}
            aria-pressed={id === value}
            title={open ? undefined : t.lockedCourse}
            onClick={() => onPick(id)}
            className={clsx(
              'rounded-xl border px-2 py-2 text-left text-white focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-45',
              id === value
                ? 'border-accent bg-accent/20'
                : 'border-white/10 bg-white/5 enabled:hover:border-accent/70',
            )}
          >
            <span className="flex items-center gap-1 font-display text-sm leading-tight font-black">
              {!open && <Lock className="size-3 shrink-0" aria-hidden="true" />}
              {open ? trackName(id, language) : '???'}
            </span>
            <span className="text-[11px] text-white/60">{open ? t.owner(owner) : t.lockedCourse}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * The pre-race screen for every mode: racer, then cup (Grand Prix, with the Rainbow Showdown as a 4th
 * card), course (Single Race / Time Trial) or the boss briefing, engine class and options.
 */
export function CupSelect({
  mode,
  setup,
  progress,
  onChange,
  onMode,
  onStart,
  onBack,
}: {
  mode: GameMode;
  setup: RaceSetup & { racer: NonNullable<RaceSetup['racer']> };
  progress: Progress;
  onChange: (setup: Partial<RaceSetup>) => void;
  onMode: (mode: GameMode) => void;
  onStart: () => void;
  onBack: () => void;
}) {
  const t = useTranslation(tdKartText).setup;
  const best = mode === 'time_trial' ? bestTime(progress, setup.trackId, setup.cc) : null;
  const trackOpen = isTrackUnlocked(progress, setup.trackId);
  const canStart = mode === 'grand_prix' || mode === 'boss_showdown' || trackOpen;
  return (
    <Screen className="gap-4">
      <Logo small>{t.titles[mode]}</Logo>
      <section className="flex w-full flex-col items-center gap-2" aria-label={t.racer}>
        <RacerPicker
          value={setup.racer}
          isUnlocked={(id) => isRacerUnlocked(progress, id)}
          onPick={(racer) => onChange({ racer })}
        />
        <div className="flex items-center gap-3 rounded-xl bg-black/30 px-3 py-2">
          <span className="font-display text-xl font-black">{RACERS[setup.racer].name}</span>
          <StatBars id={setup.racer} className="w-44" />
        </div>
      </section>

      {mode === 'grand_prix' && (
        <section className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4" aria-label={t.cup}>
          {CUP_IDS.map((cup) => (
            <CupCard
              key={cup}
              cup={cup}
              progress={progress}
              selected={cup === setup.cup}
              onPick={() => (cup === 'rainbow' ? onMode('boss_showdown') : onChange({ cup }))}
            />
          ))}
        </section>
      )}

      {(mode === 'single_race' || mode === 'time_trial') && (
        <section className="w-full" aria-label={t.course}>
          <CoursePicker
            progress={progress}
            value={setup.trackId}
            onPick={(trackId) => onChange({ trackId })}
          />
        </section>
      )}

      {mode === 'boss_showdown' && (
        <section className="flex max-w-xl flex-col items-center gap-2 text-center text-white/80">
          <p>{t.bossIntro(RACERS[BOSS_ID].name)}</p>
          {progress.rainbow8KartUnlocked && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={setup.rainbow8}
                onChange={(event) => onChange({ rainbow8: event.currentTarget.checked })}
                aria-describedby="eight-kart-hint"
                className="accent-accent"
              />
              {t.eightKart}
            </label>
          )}
          {progress.rainbow8KartUnlocked && (
            <p id="eight-kart-hint" className="text-xs text-white/60">
              {t.eightKartHint}
            </p>
          )}
        </section>
      )}

      <Segmented
        label={t.engineClass}
        value={playableCc(progress, setup.cc)}
        options={CC_CLASSES}
        onChange={(cc) => onChange({ cc })}
        locked={(cc) => !isCcUnlocked(progress, cc)}
        hintId="cc-locked-hint"
      />
      {!isCcUnlocked(progress, '200cc') && (
        <p id="cc-locked-hint" className="-mt-2 text-xs text-white/60">
          {t.ccLocked}
        </p>
      )}

      {mode === 'single_race' && (
        <label
          className="flex cursor-pointer items-center gap-2 text-sm text-white/85"
          title={t.equalStatsHint}
        >
          <input
            type="checkbox"
            checked={setup.equalStats}
            onChange={(event) => onChange({ equalStats: event.currentTarget.checked })}
            className="accent-accent"
          />
          {t.equalStats}
        </label>
      )}
      {mode === 'time_trial' && (
        <div className="text-center text-sm text-white/75">
          <p>{best ? t.best(formatTime(best.lap), formatTime(best.total)) : t.noBest}</p>
          <p className="text-xs text-white/55">{t.trialHint}</p>
        </div>
      )}

      <div className="flex gap-3">
        <MenuButton back onClick={onBack}>
          {t.back}
        </MenuButton>
        <MenuButton primary autoFocus disabled={!canStart} onClick={onStart}>
          {t.start}
        </MenuButton>
      </div>
    </Screen>
  );
}
