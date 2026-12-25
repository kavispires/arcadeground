import { useControls } from '@shared/controls';
import { DEMO_TEXT } from '@shared/demo';
import { useLanguage, useTranslation } from '@shared/i18n';
import { type Binding, ControlBadge, ControlsTable, Keycap, XboxButton } from '@shared/ui/controls';
import {
  type AudioPreferences,
  Logo as KitLogo,
  SettingsModal as KitSettingsModal,
  MenuButton,
  Overlay,
  Screen,
  SettingsButton,
  TitleBackdrop,
  type VolumeChannel,
} from '@shared/ui/kit';
import clsx from 'clsx';
import { Gamepad2, HelpCircle, MonitorPlay, ScanEye, Swords, Trophy } from 'lucide-react';
import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useRef, useState } from 'react';
import { BOSS_NAME } from '../engine/boss';
import { EASY_TAPS } from '../engine/constants';
import { FIGHTER_IDS, FIGHTERS } from '../engine/fighters';
import type { LadderMatch } from '../engine/progression';
import type { Button, FighterId, Motion, MotionDir } from '../engine/types';
import { fighterText, moveName, stageLabel } from '../i18n/content';
import { type TdFightText, tdFightText } from '../i18n/text';
import { type SaveData, useSaveStore } from '../state/useSaveStore';
import { Portrait } from './Portrait';

/** First launch: "Who are you?" picks the player and their only starting fighter. */
export function NameSelect({ onPick }: { onPick: (id: FighterId) => void }) {
  const t = useTranslation(tdFightText).nameSelect;
  return (
    <Screen>
      <Logo />
      <div className="text-center">
        <h2 className="font-display text-3xl font-black text-white">{t.heading}</h2>
        <p className="mt-1 text-white/70">{t.intro}</p>
      </div>
      <div className="grid w-full max-w-2xl grid-cols-3 gap-3">
        {[...FIGHTER_IDS]
          .sort((a, b) =>
            FIGHTERS[a].name.localeCompare(FIGHTERS[b].name, undefined, { sensitivity: 'base' }),
          )
          .map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onPick(id)}
              className="rounded-2xl border border-white/10 bg-white/5 px-3 py-5 font-display text-xl font-black text-white transition hover:-translate-y-1 hover:border-yellow-300/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-yellow-300"
            >
              {FIGHTERS[id].name}
            </button>
          ))}
      </div>
    </Screen>
  );
}

/** The shared audio settings plus TD Fight's blood and easy-specials options. */
export function SettingsModal({
  preferences,
  onToggleMute,
  onVolume,
  onExaggeratedBlood,
  onEasySpecials,
  onClose,
}: {
  preferences: AudioPreferences & Pick<SaveData, 'exaggeratedBlood' | 'easySpecials' | 'playerId'>;
  onToggleMute: () => void;
  onVolume: (channel: VolumeChannel, value: number) => void;
  onExaggeratedBlood: (on: boolean) => void;
  onEasySpecials: (on: boolean) => void;
  onClose: () => void;
}) {
  const t = useTranslation(tdFightText).settings;
  const language = useLanguage();
  const scheme = useControls();
  // The example uses the player's own fighter and their LP special, in the picked controller's glyphs.
  const example = FIGHTERS[preferences.playerId ?? 'kavis'].specials.find(({ button }) => button === 'lp');
  return (
    <KitSettingsModal
      preferences={preferences}
      onToggleMute={onToggleMute}
      onVolume={onVolume}
      onClose={onClose}
    >
      <section className="mt-4 grid gap-2 border-t border-white/15 pt-4" aria-labelledby="settings-visuals">
        <h3 id="settings-visuals" className="font-display text-lg font-bold">
          {t.visuals}
        </h3>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={preferences.exaggeratedBlood}
            onChange={(event) => onExaggeratedBlood(event.currentTarget.checked)}
            aria-describedby="settings-blood-description"
            className="accent-accent"
          />
          {t.blood}
        </label>
        <p id="settings-blood-description" className="text-sm text-white/70">
          {t.bloodDescription}
        </p>
      </section>
      <section className="mt-4 grid gap-2 border-t border-white/15 pt-4" aria-labelledby="settings-gameplay">
        <h3 id="settings-gameplay" className="font-display text-lg font-bold">
          {t.gameplay}
        </h3>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={preferences.easySpecials}
            onChange={(event) => onEasySpecials(event.currentTarget.checked)}
            aria-describedby="settings-easy-description"
            className="accent-accent"
          />
          {t.easySpecials}
        </label>
        <p id="settings-easy-description" className="text-sm text-white/70">
          {t.easySpecialsDescription}
        </p>
        {example && (
          <p className="flex flex-wrap items-center gap-1.5 text-sm text-white/85">
            <span className="text-white/60">{t.easySpecialsExample}</span>
            {Array.from({ length: EASY_TAPS }, (_, i) => (
              <ControlBadge key={i} scheme={scheme}>
                {ATTACK_LABELS.lp[scheme][0]}
              </ControlBadge>
            ))}
            <span aria-hidden="true">→</span>
            <b>{moveName(example.moveId, language)}</b>
            <span className="text-white/60">
              ({t.easySpecialsInsteadOf(specialCommand(example.motion, 'lp', false))})
            </span>
          </p>
        )}
      </section>
    </KitSettingsModal>
  );
}

export function Logo({ small }: { small?: boolean }) {
  return <KitLogo small={small}>TD FIGHT</KitLogo>;
}

interface TitleProps {
  save: SaveData;
  onArcade: () => void;
  onQuickMatch?: () => void;
  onPractice?: () => void;
  onInspector?: () => void;
  onHowTo: () => void;
  onDemo: () => void;
  onSettings: () => void;
  onPartyMode?: (on: boolean) => void;
  onReset: () => void;
}

export function TitleScreen(props: TitleProps) {
  const { save } = props;
  const t = useTranslation(tdFightText).title;
  const demo = useTranslation(DEMO_TEXT);
  const [confirmReset, setConfirmReset] = useState(false);
  const player = save.playerId ? FIGHTERS[save.playerId] : null;
  const lockedModesHint = !props.onQuickMatch || !props.onPractice ? 'locked-modes-hint' : undefined;
  return (
    <Screen className="relative isolate justify-end pb-14">
      <TitleBackdrop src={`${import.meta.env.BASE_URL}td-fight/poster.jpg`} />
      <h1 className="sr-only">TD Fight</h1>
      <p className="text-sm font-semibold tracking-[0.3em] text-white/85 uppercase [text-shadow:0_2px_6px_#000]">
        {t.tagline}
      </p>
      {player && (
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-ink/70 px-4 py-2 backdrop-blur-sm">
          <Portrait id={player.id} size={56} />
          <div className="text-left">
            <div className="text-xs text-white/60 uppercase">{t.player}</div>
            <div className="font-display text-xl font-black text-white">{player.name}</div>
          </div>
          <div className="ml-4 text-left text-sm text-white/70">
            <div>{t.roster(save.unlockedIds.length, save.unlockAllPartyMode)}</div>
            <div>
              {save.bossDefeated ? t.bossBeaten(BOSS_NAME, save.arcadeClears) : t.bossUndefeated(BOSS_NAME)}
            </div>
          </div>
        </div>
      )}
      <div className="flex w-full max-w-sm flex-col gap-3">
        <MenuButton primary autoFocus onClick={props.onArcade}>
          <span className="inline-flex items-center gap-2">
            <Trophy className="size-5" aria-hidden="true" /> {t.arcade}
          </span>
        </MenuButton>
        <MenuButton
          onClick={props.onQuickMatch}
          disabled={!props.onQuickMatch}
          describedBy={!props.onQuickMatch ? lockedModesHint : undefined}
        >
          <span className="inline-flex items-center gap-2">
            <Swords className="size-5" aria-hidden="true" /> {t.quickMatch}
          </span>
        </MenuButton>
        <MenuButton
          onClick={props.onPractice}
          disabled={!props.onPractice}
          describedBy={!props.onPractice ? lockedModesHint : undefined}
        >
          <span className="inline-flex items-center gap-2">
            <Gamepad2 className="size-5" aria-hidden="true" /> {t.practice}
          </span>
        </MenuButton>
        {lockedModesHint && (
          <p id={lockedModesHint} className="text-center text-sm text-white/70">
            {t.lockedModes}
          </p>
        )}
        <div className={clsx('grid gap-3', props.onInspector ? 'grid-cols-4' : 'grid-cols-3')}>
          <MenuButton onClick={props.onHowTo} className="px-2! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <HelpCircle className="size-4" aria-hidden="true" /> {t.howToPlay}
            </span>
          </MenuButton>
          <MenuButton onClick={props.onDemo} className="px-2! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <MonitorPlay className="size-4" aria-hidden="true" /> {demo.button}
            </span>
          </MenuButton>
          <SettingsButton onClick={props.onSettings} className="px-2! text-sm!" />
          {props.onInspector && (
            <MenuButton onClick={props.onInspector} className="px-2! text-sm!">
              <span className="inline-flex items-center gap-1.5">
                <ScanEye className="size-4" aria-hidden="true" /> {t.sprites}
              </span>
            </MenuButton>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-sm text-white/70">
        {props.onPartyMode && (
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={save.unlockAllPartyMode}
              onChange={(event) => props.onPartyMode?.(event.target.checked)}
              className="accent-yellow-400"
            />
            {t.unlockAll}
          </label>
        )}
        {confirmReset ? (
          <span className="inline-flex items-center gap-2">
            {t.eraseProgress}
            <button
              type="button"
              className="font-bold text-rose-300 hover:text-rose-200"
              onClick={props.onReset}
            >
              {t.confirmReset}
            </button>
            <button type="button" className="hover:text-white" onClick={() => setConfirmReset(false)}>
              {t.cancel}
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className="hover:text-white">
            {t.changePlayer}
          </button>
        )}
      </div>
    </Screen>
  );
}

/** Arcade VS card between ladder matches. */
export function LadderIntro({
  player,
  ladder,
  index,
  available,
  onChangePlayer,
  onFight,
  onQuit,
}: {
  player: FighterId;
  ladder: LadderMatch[];
  index: number;
  /** Unlocked fighters the player may switch to between matches (after their first win). */
  available: FighterId[];
  onChangePlayer: (id: FighterId) => void;
  onFight: () => void;
  onQuit: () => void;
}) {
  const language = useLanguage();
  const t = tdFightText[language].ladder;
  const match = ladder[index];
  const boss = match.opponent === 'boss';
  const canSwitch = index > 0 && available.length > 1;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        (event.code === 'Enter' || event.code === 'Space') &&
        (event.target as HTMLElement | null)?.closest('button')
      )
        return;
      if (event.code === 'Enter' || event.code === 'Space' || event.code === 'KeyU') {
        event.preventDefault();
        onFight();
      } else if (canSwitch && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(event.code)) {
        event.preventDefault();
        const step = event.code === 'ArrowLeft' || event.code === 'KeyA' ? -1 : 1;
        const at = Math.max(0, available.indexOf(player));
        onChangePlayer(available[(at + step + available.length) % available.length]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onFight, canSwitch, available, player, onChangePlayer]);
  return (
    <Screen className="justify-center">
      <div className="text-sm tracking-[0.3em] text-white/60 uppercase">
        {boss ? t.finalMatch : t.matchOf(index + 1, ladder.length)}
      </div>
      <div className="flex w-full max-w-3xl items-center justify-between gap-4">
        <div className="flex animate-[rise_0.4s_ease-out] flex-col items-center">
          <Portrait id={player} size={160} breathe />
          <span className="font-display text-3xl font-black text-white">{FIGHTERS[player].name}</span>
        </div>
        <span className="arcade-title font-display text-6xl font-black text-yellow-300 italic">VS</span>
        <div className="flex animate-[rise_0.4s_ease-out] flex-col items-center">
          {match.opponent === 'boss' ? (
            <div className="flex size-40 items-center justify-center text-8xl" aria-hidden="true">
              🗿
            </div>
          ) : match.opponent === 'fusion' ? (
            <div
              className="flex size-40 items-center justify-center text-8xl text-fuchsia-300"
              aria-hidden="true"
            >
              ?
            </div>
          ) : (
            <Portrait id={match.opponent} size={160} flip breathe />
          )}
          <span className="font-display text-3xl font-black text-white">
            {match.opponent === 'boss'
              ? BOSS_NAME
              : match.opponent === 'fusion'
                ? t.unknownRival
                : FIGHTERS[match.opponent].name}
          </span>
        </div>
      </div>
      {canSwitch && (
        <div className="flex flex-col items-center gap-2">
          <div className="text-xs tracking-[0.25em] text-white/60 uppercase">{t.switchFighter}</div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {available.map((id) => (
              <button
                key={id}
                type="button"
                aria-label={t.playAs(FIGHTERS[id].name)}
                aria-pressed={id === player}
                onClick={() => onChangePlayer(id)}
                className={clsx(
                  'flex flex-col items-center rounded-xl border px-1 pt-1 transition',
                  id === player
                    ? 'border-yellow-300 bg-yellow-300/15'
                    : 'border-white/10 bg-white/5 hover:border-yellow-200/70',
                )}
              >
                <Portrait id={id} size={52} />
                <span className="text-[10px] font-bold text-white">{FIGHTERS[id].name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="text-white/70">
        {stageLabel(match.stageId, language)}
        {boss && ` · ${t.bossHint}`}
      </div>
      <div className="flex gap-2">
        {ladder.map((m, i) => (
          <span
            key={`${m.opponent}-${m.stageId}`}
            className={clsx(
              'size-3 rounded-full border border-white/30',
              i < index ? 'bg-yellow-400' : i === index ? 'animate-pulse bg-white' : 'bg-white/10',
            )}
          />
        ))}
      </div>
      <div className="flex gap-3">
        <MenuButton primary autoFocus onClick={onFight}>
          {t.fight}
        </MenuButton>
        <MenuButton back onClick={onQuit}>
          {t.quitRun}
        </MenuButton>
      </div>
    </Screen>
  );
}

/** Attack buttons per scheme; touch letters match the on-screen diamond in TouchControls. */
const ATTACK_LABELS: Record<Button, Binding> = {
  lp: { keyboard: ['U'], xbox: ['X'], touch: ['Y'] },
  hp: { keyboard: ['I'], xbox: ['Y'], touch: ['X'] },
  lk: { keyboard: ['J'], xbox: ['A'], touch: ['B'] },
  hk: { keyboard: ['K'], xbox: ['B'], touch: ['A'] },
};

type ControlLabel = keyof TdFightText['controls'];

const CONTROL_ROWS: [ControlLabel, Binding][] = [
  ['lowPunch', ATTACK_LABELS.lp],
  ['highPunch', ATTACK_LABELS.hp],
  ['lowKick', ATTACK_LABELS.lk],
  ['highKick', ATTACK_LABELS.hk],
  ['block', { keyboard: ['O', 'Space'], xbox: ['RB'], touch: ['R'] }],
  ['run', { keyboard: ['L', 'Shift'], xbox: ['LB'], touch: ['L'] }],
  ['pause', { keyboard: ['Enter', 'Esc'], xbox: ['Menu'], touch: ['❚❚'] }],
  ['mute', { keyboard: ['M'], xbox: [], touch: [] }],
];

const DIRECTION_ARROWS: Record<MotionDir, string> = { B: '←', F: '→', D: '↓' };

/** A special's input: its motion and button, or the button three times with easy specials on. */
function specialCommand(motion: Motion, button: Button, easy: boolean): string {
  const name = button.toUpperCase();
  if (easy) return Array(EASY_TAPS).fill(name).join(' ');
  return `${motion.map((dir) => DIRECTION_ARROWS[dir]).join(' ')} + ${name}`;
}

/** The pause key per scheme, for the in-fight pause button. */
export const PAUSE_BINDING: Binding = { keyboard: ['Esc'], xbox: ['Menu'], touch: [] };

/** The selected controller's bindings, for Help and Pause. */
export function ControlsCard() {
  const t = useTranslation(tdFightText).controls;
  return (
    <ControlsTable
      headings={{ action: t.action, scheme: { keyboard: t.keyboard, xbox: t.xbox, touch: t.touch } }}
      move={{ label: t.moveJumpCrouch, touch: t.touchDpad }}
      rows={CONTROL_ROWS.map(([action, binding]) => ({ label: t[action], binding }))}
    />
  );
}

/** Fighter-specific specials and combos, for the pause menu. */
export function MovesCard({ fighterId }: { fighterId: FighterId }) {
  const language = useLanguage();
  const scheme = useControls();
  const t = tdFightText[language].moves;
  const easy = useSaveStore((state) => state.easySpecials);
  const def = FIGHTERS[fighterId];
  return (
    <div className="w-full text-left text-xs">
      <div className="flex flex-col gap-1.5">
        <div className="font-display text-sm font-black text-yellow-300">{t.heading(def.name)}</div>
        {def.specials.map((special) => (
          <div key={special.moveId} className="flex justify-between gap-2 border-t border-white/10 pt-1">
            <span className="text-white/80">{moveName(special.moveId, language)}</span>
            <span className="font-mono whitespace-nowrap">
              {specialCommand(special.motion, special.button, easy)}
            </span>
          </div>
        ))}
        <div className="flex justify-between gap-2 border-t border-white/10 pt-1">
          <span className="text-white/80">{t.signatureCombo}</span>
          <span className="font-mono">
            {def.signatureCombo.inputs.map((b) => b.toUpperCase()).join(', ')}
          </span>
        </div>
        <div className="flex justify-between gap-2 border-t border-white/10 pt-1">
          <span className="text-white/80">{t.tripleStrike}</span>
          <span className="font-mono">HP, HP, HK</span>
        </div>
        <div className="flex justify-between gap-2 border-t border-white/10 pt-1">
          <span className="text-white/80">{t.uppercutSweep}</span>
          <span className="font-mono">↓+HP · ↓+HK</span>
        </div>
        <div className="flex justify-between gap-2 border-t border-white/10 pt-1">
          <span className="text-white/80">{t.throw}</span>
          <span className="font-mono">→ + LP</span>
        </div>
        <p className="text-white/50">{easy ? t.easyHint : t.hint}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-white/70">
          <span>{tdFightText[language].controls[scheme]}:</span>
          {(Object.keys(ATTACK_LABELS) as Button[]).map((button) => (
            <span key={button} className="inline-flex items-center gap-1">
              {button.toUpperCase()}{' '}
              <ControlBadge scheme={scheme}>{ATTACK_LABELS[button][scheme][0]}</ControlBadge>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PauseMenu({
  fighterId,
  onResume,
  onRetry,
  onQuit,
  onSettings,
}: {
  fighterId: FighterId;
  onResume: () => void;
  onRetry: () => void;
  onQuit: () => void;
  onSettings: () => void;
}) {
  const t = useTranslation(tdFightText).pause;
  const [activeTab, setActiveTab] = useState<'controls' | 'moves'>('controls');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const current = event.target as HTMLButtonElement;
    const currentIndex = current.dataset.pauseTab === 'moves' ? 1 : 0;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % 2;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex + 1) % 2;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(nextIndex === 0 ? 'controls' : 'moves');
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <Overlay wide>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <h2 className="font-display mr-2 text-3xl font-black text-yellow-300">{t.title}</h2>
        <MenuButton primary autoFocus back onClick={onResume} className="px-4! py-1.5! text-base!">
          {t.resume}
        </MenuButton>
        <MenuButton onClick={onRetry} className="px-4! py-1.5! text-base!">
          {t.restart}
        </MenuButton>
        <MenuButton onClick={onQuit} className="px-4! py-1.5! text-base!">
          {t.quit}
        </MenuButton>
      </div>
      <div
        role="tablist"
        aria-label={t.menu}
        className="flex w-full gap-2 border-b border-white/15"
        onKeyDown={onTabKeyDown}
      >
        {(['controls', 'moves'] as const).map((tab, index) => (
          <button
            key={tab}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            id={`pause-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`pause-panel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            data-pause-tab={tab}
            onClick={() => setActiveTab(tab)}
            className={clsx(
              'rounded-t-lg px-4 py-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-yellow-300',
              activeTab === tab
                ? 'border-b-2 border-yellow-300 text-yellow-300'
                : 'text-white/60 hover:text-white',
            )}
          >
            {tab === 'controls' ? t.controlsTab : t.movesTab}
          </button>
        ))}
      </div>
      <section
        id={`pause-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`pause-tab-${activeTab}`}
        className="w-full"
      >
        {activeTab === 'controls' ? <ControlsCard /> : <MovesCard fighterId={fighterId} />}
      </section>
      <SettingsButton onClick={onSettings} className="px-4! py-1.5! text-base!" />
    </Overlay>
  );
}

export function MatchEnd({
  won,
  title,
  quip,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: {
  won: boolean;
  title: string;
  quip?: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel: string;
  onSecondary: () => void;
}) {
  return (
    <Overlay>
      <h2 className={clsx('font-display text-3xl font-black', won ? 'text-yellow-300' : 'text-rose-300')}>
        {title}
      </h2>
      {quip && <p className="text-white/80 italic">“{quip}”</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <MenuButton primary autoFocus onClick={onPrimary}>
          {primaryLabel}
        </MenuButton>
        <MenuButton back onClick={onSecondary}>
          {secondaryLabel}
        </MenuButton>
      </div>
    </Overlay>
  );
}

export function UnlockModal({ id, onContinue }: { id: FighterId; onContinue: () => void }) {
  const language = useLanguage();
  const t = tdFightText[language].unlock;
  const def = FIGHTERS[id];
  const text = fighterText(id, language);
  return (
    <Overlay>
      <div className="text-sm font-black tracking-[0.3em] text-pink-300 uppercase">{t.joined}</div>
      <div className="animate-[pop_0.4s_ease-out]">
        <Portrait id={id} size={140} frame={13} />
      </div>
      <h2 className="font-display text-4xl font-black text-yellow-300">{def.name}</h2>
      <p className="text-white/70">
        {text.archetype} · {text.powerName}
      </p>
      <MenuButton primary autoFocus onClick={onContinue}>
        {t.continue}
      </MenuButton>
    </Overlay>
  );
}

export function ArcadeVictory({ player, onDone }: { player: FighterId; onDone: () => void }) {
  const language = useLanguage();
  const t = tdFightText[language].victory;
  const def = FIGHTERS[player];
  return (
    <Screen className="justify-center">
      <Logo small />
      <h2 className="font-display animate-[pop_0.5s_ease-out] text-center text-5xl font-black text-white">
        {t.bossDown(BOSS_NAME)}
      </h2>
      <Portrait id={player} size={180} frame={10} />
      <p className="max-w-md text-center text-lg text-white/80">
        {t.kicked(def.name, BOSS_NAME)} “{fighterText(player, language).victoryQuip}”
      </p>
      <p className="text-white/60">{t.rosterNote(BOSS_NAME)}</p>
      <MenuButton primary autoFocus back onClick={onDone}>
        {t.backToTitle}
      </MenuButton>
    </Screen>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const language = useLanguage();
  const scheme = useControls();
  const t = tdFightText[language].howTo;
  const easy = useSaveStore((state) => state.easySpecials);
  return (
    <div
      data-pad-modal
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-labelledby="how-to-play-title"
      aria-modal="true"
    >
      <div className="max-h-full w-full max-w-xl overflow-auto rounded-2xl border border-white/10 bg-ink-soft p-6 text-white">
        <h2 id="how-to-play-title" className="font-display mb-3 text-3xl font-black text-yellow-300">
          {t.title}
        </h2>
        <p className="mb-3 text-sm text-white/70">
          {scheme === 'xbox' ? (
            <>
              {t.menusMove} <XboxButton>A</XboxButton> {t.menusSelect} <XboxButton>B</XboxButton>{' '}
              {t.menusBack}
            </>
          ) : scheme === 'keyboard' ? (
            <>
              {t.menusKeysMove} <Keycap>Tab</Keycap> {t.menusKeysTo} <Keycap>Enter</Keycap>{' '}
              {t.menusKeysSelect}
            </>
          ) : (
            t.menusTouch
          )}
        </p>
        <ControlsCard />
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-white/80">
          {t.rules(BOSS_NAME).map((rule, index) => (
            <li key={index}>{rule}</li>
          ))}
        </ul>
        <h3 className="font-display mt-4 mb-2 text-xl font-black">{t.specials}</h3>
        <div className="grid gap-1 text-sm sm:grid-cols-2">
          {FIGHTER_IDS.map((id) => {
            const def = FIGHTERS[id];
            return (
              <div key={id} className="rounded-lg bg-white/5 px-2 py-1">
                <b>{def.name}</b>
                <div className="text-white/70">
                  {def.specials.map(({ moveId, motion, button }) => (
                    <div key={moveId}>
                      {moveName(moveId, language)}:{' '}
                      <span className="whitespace-nowrap">{specialCommand(motion, button, easy)}</span>
                    </div>
                  ))}
                </div>
                <div className="text-white/50">
                  {t.combo} {def.signatureCombo.inputs.map((b) => b.toUpperCase()).join(', ')}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-5 text-right">
          <MenuButton primary autoFocus back onClick={onClose}>
            {t.gotIt}
          </MenuButton>
        </div>
      </div>
    </div>
  );
}

export { MenuButton, Overlay };
