import { DEMO_TEXT } from '@shared/demo';
import { useLanguage, useTranslation } from '@shared/i18n';
import { ControlsLine, ControlsTable } from '@shared/ui/controls';
import { Logo, MenuButton, Overlay, Screen, SettingsButton } from '@shared/ui/kit';
import clsx from 'clsx';
import {
  ArrowRight,
  ClipboardList,
  Crown,
  HelpCircle,
  Image,
  Infinity as InfinityIcon,
  Map as MapIcon,
  MonitorPlay,
  Play,
  RotateCcw,
  Star,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import type { CardId, CupRun, CupTrophy } from '../engine/cups';
import { JOSISTAS } from '../engine/josistas';
import { MOVE_IDS, VARIANT_IDS } from '../engine/moves';
import { BOSS_STAGE, STAGE_COUNT } from '../engine/stages';
import type { JosistaId, MatchResult } from '../engine/types';
import { cupName, josistaText, MOVE_HELP, MOVE_NAMES, VARIANT_HELP, VARIANT_NAMES } from '../i18n/content';
import { josistasText } from '../i18n/text';
import type { SaveData } from '../state/useSaveStore';
import { TROPHY_COLOR } from './CupSelect';
import { BUTTON_MOVES, controlRows, SUMMARY_ACTIONS } from './controlBindings';
import { ColourSlots } from './Hud';
import { CollectGlyph, MoveButtonGlyph } from './MoveButton';
import { Portrait } from './Portrait';

const HEADING = 'font-display text-2xl font-black italic sm:text-3xl';
const SMALL_BUTTON = 'px-4! py-1.5! text-base!';

function useControlsText() {
  const text = useTranslation(josistasText);
  const language = useLanguage();
  const t = text.controls;
  return {
    headings: { action: t.action, scheme: { keyboard: t.keyboard, xbox: t.xbox, touch: t.touch } },
    move: { label: t.move, touch: t.touchMove },
    rows: controlRows(text, language, [...BUTTON_MOVES, 'collect', 'pause', 'mute']),
    summary: controlRows(text, language, SUMMARY_ACTIONS),
  };
}

/** The selected controller's bindings, shown on the pause screen and in How to play. */
export function ControlsCard() {
  const { headings, move, rows } = useControlsText();
  return <ControlsTable headings={headings} move={move} rows={rows} />;
}

interface TitleProps {
  save: SaveData;
  onLeague: () => void;
  onEndless: () => void;
  onDemo: () => void;
  onHowTo: () => void;
  onSettings: () => void;
  onReset: () => void;
  /** Debug builds only. */
  onSprites?: () => void;
  onPartyMode?: (on: boolean) => void;
}

export function TitleScreen(props: TitleProps) {
  const { save } = props;
  const { roster } = save;
  const text = useTranslation(josistasText);
  const t = text.title;
  const controls = useControlsText();
  const demo = useTranslation(DEMO_TEXT);
  const [confirmReset, setConfirmReset] = useState(false);
  const won = roster.clearedStages.includes(BOSS_STAGE);
  return (
    <Screen className="justify-center">
      <div className="flex flex-col items-center gap-2">
        <Trophy
          className="size-12 text-accent-bright drop-shadow-[0_0_18px_rgba(250,204,21,0.6)]"
          aria-hidden="true"
        />
        <Logo>{text.gameTitle}</Logo>
        <p className="text-center text-sm font-semibold tracking-[0.25em] text-white/80 uppercase">
          {t.tagline}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-1" aria-hidden="true">
        {roster.activeSquadIds.map((id) => (
          <Portrait key={id} id={id} size={56} />
        ))}
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <MenuButton primary autoFocus onClick={props.onLeague}>
          <span className="inline-flex items-center gap-2">
            <MapIcon className="size-5" aria-hidden="true" /> {t.league}
            <span className="text-sm font-bold tracking-normal normal-case opacity-80">
              {won ? t.leagueWon : t.leagueProgress(roster.clearedStages.length, STAGE_COUNT)}
            </span>
          </span>
        </MenuButton>
        <MenuButton onClick={props.onEndless}>
          <span className="flex flex-col items-center leading-tight">
            <span className="inline-flex items-center gap-2">
              <InfinityIcon className="size-5" aria-hidden="true" /> {t.endless}
            </span>
            {(save.endlessBestStreak > 0 || save.endlessBestBpm > 0) && (
              <span className="text-[11px] font-bold tracking-normal normal-case opacity-80">
                {t.endlessBest(save.endlessBestStreak, save.endlessBestBpm)}
              </span>
            )}
          </span>
        </MenuButton>
        <div className="grid grid-cols-3 gap-3">
          <MenuButton onClick={props.onDemo} className="px-2! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <MonitorPlay className="size-4" aria-hidden="true" /> {demo.button}
            </span>
          </MenuButton>
          <MenuButton onClick={props.onHowTo} className="px-2! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <HelpCircle className="size-4" aria-hidden="true" /> {t.howToPlay}
            </span>
          </MenuButton>
          <SettingsButton onClick={props.onSettings} className="px-2! text-sm!" />
        </div>
        {props.onSprites && (
          <MenuButton onClick={props.onSprites} className="py-1.5! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <Image className="size-4" aria-hidden="true" /> {t.sprites}
            </span>
          </MenuButton>
        )}
      </div>
      <ControlsLine move={controls.move} rows={controls.summary} className="text-white/60" />
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/60">
        {roster.captainId && <span>{t.playingAs(JOSISTAS[roster.captainId].name)}</span>}
        <span>{t.roster(roster.unlockedIds.length)}</span>
        {props.onPartyMode && (
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={save.unlockAllPartyMode}
              onChange={(event) => props.onPartyMode?.(event.target.checked)}
              className="accent-yellow-500"
            />
            {t.partyMode}
          </label>
        )}
        {confirmReset ? (
          <span className="inline-flex flex-wrap items-center justify-center gap-2">
            {t.eraseProgress}
            <button
              type="button"
              className="font-bold text-rose-300 hover:text-rose-200"
              onClick={() => {
                props.onReset();
                setConfirmReset(false);
              }}
            >
              {t.confirmReset}
            </button>
            <button type="button" className="hover:text-white" onClick={() => setConfirmReset(false)}>
              {t.cancel}
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className="hover:text-white">
            {t.resetSave}
          </button>
        )}
      </div>
    </Screen>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const t = useTranslation(josistasText).howTo;
  const language = useLanguage();
  return (
    <Overlay wide>
      <h2 className={clsx(HEADING, 'text-accent-bright')}>{t.title}</h2>
      <div className="grid gap-2 text-left text-sm text-white/85">
        <p>{t.rules}</p>
        <section className="grid gap-1" aria-labelledby="howto-colours">
          <h3
            id="howto-colours"
            className="flex items-center gap-1.5 font-display text-base font-bold text-teal-200"
          >
            {t.coloursTitle}
            <CollectGlyph />
          </h3>
          <p>{t.colours}</p>
        </section>
        <p>{t.grading}</p>
        <p>{t.progression}</p>
        <p>{t.recruiting}</p>
        <p>{t.endless}</p>
      </div>
      <section className="grid gap-1 text-left text-sm text-white/85" aria-labelledby="howto-moves">
        <h3 id="howto-moves" className="font-display text-base font-bold text-teal-200">
          {t.moves}
        </h3>
        <p className="text-white/70">{t.movesIntro}</p>
        <ul className="grid gap-1">
          {MOVE_IDS.map((move) => (
            <li key={move}>
              <span className="inline-flex items-center gap-1 font-bold text-white">
                <MoveButtonGlyph move={move} />
                {MOVE_NAMES[language][move]}
              </span>
              : {MOVE_HELP[language][move]}
            </li>
          ))}
        </ul>
        <p>{t.d20}</p>
        <h3 className="font-display text-base font-bold text-teal-200">{t.variants}</h3>
        <ul className="grid gap-1">
          {VARIANT_IDS.map((variant) => (
            <li key={variant}>
              <span className="font-bold text-white">{VARIANT_NAMES[language][variant]}</span>:{' '}
              {VARIANT_HELP[language][variant]}
            </li>
          ))}
        </ul>
      </section>
      <ControlsCard />
      <MenuButton primary autoFocus back onClick={onClose}>
        {t.close}
      </MenuButton>
    </Overlay>
  );
}

/** Game-specific rows under the shared audio settings. */
export function GameplaySettings({
  save,
  onPureEar,
  onTouchDpad,
  onCalibrate,
}: {
  save: SaveData;
  onPureEar: (on: boolean) => void;
  onTouchDpad: (on: boolean) => void;
  onCalibrate: () => void;
}) {
  const t = useTranslation(josistasText).settings;
  return (
    <section className="mt-4 grid gap-2 text-sm" aria-labelledby="settings-gameplay">
      <h3 id="settings-gameplay" className="font-display text-lg font-bold">
        {t.gameplay}
      </h3>
      <label className="inline-flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          checked={save.pureEarMode}
          onChange={(event) => onPureEar(event.target.checked)}
          className="accent-yellow-500"
        />
        {t.pureEar}
      </label>
      <label className="inline-flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          checked={save.touchDpad}
          onChange={(event) => onTouchDpad(event.target.checked)}
          className="accent-yellow-500"
        />
        {t.touchDpad}
      </label>
      <div className="flex items-center justify-between gap-2">
        <span>{t.calibration(save.audioOffsetMs)}</span>
        <MenuButton onClick={onCalibrate} className="px-3! py-1! text-sm!">
          {t.calibrate}
        </MenuButton>
      </div>
    </section>
  );
}

export function PauseOverlay({
  onResume,
  onRestart,
  onQuit,
  onSettings,
  onBriefing,
}: {
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  onSettings: () => void;
  /** League stages: shows the stage's briefing again (stage 1 shows the basics). */
  onBriefing?: () => void;
}) {
  const t = useTranslation(josistasText).pause;
  return (
    <Overlay wide>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <p className={clsx(HEADING, 'mr-2 text-accent-bright')}>{t.paused}</p>
        <MenuButton primary autoFocus back onClick={onResume} className={SMALL_BUTTON}>
          <span className="inline-flex items-center gap-2">
            <Play className="size-4" aria-hidden="true" /> {t.resume}
          </span>
        </MenuButton>
        <MenuButton onClick={onRestart} className={SMALL_BUTTON}>
          <span className="inline-flex items-center gap-2">
            <RotateCcw className="size-4" aria-hidden="true" /> {t.restart}
          </span>
        </MenuButton>
        <MenuButton onClick={onQuit} className={SMALL_BUTTON}>
          {t.quit}
        </MenuButton>
      </div>
      <ControlsCard />
      <div className="flex flex-wrap justify-center gap-2">
        {onBriefing && (
          <MenuButton onClick={onBriefing} className={SMALL_BUTTON}>
            <span className="inline-flex items-center gap-2">
              <ClipboardList className="size-4" aria-hidden="true" /> {t.briefing}
            </span>
          </MenuButton>
        )}
        <SettingsButton onClick={onSettings} className={SMALL_BUTTON} />
      </div>
    </Overlay>
  );
}

export interface ResultExtras {
  homeExhibition: boolean;
  newBest: boolean;
}

/** A stage played inside a cup run: where the run stands, and its trophy once the last stage is cleared. */
export interface CupResult {
  id: CardId;
  run: CupRun;
  /** 1-based position of the stage just played. */
  stageNumber: number;
  total: number;
  trophy: CupTrophy | null;
  average: number;
  newBest: boolean;
}

export function ResultOverlay({
  result,
  extras,
  cup,
  onRetry,
  onSquad,
  onNext,
  onMap,
}: {
  result: MatchResult;
  extras: ResultExtras;
  cup: CupResult | null;
  /** Null for a cleared stage of a cup run (the run moves on). */
  onRetry: (() => void) | null;
  onSquad: (() => void) | null;
  onNext: (() => void) | null;
  onMap: () => void;
}) {
  const text = useTranslation(josistasText);
  const t = text.result;
  const language = useLanguage();
  const endless = result.mode === 'endless';
  const percent = `${Math.round(result.accuracy * 100)}%`;
  const inCup = !!cup && !cup.trophy;
  const retryPrimary = !onNext && !!onRetry;
  const mapPrimary = !onNext && !onRetry;
  const rows: [string, string | number][] = endless
    ? [
        [t.bestStreak, result.bestStreak],
        [t.bestBpm, result.bestBpm],
        [t.score, result.score.toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US')],
      ]
    : [
        [t.accuracy, percent],
        [t.perfects, result.perfects],
        [t.goods, result.goods],
        [t.misses, result.misses],
        [t.bestStreak, result.bestStreak],
        [t.score, result.score.toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US')],
      ];
  return (
    <Overlay wide>
      {cup && (
        <p className="text-xs font-bold tracking-wider text-white/70 uppercase">
          {t.cupProgress(cupName(cup.id, language), cup.stageNumber, cup.total)}
        </p>
      )}
      <p className={clsx(HEADING, result.cleared || endless ? 'text-accent-bright' : 'text-white')}>
        {endless ? t.endlessOver : result.cleared ? t.stageClear : text.grades.try_again}
      </p>
      {!endless && (
        <p className="font-display text-4xl font-black text-white italic">
          {result.grade === 'perfect' && (
            <Star className="mr-1 inline size-8 text-accent-bright" aria-hidden="true" />
          )}
          {text.grades[result.grade]}
        </p>
      )}
      {!endless && (
        <div className="flex items-center gap-2 text-sm" data-testid="result-colours">
          <span className="text-white/60">{t.colours}</span>
          <ColourSlots targets={result.targetColours} collected={result.colours} label={t.colours} />
        </div>
      )}
      {!endless && !result.cleared && <p className="text-sm text-white/75">{t.tryAgainText}</p>}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt className="text-white/60">{label}</dt>
            <dd className="font-mono text-accent-bright">{value}</dd>
          </div>
        ))}
      </dl>
      {result.goldRibbon && <p className="font-bold text-accent-bright">{t.goldRibbon}</p>}
      {extras.homeExhibition && <p className="font-bold text-accent-edge">{t.homeExhibition}</p>}
      {extras.newBest && <p className="font-bold text-accent-bright">{t.newBest}</p>}
      {result.cheated && <p className="text-xs text-white/50">{t.cheated}</p>}
      {cup?.trophy && (
        <p className={clsx('inline-flex items-center gap-2 font-bold', TROPHY_COLOR[cup.trophy])}>
          <Trophy className="size-5" aria-hidden="true" /> {text.cup.trophy(text.trophies[cup.trophy])}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {onNext && (
          <MenuButton primary autoFocus onClick={onNext} className={SMALL_BUTTON}>
            <span className="inline-flex items-center gap-2">
              {t.next} <ArrowRight className="size-4" aria-hidden="true" />
            </span>
          </MenuButton>
        )}
        {onRetry && (
          <MenuButton
            primary={retryPrimary}
            autoFocus={retryPrimary}
            onClick={onRetry}
            className={SMALL_BUTTON}
          >
            <span className="inline-flex items-center gap-2">
              <RotateCcw className="size-4" aria-hidden="true" /> {endless ? t.playAgain : t.retry}
            </span>
          </MenuButton>
        )}
        {onSquad && (
          <MenuButton onClick={onSquad} className={SMALL_BUTTON}>
            {t.changeSquad}
          </MenuButton>
        )}
        <MenuButton primary={mapPrimary} autoFocus={mapPrimary} back onClick={onMap} className={SMALL_BUTTON}>
          {endless ? t.menu : inCup ? t.quitCup : t.map}
        </MenuButton>
      </div>
    </Overlay>
  );
}

/** "NEW JOSISTA RECRUITED!" with their card, perk, Captain Boost and a Make Captain shortcut. */
export function RecruitModal({
  id,
  seated,
  captain,
  onMakeCaptain,
  onClose,
}: {
  id: JosistaId;
  seated: boolean;
  captain: boolean;
  onMakeCaptain: () => void;
  onClose: () => void;
}) {
  const text = useTranslation(josistasText);
  const t = text.recruit;
  const language = useLanguage();
  const j = JOSISTAS[id];
  const c = josistaText(id, language);
  return (
    <Overlay wide>
      <p className={clsx(HEADING, 'recruit-pop text-accent-bright uppercase')}>{t.heading}</p>
      <div
        className="flex w-full max-w-md items-center gap-4 rounded-2xl border border-white/15 bg-white/5 p-3 text-left"
        style={{ boxShadow: `inset 6px 0 0 ${j.color}` }}
      >
        <Portrait id={id} pose="cheer" size={112} />
        <div className="flex flex-col gap-1">
          <p className="font-display text-2xl font-black">
            <span className="text-accent-bright">#{j.jerseyNumber}</span> {j.name}
          </p>
          <p className="text-xs tracking-wider text-white/60 uppercase">{c.role}</p>
          <p className="text-sm font-bold">{c.perkName}</p>
          <p className="text-xs text-white/80">{c.perkDescription}</p>
          <p className="text-xs text-accent-edge">
            {text.choose.captainBoost}: {c.captainBoost}
          </p>
        </div>
      </div>
      <p className="text-sm text-white/75">{seated ? t.joinsTable : t.toBench}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {captain ? (
          <span className="inline-flex items-center gap-1 font-bold text-accent-bright">
            <Crown className="size-4" aria-hidden="true" /> {t.isCaptain}
          </span>
        ) : (
          <MenuButton onClick={onMakeCaptain} className={SMALL_BUTTON}>
            <span className="inline-flex items-center gap-2">
              <Crown className="size-4" aria-hidden="true" /> {t.makeCaptain}
            </span>
          </MenuButton>
        )}
        <MenuButton primary autoFocus back onClick={onClose} className={SMALL_BUTTON}>
          {t.continue}
        </MenuButton>
      </div>
    </Overlay>
  );
}

/** The cup's trophy after its last stage: Bronze, Silver or Gold by average accuracy. */
export function CupTrophyOverlay({ cup, onClose }: { cup: CupResult; onClose: () => void }) {
  const text = useTranslation(josistasText);
  const t = text.cup;
  const language = useLanguage();
  if (!cup.trophy) return null;
  return (
    <Overlay wide>
      <Trophy className={clsx('trophy-shine size-20', TROPHY_COLOR[cup.trophy])} aria-hidden="true" />
      <p className={clsx(HEADING, 'text-accent-bright')}>{t.heading(cupName(cup.id, language))}</p>
      <p className={clsx('font-display text-3xl font-black italic', TROPHY_COLOR[cup.trophy])}>
        {t.trophy(text.trophies[cup.trophy])}
      </p>
      <p className="text-sm text-white/85">{t.average(Math.round(cup.average * 100))}</p>
      {cup.newBest && <p className="font-bold text-accent-bright">{t.newBest}</p>}
      <MenuButton primary autoFocus back onClick={onClose}>
        {t.continue}
      </MenuButton>
    </Overlay>
  );
}

export function VictoryOverlay({ onClose }: { onClose: () => void }) {
  const t = useTranslation(josistasText).victory;
  return (
    <Overlay wide>
      <Trophy className="trophy-shine size-20 text-accent-bright" aria-hidden="true" />
      <p className={clsx(HEADING, 'text-accent-bright')}>{t.heading}</p>
      <p className="max-w-md text-sm text-white/85">{t.text}</p>
      <MenuButton primary autoFocus back onClick={onClose}>
        {t.continue}
      </MenuButton>
    </Overlay>
  );
}
