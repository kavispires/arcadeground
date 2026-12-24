import { useLanguage, useTranslation } from '@shared/i18n';
import { Logo, MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { Lock, Play, Star, Trophy } from 'lucide-react';
import { isStageUnlocked, type Roster } from '../engine/roster';
import { BOSS_STAGE, STAGES, stageFeatures } from '../engine/stages';
import { MOVE_NAMES, STYLE_NAMES, stageText, VARIANT_NAMES } from '../i18n/content';
import { josistasText } from '../i18n/text';

const GRADE_STYLE = {
  try_again: 'bg-white/10 text-white/60',
  ok: 'bg-emerald-500/20 text-emerald-200',
  superb: 'bg-sky-500/20 text-sky-200',
  perfect: 'bg-accent/30 text-accent-edge',
} as const;

/** The 10-stage LNEJ season, in order; each stage unlocks when the previous one is cleared. */
export function LeagueMap({
  roster,
  onPlay,
  onBack,
}: {
  roster: Roster;
  onPlay: (stageId: number) => void;
  onBack: () => void;
}) {
  const text = useTranslation(josistasText);
  const t = text.map;
  const language = useLanguage();
  const styles = STYLE_NAMES[language];
  const nextStage = STAGES.find((s) => !roster.clearedStages.includes(s.id))?.id ?? BOSS_STAGE;
  return (
    <Screen>
      <Logo small>{t.title}</Logo>
      {roster.clearedStages.includes(BOSS_STAGE) && (
        <p className="inline-flex items-center gap-2 font-bold text-accent-bright">
          <Trophy className="size-5" aria-hidden="true" /> {t.trophy}
        </p>
      )}
      <ol className="grid w-full gap-2 sm:grid-cols-2">
        {STAGES.map((stage) => {
          const unlocked = isStageUnlocked(roster, stage.id);
          const grade = roster.stageGrades[stage.id];
          const names = stageText(stage.id, language);
          // Stages ahead show only their name; hosts never appear here, so each one is a surprise in the match.
          const home = stage.host === roster.starterId && roster.clearedStages.includes(stage.id);
          // Moves and variants show only for the current and cleared stages (never the host).
          const features = stageFeatures(stage);
          const featureNames = [
            ...features.moves.map((move) => MOVE_NAMES[language][move]),
            ...features.variants.map((variant) => VARIANT_NAMES[language][variant]),
          ];
          const featureLine = features.d20 ? `${t.d20} 🎲` : featureNames.join(' · ');
          return (
            <li key={stage.id}>
              <button
                type="button"
                disabled={!unlocked}
                onClick={() => onPlay(stage.id)}
                data-pad-default={stage.id === nextStage ? '' : undefined}
                aria-describedby={unlocked ? undefined : `stage-lock-${stage.id}`}
                className={clsx(
                  'flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-50',
                  stage.boss ? 'border-accent/60 bg-accent/10' : 'border-white/10 bg-ink-soft/80',
                  unlocked && 'hover:border-accent-bright hover:bg-white/10',
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-xs tracking-wider text-white/60 uppercase">
                    {stage.boss ? t.final : t.stage(stage.id)}
                    {unlocked && ` · ${styles[stage.style]} · ${stage.keyLabel}`}
                  </span>
                  <span className="font-display text-lg leading-tight font-black">{names.name}</span>
                  {unlocked && (
                    <>
                      <span className="text-xs text-white/70">
                        {stage.tempoLabel} BPM · {names.twist}
                      </span>
                      {featureLine && (
                        <span className="text-[11px] text-teal-200/90">
                          {t.moves}: {featureLine}
                        </span>
                      )}
                      {home && roster.homeExhibitionDone && (
                        <span className="text-[11px] text-white/50">{t.homeDone}</span>
                      )}
                    </>
                  )}
                  {!unlocked && (
                    <span id={`stage-lock-${stage.id}`} className="text-[11px] text-white/60">
                      {t.lockedHint}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {!unlocked ? (
                    <Lock className="size-5 text-white/60" aria-label={t.locked} />
                  ) : (
                    <Play className="size-5 text-accent-bright" aria-hidden="true" />
                  )}
                  {grade && (
                    <span
                      className={clsx('rounded-full px-2 py-0.5 text-[11px] font-bold', GRADE_STYLE[grade])}
                    >
                      {grade === 'perfect' && <Star className="mr-0.5 inline size-3" aria-hidden="true" />}
                      {text.grades[grade]}
                    </span>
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
