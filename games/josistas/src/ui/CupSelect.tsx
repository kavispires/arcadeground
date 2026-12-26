import { useLanguage, useTranslation } from '@shared/i18n';
import { Logo, MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { CircleCheck, GraduationCap, Lock, Play, Star, Trophy } from 'lucide-react';
import {
  type CardId,
  CUPS,
  type CupTrophies,
  type CupTrophy,
  cupTrophy,
  isCupFinished,
  isCupUnlocked,
} from '../engine/cups';
import type { Roster } from '../engine/roster';
import { BOSS_STAGE, stageDef, stageFeatures } from '../engine/stages';
import { cupName, MOVE_NAMES, stageText, VARIANT_NAMES } from '../i18n/content';
import { josistasText } from '../i18n/text';

const GRADE_STYLE = {
  try_again: 'bg-white/10 text-white/60',
  ok: 'bg-emerald-500/20 text-emerald-200',
  superb: 'bg-sky-500/20 text-sky-200',
  perfect: 'bg-accent/30 text-accent-edge',
} as const;

export const TROPHY_COLOR: Record<CupTrophy, string> = {
  bronze: 'text-amber-600',
  silver: 'text-slate-200',
  gold: 'text-yellow-300',
};

/**
 * The League as Mario Kart-style cups: the Tutorial first (always open), then three 3-stage cups and the Grand
 * Final, each opened by the one before.
 */
export function CupSelect({
  roster,
  trophies,
  unlockAll = false,
  tutorialDone,
  onTutorial,
  onPlay,
  onBack,
}: {
  roster: Roster;
  trophies: CupTrophies;
  /** Party Mode (debug): every cup and the Final are open. */
  unlockAll?: boolean;
  tutorialDone: boolean;
  onTutorial: () => void;
  onPlay: (cup: CardId) => void;
  onBack: () => void;
}) {
  const text = useTranslation(josistasText);
  const t = text.map;
  const language = useLanguage();
  const cleared = roster.clearedStages;
  // A new player lands on the Tutorial; after that, on the furthest open cup.
  const startHere = !tutorialDone && cleared.length === 0;
  const furthest = startHere
    ? null
    : CUPS.filter((cup) => isCupUnlocked(cleared, trophies, cup.id)).at(-1)?.id;
  return (
    <Screen>
      <Logo small>{t.title}</Logo>
      {cleared.includes(BOSS_STAGE) && (
        <p className="inline-flex items-center gap-2 font-bold text-accent-bright">
          <Trophy className="size-5" aria-hidden="true" /> {t.trophy}
        </p>
      )}
      <ol className="grid w-full max-w-xl gap-2">
        <li>
          <button
            type="button"
            onClick={onTutorial}
            data-pad-default={startHere ? '' : undefined}
            className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-ink-soft/80 px-4 py-2.5 text-left transition hover:border-accent-bright hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-accent-bright"
          >
            <GraduationCap className="size-6 shrink-0 text-accent-bright" aria-hidden="true" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-display text-lg leading-tight font-black">{t.tutorial}</span>
              <span className="text-xs text-white/70">{t.tutorialHint}</span>
            </span>
            {tutorialDone ? (
              <CircleCheck className="size-6 shrink-0 text-emerald-300" aria-label={t.tutorialDone} />
            ) : (
              <Play className="size-5 shrink-0 text-accent-bright" aria-hidden="true" />
            )}
          </button>
        </li>
        {CUPS.map((cup) => {
          const final = cup.id === 'final';
          const unlocked = isCupUnlocked(cleared, trophies, cup.id, unlockAll);
          const trophy = cup.id === 'final' ? null : cupTrophy(cleared, trophies, cup.id);
          const nextStage = cup.stages.find((id) => !cleared.includes(id));
          return (
            <li key={cup.id}>
              <button
                type="button"
                disabled={!unlocked}
                onClick={() => onPlay(cup.id)}
                data-pad-default={cup.id === furthest ? '' : undefined}
                aria-describedby={unlocked ? undefined : `cup-lock-${cup.id}`}
                className={clsx(
                  'flex h-full w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-50',
                  final ? 'border-accent/60 bg-accent/10' : 'border-white/10 bg-ink-soft/80',
                  unlocked && 'hover:border-accent-bright hover:bg-white/10',
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-xs tracking-wider text-white/60 uppercase">
                    {final ? t.final : t.stages(cup.stages[0], cup.stages[cup.stages.length - 1])}
                  </span>
                  <span className="font-display text-xl leading-tight font-black">
                    {cupName(cup.id, language)}
                  </span>
                  {!unlocked && (
                    <span id={`cup-lock-${cup.id}`} className="text-[11px] text-white/60">
                      {final ? t.lockedFinal : t.lockedHint}
                    </span>
                  )}
                  {unlocked && (
                    <ol className="grid gap-1">
                      {cup.stages.map((id) => (
                        <StageLine
                          key={id}
                          stageId={id}
                          roster={roster}
                          showName={!final}
                          showFeatures={cleared.includes(id) || id === nextStage}
                        />
                      ))}
                    </ol>
                  )}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {!unlocked ? (
                    <Lock className="size-5 text-white/60" aria-label={t.locked} />
                  ) : trophy ? (
                    <Trophy
                      className={clsx('size-7', TROPHY_COLOR[trophy])}
                      aria-label={t.best(text.trophies[trophy])}
                    />
                  ) : final && isCupFinished(cleared, trophies, 'final') ? (
                    <Trophy className="size-7 text-accent-bright" aria-label={t.trophy} />
                  ) : (
                    <Play className="size-5 text-accent-bright" aria-hidden="true" />
                  )}
                  {trophy && (
                    <span className="text-[11px] font-bold text-white/70">{text.trophies[trophy]}</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <MenuButton back onClick={onBack}>
        {t.back}
      </MenuButton>
    </Screen>
  );
}

/** A stage inside an open cup: its name and grade; moves only for cleared stages and the next one (never the host). */
function StageLine({
  stageId,
  roster,
  showName,
  showFeatures,
}: {
  stageId: number;
  roster: Roster;
  showName: boolean;
  showFeatures: boolean;
}) {
  const text = useTranslation(josistasText);
  const t = text.map;
  const language = useLanguage();
  const stage = stageDef(stageId);
  const grade = roster.stageGrades[stageId];
  const features = stageFeatures(stage);
  const featureNames = [
    ...features.moves.map((move) => MOVE_NAMES[language][move]),
    ...features.variants.map((variant) => VARIANT_NAMES[language][variant]),
  ];
  const featureLine = features.d20 ? `${t.d20} 🎲` : featureNames.join(' · ');
  const home = stage.host === roster.starterId && roster.clearedStages.includes(stageId);
  return (
    <li className="flex flex-col">
      <span className="flex items-center justify-between gap-2">
        {showName && (
          <span className="min-w-0 text-sm leading-tight font-bold">
            <span className="text-white/50">{stageId}.</span> {stageText(stageId, language).name}
          </span>
        )}
        {!showName && <span className="text-xs text-white/70">{stageText(stageId, language).twist}</span>}
        {grade && (
          <span
            className={clsx('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold', GRADE_STYLE[grade])}
          >
            {grade === 'perfect' && <Star className="mr-0.5 inline size-3" aria-hidden="true" />}
            {text.grades[grade]}
          </span>
        )}
      </span>
      {showFeatures && featureLine && (
        <span className="text-[11px] text-teal-200/90">
          {t.moves}: {featureLine}
        </span>
      )}
      {home && roster.homeExhibitionDone && <span className="text-[11px] text-white/50">{t.homeDone}</span>}
    </li>
  );
}
