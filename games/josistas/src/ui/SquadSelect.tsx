import { useLanguage, useTranslation } from '@shared/i18n';
import { Logo, MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { ArrowLeft, Crown, Lock, Play } from 'lucide-react';
import { type CupRun, cupDef } from '../engine/cups';
import { ALL_JOSISTA_IDS, BOSS_ID, JOSISTAS, ROOKIE } from '../engine/josistas';
import { canStartMatch, type Roster, SQUAD_SIZE, tableSeats } from '../engine/roster';
import type { StageDef } from '../engine/stages';
import type { JosistaId } from '../engine/types';
import { cupName, josistaText, stageText } from '../i18n/content';
import { josistasText } from '../i18n/text';
import { Portrait } from './Portrait';

const SMALL = 'px-3! py-1! text-xs!';

/**
 * Pre-match draft: the table preview (Captain South, Rookie Stand-ins in empty seats) and the roster.
 * From 5 recruits on, exactly 4 must be at the table to start.
 */
export function SquadSelect({
  roster,
  stage,
  run,
  onToggle,
  onCaptain,
  onStart,
  onBack,
}: {
  roster: Roster;
  stage: StageDef | null;
  /** The cup being played, if any. */
  run: CupRun | null;
  onToggle: (id: JosistaId) => void;
  onCaptain: (id: JosistaId) => void;
  onStart: () => void;
  onBack: () => void;
}) {
  const text = useTranslation(josistasText);
  const t = text.squad;
  const language = useLanguage();
  const seats = tableSeats(roster);
  const drafting = roster.unlockedIds.length > SQUAD_SIZE;
  const ready = canStartMatch(roster);
  const isUnlocked = (id: JosistaId) => roster.unlockedIds.includes(id);
  const shown = ALL_JOSISTA_IDS.filter((id) => id !== BOSS_ID || isUnlocked(id)).sort(
    (a, b) =>
      Number(!isUnlocked(a)) - Number(!isUnlocked(b)) ||
      JOSISTAS[a].name.localeCompare(JOSISTAS[b].name, undefined, { sensitivity: 'base' }),
  );
  return (
    <Screen>
      <Logo small>{stage ? t.title : t.endlessTitle}</Logo>
      {run && stage && (
        <p className="text-xs font-bold tracking-wider text-accent-bright uppercase">
          {t.cupStage(
            cupName(run.cup, language),
            cupDef(run.cup).stages.indexOf(stage.id) + 1,
            cupDef(run.cup).stages.length,
          )}
        </p>
      )}
      <p className="text-center text-sm text-white/75">
        {stage ? stageText(stage.id, language).name : t.endlessIntro}
      </p>
      <section aria-labelledby="squad-table" className="w-full">
        <h2 id="squad-table" className="mb-2 font-display text-xl font-black">
          {t.table}
        </h2>
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {seats.map((occupant, seat) => (
            <li
              key={seat}
              className={clsx(
                'flex items-center gap-2 rounded-xl border p-2',
                seat === 0 ? 'border-accent/70 bg-accent/10' : 'border-white/10 bg-ink-soft/80',
              )}
            >
              <Portrait id={occupant} size={48} />
              <span className="flex min-w-0 flex-col">
                <span className="text-[11px] tracking-wider text-white/60 uppercase">
                  {t.seats[seat]}
                  {seat === 0 && ` · ${t.captain}`}
                </span>
                <span className="truncate font-bold">
                  {occupant === 'rookie' ? `#00 ${t.rookie}` : JOSISTAS[occupant].name}
                </span>
                <span className="truncate text-[11px] text-white/60">
                  {occupant === 'rookie' ? t.rookieHint : josistaText(occupant, language).perkName}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </section>
      {drafting && (
        <p
          className={clsx('text-sm font-bold', ready ? 'text-emerald-300' : 'text-accent-bright')}
          role="status"
        >
          {t.draftHint(roster.activeSquadIds.length)}
        </p>
      )}
      <ul className="grid w-full gap-2 sm:grid-cols-2">
        {shown.map((id) => {
          const j = JOSISTAS[id];
          const unlocked = roster.unlockedIds.includes(id);
          const active = roster.activeSquadIds.includes(id);
          const captain = roster.captainId === id;
          const c = josistaText(id, language);
          return (
            <li
              key={id}
              className={clsx(
                'flex items-center gap-3 rounded-2xl border p-2',
                active ? 'border-white/30 bg-white/10' : 'border-white/10 bg-ink-soft/60',
                !unlocked && 'opacity-45',
              )}
              style={{ boxShadow: `inset 4px 0 0 ${unlocked ? j.color : ROOKIE.color}` }}
            >
              <Portrait id={id} size={52} locked={!unlocked} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-display text-base font-black">
                  {unlocked ? `#${j.jerseyNumber} ${j.name}` : '???'}
                  {captain && (
                    <Crown className="ml-1 inline size-4 text-accent-bright" aria-label={t.captain} />
                  )}
                </span>
                {unlocked ? (
                  <>
                    <span className="text-xs font-bold">
                      {c.perkName} <span className="font-normal text-white/60">· {c.role}</span>
                    </span>
                    <span className="text-[11px] text-white/70">{c.perkDescription}</span>
                    <span className="text-[11px] text-accent-edge">
                      {text.choose.captainBoost}: {c.captainBoost}
                    </span>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-white/60">
                    <Lock className="size-3" aria-hidden="true" /> {t.locked}
                  </span>
                )}
              </div>
              {unlocked && (
                <div className="flex shrink-0 flex-col gap-1">
                  {!captain && (
                    <MenuButton onClick={() => onCaptain(id)} className={SMALL}>
                      {t.makeCaptain}
                    </MenuButton>
                  )}
                  {(active
                    ? roster.activeSquadIds.length > 1
                    : roster.activeSquadIds.length < SQUAD_SIZE) && (
                    <MenuButton onClick={() => onToggle(id)} className={SMALL}>
                      {active ? t.remove : t.add}
                    </MenuButton>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap justify-center gap-3">
        <MenuButton back onClick={onBack}>
          <span className="inline-flex items-center gap-2">
            <ArrowLeft className="size-4" aria-hidden="true" /> {t.back}
          </span>
        </MenuButton>
        <MenuButton primary autoFocus disabled={!ready} onClick={onStart}>
          <span className="inline-flex items-center gap-2">
            <Play className="size-4" aria-hidden="true" /> {t.start}
          </span>
        </MenuButton>
      </div>
    </Screen>
  );
}
