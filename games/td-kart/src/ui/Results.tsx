import { useTranslation } from '@shared/i18n';
import { MenuButton, Overlay, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { Trophy as TrophyIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Standing, Trophy } from '../engine/progression';
import { RACERS } from '../engine/racers';
import type { RaceResult } from '../engine/simulation';
import type { RacerId } from '../engine/types';
import { tdKartText } from '../i18n/text';
import { formatTime, ordinal } from './Hud';
import { SheetCell } from './SheetCell';

export type ResultAction = { label: string; onClick: () => void; primary?: boolean; back?: boolean };

function Portrait({ id, sad }: { id: RacerId; sad?: boolean }) {
  return (
    <span
      className="block size-7 shrink-0 overflow-hidden rounded-md"
      style={{ background: `${RACERS[id].primaryColor}66` }}
    >
      <SheetCell
        sheet={{ kind: 'racer', id }}
        frame={sad ? 'portrait_sad' : 'portrait_happy'}
        className="size-full"
      />
    </span>
  );
}

/** Banner for recruits, records and boss wins. */
export function Banner({ title, line }: { title: string; line?: string }) {
  return (
    <div className="kart-banner w-full rounded-xl border-2 border-yellow-300 bg-[linear-gradient(120deg,#ef4444,#f59e0b,#facc15)] px-3 py-2 text-center text-ink">
      <p className="font-display text-2xl leading-none font-black italic">{title}</p>
      {line && <p className="mt-1 text-sm font-semibold">{line}</p>}
    </div>
  );
}

/**
 * The end-of-race card: finishing order (or the cup standings with points), an optional banner, notes
 * and the follow-up actions.
 */
export function ResultsOverlay({
  heading,
  subheading,
  results,
  standings,
  playerRacer,
  banner,
  notes,
  actions,
}: {
  heading: string;
  subheading?: string;
  results: readonly RaceResult[];
  standings?: readonly Standing[];
  playerRacer: RacerId;
  banner?: ReactNode;
  notes?: ReactNode;
  actions: readonly ResultAction[];
}) {
  const t = useTranslation(tdKartText).results;
  return (
    <Overlay wide>
      <h2 className="font-display text-3xl font-black text-accent-bright">{heading}</h2>
      {subheading && <p className="-mt-2 text-sm text-white/60">{subheading}</p>}
      {banner}
      <div className={clsx('grid w-full gap-3', standings && 'sm:grid-cols-2')}>
        <ol className="grid gap-0.5 text-left text-sm">
          {results.map((r) => (
            <li
              key={r.kartId}
              className={clsx(
                'flex items-center gap-2 rounded-md px-2 py-0.5',
                r.isHuman ? 'bg-accent/25 font-bold text-white' : 'text-white/80',
              )}
            >
              <span className="w-9 font-display font-black italic">{ordinal(r.rank)}</span>
              <Portrait id={r.racerId} sad={r.rank > 3} />
              <span className="flex-1 truncate">
                {RACERS[r.racerId].name}
                {r.isHuman && <span className="ml-1 text-xs text-accent-bright">({t.you})</span>}
              </span>
              <span className="font-mono text-xs tabular-nums">{formatTime(r.timeMs)}</span>
            </li>
          ))}
        </ol>
        {standings && (
          <div className="text-left text-sm">
            <h3 className="mb-1 font-display font-bold text-white/80">{t.finalStandings}</h3>
            <ol className="grid gap-0.5">
              {standings.map((s, i) => (
                <li
                  key={s.racerId}
                  className={clsx(
                    'flex items-center gap-2 rounded-md px-2 py-0.5',
                    s.racerId === playerRacer ? 'bg-accent/25 font-bold' : 'text-white/80',
                  )}
                >
                  <span className="w-6 font-display font-black italic">{i + 1}</span>
                  <span className="flex-1 truncate">{RACERS[s.racerId].name}</span>
                  <span className="tabular-nums">{t.points(s.points)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      {notes}
      <div className="flex flex-wrap justify-center gap-2">
        {actions.map((a, i) => (
          <MenuButton
            key={a.label}
            primary={a.primary}
            back={a.back}
            autoFocus={a.primary || (i === 0 && !actions.some((x) => x.primary))}
            onClick={a.onClick}
          >
            {a.label}
          </MenuButton>
        ))}
      </div>
    </Overlay>
  );
}

const TROPHY_COLORS: Record<Trophy, string> = { gold: '#facc15', silver: '#e2e8f0', bronze: '#d97706' };

/** Cup podium: the top three on steps, the player's trophy and the final standings. */
export function Podium({
  heading,
  standings,
  playerRacer,
  trophy,
  unlocked200,
  onContinue,
}: {
  heading: string;
  standings: readonly Standing[];
  playerRacer: RacerId;
  trophy: Trophy | null;
  /** This cup's win just opened 200cc. */
  unlocked200?: boolean;
  onContinue: () => void;
}) {
  const t = useTranslation(tdKartText).podium;
  const results = useTranslation(tdKartText).results;
  const top = standings.slice(0, 3);
  // Classic podium order: 2nd, 1st, 3rd.
  const steps = [top[1], top[0], top[2]];
  const heights = ['h-16', 'h-24', 'h-12'];
  const places = [2, 1, 3];
  return (
    <Screen>
      <h1 className="arcade-title font-display text-center text-5xl font-black text-accent-bright italic">
        {heading}
      </h1>
      <div className="flex items-end gap-2">
        {steps.map((s, i) =>
          s ? (
            <div key={s.racerId} className="flex w-24 flex-col items-center gap-1 sm:w-32">
              <span className="kart-podium-bounce block aspect-square w-full">
                <SheetCell
                  sheet={{ kind: 'racer', id: s.racerId }}
                  frame={places[i] === 1 ? 'victory_1' : 'victory_2'}
                  className="size-full"
                />
              </span>
              <span
                className={clsx(
                  'font-display text-sm font-black',
                  s.racerId === playerRacer && 'text-accent-bright',
                )}
              >
                {RACERS[s.racerId].name}
              </span>
              <div
                className={clsx(
                  'flex w-full items-start justify-center rounded-t-lg border border-white/20 bg-white/10 pt-1 font-display text-2xl font-black italic',
                  heights[i],
                )}
              >
                {t.place(places[i])}
              </div>
            </div>
          ) : null,
        )}
      </div>
      {trophy ? (
        <p
          className="flex items-center gap-2 font-display text-2xl font-black"
          style={{ color: TROPHY_COLORS[trophy] }}
        >
          <TrophyIcon className="size-8" aria-hidden="true" /> {t.trophy[trophy]}
        </p>
      ) : (
        <p className="text-white/70">{t.noTrophy}</p>
      )}
      {unlocked200 && <p className="font-display text-xl font-black text-accent-bright">{t.unlocked200}</p>}
      <ol className="grid w-full max-w-sm gap-0.5 text-sm">
        {standings.map((s, i) => (
          <li
            key={s.racerId}
            className={clsx(
              'flex items-center gap-2 rounded-md px-2 py-0.5',
              s.racerId === playerRacer ? 'bg-accent/25 font-bold' : 'text-white/80',
            )}
          >
            <span className="w-6 font-display font-black italic">{i + 1}</span>
            <span className="flex-1">{RACERS[s.racerId].name}</span>
            <span className="tabular-nums">{results.points(s.points)}</span>
          </li>
        ))}
      </ol>
      <MenuButton primary autoFocus onClick={onContinue}>
        {t.continue}
      </MenuButton>
    </Screen>
  );
}
