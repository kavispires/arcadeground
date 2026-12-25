import { DEMO_TEXT } from '@shared/demo';
import { type Language, useLanguage, useTranslation } from '@shared/i18n';
import { type Binding, ButtonPrompt, ControlsLine, ControlsTable } from '@shared/ui/controls';
import { MenuButton, Overlay, Screen, SettingsButton, TitleBackdrop } from '@shared/ui/kit';
import clsx from 'clsx';
import {
  ArrowRight,
  Bomb,
  Coins,
  Crown,
  HelpCircle,
  Image,
  Lock,
  Map as MapIcon,
  MonitorPlay,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { ARENA_IDS } from '../engine/arenas';
import {
  BATTLE_UNLOCK_STAGE,
  COIN_RUSH_UNLOCK_STAGE,
  type NewUnlocks,
  STAGE_COUNT,
} from '../engine/campaign';
import { CHARACTERS } from '../engine/characters';
import { CURSE_TYPES, POWERUP_TYPES } from '../engine/powerups';
import type { BomberId, FriendId, GameMode, HudBomber, HudSnapshot } from '../engine/types';
import { arenaText, curseText, powerUpText } from '../i18n/content';
import { kabumText } from '../i18n/text';
import type { SaveData } from '../state/useSaveStore';
import { UnlockList } from './Campaign';
import type { MatchStats } from './matchStats';
import { Portrait, PowerUpIcon } from './SpriteFrame';

export const POSTER_URL = `${import.meta.env.BASE_URL}kabum/poster.jpg`;

function formatNumber(value: number, language: Language): string {
  return value.toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US');
}

const HEADING = 'font-display text-2xl font-black italic sm:text-3xl';
const SMALL_BUTTON = 'px-4! py-1.5! text-base!';

interface TitleProps {
  save: SaveData;
  player: FriendId;
  /** Free-play modes the Campaign has opened. */
  modes: readonly GameMode[];
  campaignComplete: boolean;
  onCampaign: () => void;
  onStart: (mode: GameMode) => void;
  /** Debug builds only: the "unlock everything" switch. */
  onUnlockAll?: (on: boolean) => void;
  onHowTo: () => void;
  onDemo: () => void;
  onSettings: () => void;
  onReset: () => void;
  /** Debug builds only: opens the sprite inspector. */
  onSprites?: () => void;
}

export function TitleScreen(props: TitleProps) {
  const { save, player, modes, campaignComplete, onStart, onHowTo, onSettings, onReset, onSprites } = props;
  const controls = useKabumControls();
  const t = useTranslation(kabumText).title;
  const demo = useTranslation(DEMO_TEXT);
  const language = useLanguage();
  const [confirmReset, setConfirmReset] = useState(false);
  const bestCoins = Math.max(0, ...Object.values(save.stats.bestCoins));
  const stats: [string, number][] = [
    [t.matches, save.stats.matchesPlayed],
    [t.battleWins, save.stats.battleWins],
    [t.coinWins, save.stats.coinRushWins],
    [t.bestCoins, bestCoins],
  ];
  return (
    <Screen className="relative isolate justify-end pb-14">
      <TitleBackdrop src={POSTER_URL} />
      <h1 className="sr-only">Kabum!</h1>
      <p className="text-center text-sm font-semibold tracking-[0.3em] text-white/85 uppercase [text-shadow:0_2px_6px_#000]">
        {t.tagline}
      </p>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <MenuButton primary autoFocus onClick={props.onCampaign}>
          <span className="inline-flex items-center gap-2">
            <MapIcon className="size-5" aria-hidden="true" /> {t.campaign}
            <span className="text-sm font-bold tracking-normal normal-case opacity-80">
              {campaignComplete ? (
                <Crown className="size-4" aria-label={t.complete} />
              ) : (
                t.campaignProgress(save.campaign.cleared, STAGE_COUNT)
              )}
            </span>
          </span>
        </MenuButton>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ['battle', t.battle, Bomb, BATTLE_UNLOCK_STAGE],
              ['coin_rush', t.coinRush, Coins, COIN_RUSH_UNLOCK_STAGE],
            ] as const
          ).map(([mode, label, Icon, stage]) => {
            const locked = !modes.includes(mode);
            return (
              <MenuButton
                key={mode}
                disabled={locked}
                onClick={() => onStart(mode)}
                className="px-2! text-base!"
                describedBy={locked ? `kabum-lock-${mode}` : undefined}
              >
                <span className="flex flex-col items-center leading-tight">
                  <span className="inline-flex items-center gap-1.5">
                    {locked ? (
                      <Lock className="size-4" aria-hidden="true" />
                    ) : (
                      <Icon className="size-4" aria-hidden="true" />
                    )}
                    {label}
                  </span>
                  {locked && (
                    <span
                      id={`kabum-lock-${mode}`}
                      className="text-[11px] font-bold tracking-normal normal-case opacity-90"
                    >
                      {t.lockedHint(stage)}
                    </span>
                  )}
                </span>
              </MenuButton>
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-3">
          <MenuButton onClick={onHowTo} className="px-2! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <HelpCircle className="size-4" aria-hidden="true" /> {t.howToPlay}
            </span>
          </MenuButton>
          <MenuButton onClick={props.onDemo} className="px-2! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <MonitorPlay className="size-4" aria-hidden="true" /> {demo.button}
            </span>
          </MenuButton>
          <SettingsButton onClick={onSettings} className="px-2! text-sm!" />
        </div>
        {onSprites && (
          <MenuButton onClick={onSprites} className="py-1.5! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <Image className="size-4" aria-hidden="true" /> {t.sprites}
            </span>
          </MenuButton>
        )}
      </div>
      <dl className="flex flex-wrap justify-center gap-x-5 gap-y-1 rounded-2xl border border-white/10 bg-ink/70 px-4 py-2 text-sm backdrop-blur-sm">
        {stats.map(([label, value]) => (
          <div key={label} className="flex items-center gap-1.5">
            <dt className="text-white/60">{label}</dt>
            <dd className="font-mono text-accent-bright">{formatNumber(value, language)}</dd>
          </div>
        ))}
      </dl>
      <ControlsLine
        move={controls.move}
        rows={controls.summary}
        className="text-white/60 [text-shadow:0_1px_4px_#000]"
      />
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/60 [text-shadow:0_1px_4px_#000]">
        <span>{t.playingAs(CHARACTERS[player].name)}</span>
        {props.onUnlockAll && (
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={save.campaign.unlockAll}
              onChange={(event) => props.onUnlockAll?.(event.target.checked)}
              className="accent-orange-500"
            />
            {t.unlockAll}
          </label>
        )}
        {confirmReset ? (
          <span className="inline-flex flex-wrap items-center justify-center gap-2">
            {t.eraseProgress}
            <button
              type="button"
              className="font-bold text-rose-300 hover:text-rose-200"
              onClick={() => {
                onReset();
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
            {t.resetProgress}
          </button>
        )}
      </div>
    </Screen>
  );
}

/** A message card over the arena that never takes input except its own buttons. */
function Banner({ children, paused }: { children: ReactNode; paused?: boolean }) {
  return (
    <div
      data-paused={paused}
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3"
    >
      <div className="boom-banner flex max-h-full max-w-sm flex-col items-center gap-1 overflow-auto rounded-2xl border border-white/10 bg-ink-soft/90 px-5 py-3 text-center shadow-2xl backdrop-blur-sm sm:gap-2 sm:px-7 sm:py-4">
        {children}
      </div>
    </div>
  );
}

function bomberName(hud: HudSnapshot, id: BomberId | null): string {
  const bomber = hud.bombers.find((b) => b.id === id);
  return bomber ? CHARACTERS[bomber.characterId].name : '';
}

/** Campaign match: the result screen offers Next / Retry / Back to map instead of Rematch / Menu. */
export interface CampaignOutcome {
  stage: number;
  won: boolean;
  news: NewUnlocks;
  onNext: (() => void) | null;
  onMap: () => void;
}

interface OverlayProps {
  hud: HudSnapshot;
  stats: MatchStats;
  newBest: boolean;
  campaign: CampaignOutcome | null;
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onMenu: () => void;
  onNextRound: () => void;
}

/** Pause menu, round-end banner and the results screen. */
export function PhaseOverlay(props: OverlayProps) {
  const { hud, stats, newBest, campaign, onResume, onRestart, onSettings, onMenu } = props;

  const text = useTranslation(kabumText);
  const t = text.phase;
  const c = text.campaign;
  const { bindings } = useKabumControls();
  const language = useLanguage();

  switch (hud.phase) {
    case 'paused':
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
            <MenuButton onClick={onMenu} className={SMALL_BUTTON}>
              {t.quit}
            </MenuButton>
          </div>
          <ControlsCard />
          <SettingsButton onClick={onSettings} className={SMALL_BUTTON} />
        </Overlay>
      );
    case 'round_end': {
      const youWon = hud.lastRoundWinnerId === 'p1';
      return (
        <Banner>
          <p className={clsx(HEADING, youWon ? 'text-accent-bright' : 'text-white')}>
            {hud.lastRoundDraw
              ? t.draw
              : youWon
                ? t.youWinRound
                : t.roundWin(bomberName(hud, hud.lastRoundWinnerId))}
          </p>
          {hud.lastRoundDraw && <p className="text-sm text-white/70">{t.drawText}</p>}
          {hud.lastRoundGuessed ? <RankingRow hud={hud} /> : <TrophyRow hud={hud} />}
          {hud.lastRoundGuessed && <p className="text-xs text-white/70">{t.guessed}</p>}
          <button
            type="button"
            onClick={props.onNextRound}
            className="pointer-events-auto mt-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs text-white/80 hover:bg-white/20"
          >
            <ButtonPrompt binding={bindings.bomb}>
              {hud.matchWinnerId !== null || hud.matchDraw ? t.results : t.nextRound}
            </ButtonPrompt>
          </button>
        </Banner>
      );
    }
    case 'match_end': {
      const youWon = hud.matchWinnerId === 'p1';
      if (campaign) {
        const complete = campaign.won && campaign.news.complete;
        return (
          <Overlay wide>
            <p className={clsx(HEADING, 'text-3xl!', campaign.won ? 'text-accent-bright' : 'text-white')}>
              {complete ? c.complete : campaign.won ? c.stageCleared : c.lost}
            </p>
            {complete && <p className="max-w-md text-center text-sm text-white/85">{c.completeText}</p>}
            {!campaign.won && <p className="text-sm text-white/70">{c.lostText}</p>}
            {campaign.won && <UnlockList news={campaign.news} />}
            <ResultsTable hud={hud} stats={stats} />
            <div className="flex flex-wrap justify-center gap-2">
              {campaign.won && campaign.onNext ? (
                <MenuButton primary autoFocus onClick={campaign.onNext}>
                  <span className="inline-flex items-center gap-2">
                    {c.nextStage} <ArrowRight className="size-4" aria-hidden="true" />
                  </span>
                </MenuButton>
              ) : (
                !campaign.won && (
                  <MenuButton primary autoFocus onClick={onRestart}>
                    <span className="inline-flex items-center gap-2">
                      <RotateCcw className="size-4" aria-hidden="true" /> {c.retry}
                    </span>
                  </MenuButton>
                )
              )}
              <MenuButton back primary={campaign.won && !campaign.onNext} onClick={campaign.onMap}>
                <span className="inline-flex items-center gap-2">
                  <MapIcon className="size-4" aria-hidden="true" /> {c.map}
                </span>
              </MenuButton>
            </div>
          </Overlay>
        );
      }
      return (
        <Overlay wide>
          <p className={clsx(HEADING, 'text-3xl!', youWon ? 'text-accent-bright' : 'text-white')}>
            {hud.matchDraw ? t.matchDraw : youWon ? t.youWin : t.matchWin(bomberName(hud, hud.matchWinnerId))}
          </p>
          {newBest && (
            <p className="rounded-full bg-accent px-3 py-1 text-xs font-black tracking-widest text-ink uppercase">
              {t.newBest(arenaText(hud.arena, language).name)}
            </p>
          )}
          <ResultsTable hud={hud} stats={stats} />
          <div className="flex flex-wrap justify-center gap-2">
            <MenuButton primary autoFocus onClick={onRestart}>
              <span className="inline-flex items-center gap-2">
                <RotateCcw className="size-4" aria-hidden="true" /> {t.rematch}
              </span>
            </MenuButton>
            <MenuButton back onClick={onMenu}>
              {t.menu}
            </MenuButton>
          </div>
        </Overlay>
      );
    }
    default:
      return null;
  }
}

function TrophyRow({ hud }: { hud: HudSnapshot }) {
  const t = useTranslation(kabumText).hud;
  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {hud.bombers.map((b) => (
        <li
          key={b.id}
          className="flex items-center gap-1 rounded-lg bg-black/40 py-0.5 pr-2 pl-0.5"
          aria-label={`${CHARACTERS[b.characterId].name}: ${t.trophies(b.trophies, hud.trophiesToWin)}`}
        >
          <Portrait id={b.characterId} size={24} className="rounded-md" />
          <Trophy className="size-3.5 text-amber-300" aria-hidden="true" />
          <span className="font-display font-black tabular-nums">{b.trophies}</span>
        </li>
      ))}
    </ul>
  );
}

/** The round's finishing order when the player went out early and the rest was guessed. */
function RankingRow({ hud }: { hud: HudSnapshot }) {
  const t = useTranslation(kabumText).phase;
  const order = hud.lastRoundRanking.split(',');
  const bombers = order.flatMap((id) => hud.bombers.filter((b) => b.id === id));
  return (
    <ol className="flex flex-wrap justify-center gap-2">
      {bombers.map((b, index) => (
        <li
          key={b.id}
          className={clsx(
            'flex items-center gap-1 rounded-lg py-0.5 pr-2 pl-0.5',
            b.isHuman ? 'bg-accent/25' : 'bg-black/40',
          )}
          aria-label={`${t.place(index + 1)}: ${CHARACTERS[b.characterId].name}`}
        >
          <Portrait id={b.characterId} size={24} className="rounded-md" />
          <span className="font-display text-sm font-black">{t.place(index + 1)}</span>
        </li>
      ))}
    </ol>
  );
}

function ranked(hud: HudSnapshot): HudBomber[] {
  const key = (b: HudBomber) => (hud.mode === 'battle' ? b.trophies : b.coins);
  const lastRound = hud.lastRoundRanking.split(',');
  const place = (b: HudBomber) => {
    const index = lastRound.indexOf(b.id);
    return index < 0 ? lastRound.length : index;
  };
  return [...hud.bombers].sort((a, b) => {
    if (a.id === hud.matchWinnerId) return -1;
    if (b.id === hud.matchWinnerId) return 1;
    return key(b) - key(a) || (hud.mode === 'battle' ? place(a) - place(b) : 0);
  });
}

/** Final standings with each bomber's match stats. */
function ResultsTable({ hud, stats }: { hud: HudSnapshot; stats: MatchStats }) {
  const t = useTranslation(kabumText).phase;
  const language = useLanguage();
  const cell = 'px-1.5 py-1 text-right tabular-nums';
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{t.results}</caption>
        <thead>
          <tr className="text-xs text-white/50">
            <th className="px-1.5 pb-1 text-left font-normal">{t.bomber}</th>
            <th className="px-1.5 pb-1 text-right font-normal">
              {hud.mode === 'battle' ? t.trophies : t.coins}
            </th>
            <th className="px-1.5 pb-1 text-right font-normal">{t.kos}</th>
            <th className="px-1.5 pb-1 text-right font-normal">{t.falls}</th>
            <th className="hidden px-1.5 pb-1 text-right font-normal sm:table-cell">{t.bombs}</th>
            <th className="hidden px-1.5 pb-1 text-right font-normal sm:table-cell">{t.powerUps}</th>
          </tr>
        </thead>
        <tbody>
          {ranked(hud).map((b) => {
            const s = stats[b.id];
            return (
              <tr
                key={b.id}
                className={clsx('border-t border-white/10', b.isHuman && 'bg-accent/15 font-bold')}
              >
                <td className="px-1.5 py-1 text-left">
                  <span className="inline-flex items-center gap-1.5">
                    <Portrait id={b.characterId} size={26} className="rounded-md bg-black/30" />
                    {CHARACTERS[b.characterId].name}
                  </span>
                </td>
                <td className={clsx(cell, 'font-display font-black text-accent-bright')}>
                  {formatNumber(hud.mode === 'battle' ? b.trophies : b.coins, language)}
                </td>
                <td className={cell}>{s.kos}</td>
                <td className={cell}>{s.falls}</td>
                <td className={clsx(cell, 'hidden sm:table-cell')}>{s.bombs}</td>
                <td className={clsx(cell, 'hidden sm:table-cell')}>{s.powerUps}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const t = useTranslation(kabumText).howTo;
  const language = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    // Done is autofocused at the bottom; start reading from the top.
    dialog.scrollTop = 0;
    return () => dialog.close();
  }, []);
  const h3 = 'font-display text-lg font-bold text-white';
  return (
    <dialog
      data-pad-modal
      ref={dialogRef}
      aria-labelledby="howto-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-auto rounded-2xl border border-white/10 bg-ink-soft p-5 text-white shadow-2xl backdrop:bg-black/70 sm:p-6"
    >
      <h2 id="howto-title" className="font-display text-3xl font-black text-accent-bright">
        {t.title}
      </h2>
      <div className="mt-4 grid gap-4 text-sm text-white/80 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className={h3}>{t.controls}</h3>
          <ControlsCard />
          <h3 className={h3}>{t.campaign}</h3>
          <p>{t.campaignText}</p>
          <h3 className={h3}>{t.battle}</h3>
          <p>{t.battleText}</p>
          <h3 className={h3}>{t.coinRush}</h3>
          <p>{t.coinRushText}</p>
          <h3 className={h3}>{t.arenas}</h3>
          <ul className="flex flex-col gap-1">
            {ARENA_IDS.map((id) => {
              const arena = arenaText(id, language);
              return (
                <li key={id}>
                  <b className="text-white">{arena.name}.</b> {arena.summary}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className={h3}>{t.powerUps}</h3>
          <ul className="flex flex-col gap-1.5">
            {POWERUP_TYPES.filter((type) => type !== 'skull_curse').map((type) => {
              const info = powerUpText(type, language);
              return (
                <li key={type} className="flex items-start gap-2">
                  <span className="shrink-0 rounded-md bg-black/40">
                    <PowerUpIcon type={type} size={24} />
                  </span>
                  <span>
                    <b className="text-white">{info.name}.</b> {info.summary}
                  </span>
                </li>
              );
            })}
          </ul>
          <h3 className={clsx(h3, 'flex items-center gap-2')}>
            <span className="rounded-md bg-black/40">
              <PowerUpIcon type="skull_curse" size={24} />
            </span>
            {t.curses}
          </h3>
          <p>{t.cursesText}</p>
          <ul className="flex flex-col gap-1">
            {CURSE_TYPES.map((type) => {
              const info = curseText(type, language);
              return (
                <li key={type}>
                  <b className="text-white">{info.name}.</b> {info.summary}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="mt-5 text-right">
        <MenuButton primary autoFocus back onClick={onClose}>
          {t.done}
        </MenuButton>
      </div>
    </dialog>
  );
}

type ControlAction = 'bomb' | 'act' | 'special' | 'detonate' | 'pause' | 'back' | 'mute';

function controlBindings(touch: (typeof kabumText)['en']['touch']): Record<ControlAction, Binding> {
  return {
    bomb: { keyboard: ['Space', 'Z'], xbox: ['A'], touch: [touch.bombLabel] },
    act: { keyboard: ['X', 'J'], xbox: ['X'], touch: [touch.actionLabel] },
    special: { keyboard: ['C', 'K'], xbox: ['Y'], touch: [touch.specialLabel] },
    detonate: { keyboard: ['R', 'Shift'], xbox: ['RB', 'RT'], touch: [touch.detonateLabel] },
    pause: { keyboard: ['P', 'Esc'], xbox: ['Menu'], touch: ['❚❚'] },
    back: { keyboard: [], xbox: ['B'], touch: [] },
    mute: { keyboard: ['M'], xbox: [], touch: ['🔊'] },
  };
}

const SUMMARY_ACTIONS: readonly ControlAction[] = ['bomb', 'act', 'special', 'detonate', 'pause'];

/** Kabum!'s bindings with the active language's labels, for the shared controls components. */
function useKabumControls() {
  const text = useTranslation(kabumText);
  const t = text.controls;
  const bindings = controlBindings(text.touch);
  const actions = Object.keys(bindings) as ControlAction[];
  return {
    bindings,
    headings: { action: t.action, scheme: { keyboard: t.keyboard, xbox: t.xbox, touch: t.touch } },
    move: { label: t.move, touch: t.touchDpad },
    rows: actions.map((action) => ({ label: t[action], binding: bindings[action] })),
    /** The title screen's one-line summary skips menu-only and mute. */
    summary: SUMMARY_ACTIONS.map((action) => ({ label: t[action], binding: bindings[action] })),
  };
}

/** The selected controller's bindings, shown on the pause screen and in How to play. */
export function ControlsCard() {
  const { headings, move, rows } = useKabumControls();
  return <ControlsTable headings={headings} move={move} rows={rows} />;
}
