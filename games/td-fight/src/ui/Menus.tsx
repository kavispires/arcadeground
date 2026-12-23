import clsx from 'clsx';
import { Gamepad2, HelpCircle, ScanEye, Settings, Swords, Trophy, Volume2, VolumeX } from 'lucide-react';
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { BOSS_NAME } from '../engine/boss';
import { FIGHTER_IDS, FIGHTERS } from '../engine/fighters';
import { getMove } from '../engine/moves';
import type { LadderMatch } from '../engine/progression';
import { stageName } from '../engine/progression';
import type { Button, FighterId, Motion, MotionDir } from '../engine/types';
import type { SaveData, VolumeChannel } from '../state/useSaveStore';
import { Portrait } from './Portrait';

export function MenuButton({
  children,
  onClick,
  primary,
  className,
  autoFocus,
  back,
  disabled,
  describedBy,
}: {
  children: ReactNode;
  onClick?: () => void;
  primary?: boolean;
  className?: string;
  autoFocus?: boolean;
  back?: boolean;
  disabled?: boolean;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-describedby={describedBy}
      // biome-ignore lint/a11y/noAutofocus: keyboard players start on the main action
      autoFocus={autoFocus}
      data-pad-default={primary ? '' : undefined}
      data-pad-back={back ? '' : undefined}
      className={clsx(
        'font-display rounded-xl border px-5 py-2.5 text-lg font-black tracking-wide uppercase transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300 disabled:cursor-not-allowed disabled:opacity-50',
        primary
          ? 'border-yellow-200 bg-yellow-400 text-ink shadow-[0_4px_0_#a16207] hover:bg-yellow-300 active:translate-y-0.5 active:shadow-[0_2px_0_#a16207]'
          : 'border-white/20 bg-white/10 text-white enabled:hover:bg-white/20',
        className,
      )}
    >
      {children}
    </button>
  );
}

function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main
      className={clsx(
        'mx-auto flex min-h-dvh max-w-5xl flex-col items-center gap-5 px-4 py-8 pb-20',
        className,
      )}
    >
      {children}
    </main>
  );
}

export function Logo({ small }: { small?: boolean }) {
  return (
    <h1
      className={clsx(
        'arcade-title font-display text-center leading-none font-black text-yellow-300 italic',
        small ? 'text-4xl' : 'text-6xl sm:text-8xl',
      )}
    >
      TD FIGHT
    </h1>
  );
}

/** First launch: "Who are you?" picks the player and their only starting fighter. */
export function NameSelect({ onPick }: { onPick: (id: FighterId) => void }) {
  return (
    <Screen>
      <Logo />
      <div className="text-center">
        <h2 className="font-display text-3xl font-black text-white">Who are you?</h2>
        <p className="mt-1 text-white/70">You start with yourself. Beat your friends to recruit them.</p>
      </div>
      <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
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

type VolumeLevels = Pick<SaveData, VolumeChannel>;
type SetVolume = (channel: VolumeChannel, value: number) => void;

function VolumeControls({ levels, onVolume }: { levels: VolumeLevels; onVolume: SetVolume }) {
  const channels = [
    ['musicVolume', 'Music'],
    ['effectsVolume', 'Effects'],
  ] as const;
  return (
    <div className="grid w-full max-w-sm gap-2 text-sm text-white/80">
      {channels.map(([channel, label]) => (
        <label key={channel} className="flex items-center gap-2">
          <span className="w-12 text-left">{label}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={levels[channel]}
            aria-label={`${label} volume`}
            aria-valuetext={`${levels[channel]}%`}
            onChange={(event) => onVolume(channel, event.currentTarget.valueAsNumber)}
            className="min-w-0 flex-1 accent-yellow-400"
          />
          <span className="w-10 text-right tabular-nums" aria-hidden="true">
            {levels[channel]}%
          </span>
        </label>
      ))}
    </div>
  );
}

export function SettingsModal({
  preferences,
  onToggleMute,
  onVolume,
  onExaggeratedBlood,
  onClose,
}: {
  preferences: VolumeLevels & Pick<SaveData, 'muted' | 'exaggeratedBlood'>;
  onToggleMute: () => void;
  onVolume: SetVolume;
  onExaggeratedBlood: (on: boolean) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      data-pad-modal
      aria-labelledby="settings-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-auto rounded-2xl border border-white/10 bg-ink-soft p-5 text-white shadow-2xl backdrop:bg-black/70"
    >
      <h2 id="settings-title" className="font-display text-3xl font-black text-yellow-300">
        Settings
      </h2>
      <section className="mt-4 grid gap-2" aria-labelledby="settings-audio">
        <h3 id="settings-audio" className="font-display text-lg font-bold">
          Audio
        </h3>
        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={preferences.muted}
          className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-sm hover:bg-white/10 focus-visible:outline-yellow-300"
        >
          {preferences.muted ? (
            <VolumeX className="size-4" aria-hidden="true" />
          ) : (
            <Volume2 className="size-4" aria-hidden="true" />
          )}
          Mute sound (M)
        </button>
        <VolumeControls levels={preferences} onVolume={onVolume} />
      </section>
      <section className="mt-4 grid gap-2 border-t border-white/15 pt-4" aria-labelledby="settings-visuals">
        <h3 id="settings-visuals" className="font-display text-lg font-bold">
          Visuals
        </h3>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={preferences.exaggeratedBlood}
            onChange={(event) => onExaggeratedBlood(event.currentTarget.checked)}
            aria-describedby="settings-blood-description"
            className="accent-yellow-400"
          />
          Exaggerated blood
        </label>
        <p id="settings-blood-description" className="text-sm text-white/70">
          Adds graphic arcade-style sprays and floor splatters on landed hits.
        </p>
      </section>
      <div className="mt-5 text-right">
        <MenuButton primary autoFocus back onClick={onClose}>
          Done
        </MenuButton>
      </div>
    </dialog>
  );
}

function SettingsButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <MenuButton onClick={onClick} className={className}>
      <span className="inline-flex items-center gap-1.5">
        <Settings className="size-4" aria-hidden="true" /> Settings
      </span>
    </MenuButton>
  );
}

interface TitleProps {
  save: SaveData;
  onArcade: () => void;
  onQuickMatch?: () => void;
  onPractice?: () => void;
  onInspector?: () => void;
  onHowTo: () => void;
  onSettings: () => void;
  onPartyMode?: (on: boolean) => void;
  onReset: () => void;
}

/**
 * The key art fills the screen behind the title menu, cropped so its logo sits above the controls. Portrait screens show the whole poster over a blurred copy instead of cropping the logo.
 */
function TitleBackdrop() {
  const src = `${import.meta.env.BASE_URL}td-fight/poster.jpg`;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <img
        src={src}
        alt=""
        className="size-full object-cover object-[50%_45%] portrait:scale-110 portrait:blur-xl [@media(max-height:520px)]:object-[50%_30%]"
      />
      <img
        src={src}
        alt=""
        className="absolute inset-x-0 top-0 hidden w-full landscape:hidden portrait:block"
      />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(11_7_20/0)_0%,rgb(11_7_20/0.15)_34%,rgb(11_7_20/0.85)_58%,rgb(11_7_20)_100%)]" />
    </div>
  );
}

export function TitleScreen(props: TitleProps) {
  const { save } = props;
  const [confirmReset, setConfirmReset] = useState(false);
  const player = save.playerId ? FIGHTERS[save.playerId] : null;
  const lockedModesHint = !props.onQuickMatch || !props.onPractice ? 'locked-modes-hint' : undefined;
  return (
    <Screen className="relative isolate justify-end pb-14">
      <TitleBackdrop />
      <h1 className="sr-only">TD Fight</h1>
      <p className="text-sm font-semibold tracking-[0.3em] text-white/85 uppercase [text-shadow:0_2px_6px_#000]">
        Friends · Fists · A fun afternoon
      </p>
      {player && (
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-ink/70 px-4 py-2 backdrop-blur-sm">
          <Portrait id={player.id} size={56} />
          <div className="text-left">
            <div className="text-xs text-white/60 uppercase">Player</div>
            <div className="font-display text-xl font-black text-white">{player.name}</div>
          </div>
          <div className="ml-4 text-left text-sm text-white/70">
            <div>Roster {save.unlockAllPartyMode ? '8 (all unlocked)' : save.unlockedIds.length} / 8</div>
            <div>
              {save.bossDefeated ? `${BOSS_NAME} beaten ×${save.arcadeClears}` : `${BOSS_NAME} undefeated`}
            </div>
          </div>
        </div>
      )}
      <div className="flex w-full max-w-sm flex-col gap-3">
        <MenuButton primary autoFocus onClick={props.onArcade}>
          <span className="inline-flex items-center gap-2">
            <Trophy className="size-5" aria-hidden="true" /> Arcade
          </span>
        </MenuButton>
        <MenuButton
          onClick={props.onQuickMatch}
          disabled={!props.onQuickMatch}
          describedBy={!props.onQuickMatch ? lockedModesHint : undefined}
        >
          <span className="inline-flex items-center gap-2">
            <Swords className="size-5" aria-hidden="true" /> Quick Match vs CPU
          </span>
        </MenuButton>
        <MenuButton
          onClick={props.onPractice}
          disabled={!props.onPractice}
          describedBy={!props.onPractice ? lockedModesHint : undefined}
        >
          <span className="inline-flex items-center gap-2">
            <Gamepad2 className="size-5" aria-hidden="true" /> Practice
          </span>
        </MenuButton>
        {lockedModesHint && (
          <p id={lockedModesHint} className="text-center text-sm text-white/70">
            Recruit one more fighter in Arcade to unlock Quick Match and Practice.
          </p>
        )}
        <div className={clsx('grid gap-3', props.onInspector ? 'grid-cols-3' : 'grid-cols-2')}>
          <MenuButton onClick={props.onHowTo} className="px-2! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <HelpCircle className="size-4" aria-hidden="true" /> How to play
            </span>
          </MenuButton>
          <SettingsButton onClick={props.onSettings} className="px-2! text-sm!" />
          {props.onInspector && (
            <MenuButton onClick={props.onInspector} className="px-2! text-sm!">
              <span className="inline-flex items-center gap-1.5">
                <ScanEye className="size-4" aria-hidden="true" /> Sprites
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
            Unlock all fighters
          </label>
        )}
        {confirmReset ? (
          <span className="inline-flex items-center gap-2">
            Erase progress?
            <button
              type="button"
              className="font-bold text-rose-300 hover:text-rose-200"
              onClick={props.onReset}
            >
              Yes, reset
            </button>
            <button type="button" className="hover:text-white" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className="hover:text-white">
            Change player / reset save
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
        {boss ? 'Final match' : `Match ${index + 1} of ${ladder.length}`}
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
                ? 'Unknown rival'
                : FIGHTERS[match.opponent].name}
          </span>
        </div>
      </div>
      {canSwitch && (
        <div className="flex flex-col items-center gap-2">
          <div className="text-xs tracking-[0.25em] text-white/60 uppercase">Switch fighter (← →)</div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {available.map((id) => (
              <button
                key={id}
                type="button"
                aria-label={`Play as ${FIGHTERS[id].name}`}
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
        {stageName(match.stageId)}
        {boss && ' · Punches barely tickle. KICK IT!'}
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
          Fight!
        </MenuButton>
        <MenuButton back onClick={onQuit}>
          Quit run
        </MenuButton>
      </div>
    </Screen>
  );
}

const ATTACK_LABELS: Record<Button, [key: string, xbox: string]> = {
  lp: ['U', 'X'],
  hp: ['I', 'Y'],
  lk: ['J', 'A'],
  hk: ['K', 'B'],
};

const CONTROL_ROWS: [string, readonly string[], readonly string[], string?][] = [
  ['Low punch', [ATTACK_LABELS.lp[0]], [ATTACK_LABELS.lp[1]]],
  ['High punch', [ATTACK_LABELS.hp[0]], [ATTACK_LABELS.hp[1]]],
  ['Low kick', [ATTACK_LABELS.lk[0]], [ATTACK_LABELS.lk[1]]],
  ['High kick', [ATTACK_LABELS.hk[0]], [ATTACK_LABELS.hk[1]]],
  ['Block (hold)', ['O', 'Space'], ['RB'], '/'],
  ['Run (hold + forward)', ['L', 'Shift'], ['LB'], '/'],
  ['Pause', ['Enter', 'Esc'], ['Menu'], '/'],
  ['Mute', ['M'], []],
];

function Keycap({ children }: { children: string }) {
  return (
    <kbd className="inline-flex min-h-5 min-w-5 items-center justify-center rounded border border-b-2 border-white/30 bg-white/10 px-1 font-mono text-[11px] leading-none text-white">
      {children}
    </kbd>
  );
}

function XboxButton({ children }: { children: string }) {
  return (
    <span className="inline-flex size-7 items-center justify-center rounded-full border border-cyan-300/50 bg-cyan-300/10 text-[10px] leading-none font-bold text-cyan-100">
      {children}
    </span>
  );
}

function Keys({ keys, separator }: { keys: readonly string[]; separator?: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {keys.map((key, index) => (
        <span key={key} className="inline-flex items-center gap-1">
          {index > 0 && separator && <span className="text-white/50">{separator}</span>}
          <Keycap>{key}</Keycap>
        </span>
      ))}
    </span>
  );
}

const DIRECTION_ARROWS: Record<MotionDir, string> = { B: '←', F: '→', D: '↓' };

function specialCommand(motion: Motion, button: Button): string {
  return `${motion.map((dir) => DIRECTION_ARROWS[dir]).join(' ')} + ${button.toUpperCase()}`;
}

/** Shared keyboard and Xbox bindings for Help and Pause. */
export function ControlsCard() {
  return (
    <table className="w-full text-left text-xs">
      <thead>
        <tr className="text-white/50">
          <th className="pb-1 font-normal">Action</th>
          <th className="pb-1 font-normal">Keyboard</th>
          <th className="pb-1 font-normal">Xbox</th>
        </tr>
      </thead>
      <tbody>
        <tr className="border-t border-white/10">
          <td className="py-1 pr-2 text-white/70">Move · jump · crouch</td>
          <td className="py-1 pr-2">
            <div className="flex flex-wrap items-center gap-1">
              <Keys keys={['W', 'A', 'S', 'D']} />
              <span className="text-white/50">/</span>
              <Keys keys={['↑', '←', '↓', '→']} />
            </div>
          </td>
          <td className="py-1">D-pad / Left stick</td>
        </tr>
        {CONTROL_ROWS.map(([action, keys, pad, separator]) => (
          <tr key={action} className="border-t border-white/10">
            <td className="py-1 pr-2 text-white/70">{action}</td>
            <td className="py-1 pr-2">
              <Keys keys={keys} separator={separator} />
            </td>
            <td className="py-1">
              {pad.length ? pad.map((button) => <XboxButton key={button}>{button}</XboxButton>) : '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Fighter-specific specials and combos, for the pause menu. */
export function MovesCard({ fighterId }: { fighterId: FighterId }) {
  const def = FIGHTERS[fighterId];
  return (
    <div className="w-full text-left text-xs">
      <div className="flex flex-col gap-1.5">
        <div className="font-display text-sm font-black text-yellow-300">{def.name}'s moves</div>
        {def.specials.map((special) => (
          <div key={special.moveId} className="flex justify-between gap-2 border-t border-white/10 pt-1">
            <span className="text-white/80">{getMove(special.moveId).name}</span>
            <span className="font-mono whitespace-nowrap">
              {specialCommand(special.motion, special.button)}
            </span>
          </div>
        ))}
        <div className="flex justify-between gap-2 border-t border-white/10 pt-1">
          <span className="text-white/80">Signature combo</span>
          <span className="font-mono">
            {def.signatureCombo.inputs.map((b) => b.toUpperCase()).join(', ')}
          </span>
        </div>
        <div className="flex justify-between gap-2 border-t border-white/10 pt-1">
          <span className="text-white/80">Triple Strike</span>
          <span className="font-mono">HP, HP, HK</span>
        </div>
        <div className="flex justify-between gap-2 border-t border-white/10 pt-1">
          <span className="text-white/80">Uppercut · Sweep</span>
          <span className="font-mono">↓+HP · ↓+HK</span>
        </div>
        <div className="flex justify-between gap-2 border-t border-white/10 pt-1">
          <span className="text-white/80">Throw (close)</span>
          <span className="font-mono">→ + LP</span>
        </div>
        <p className="text-white/50">
          Tap the arrows in order, then press the attack button. → is toward your opponent; ← is away.
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-white/70">
          <span>Keyboard / Xbox:</span>
          {Object.entries(ATTACK_LABELS).map(([button, [key, xbox]]) => (
            <span key={button} className="inline-flex items-center gap-1">
              {button.toUpperCase()} <Keycap>{key}</Keycap> <XboxButton>{xbox}</XboxButton>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Overlay({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div
      data-pad-modal
      className={clsx(
        'z-30 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[2px]',
        // The wide (pause) card covers the whole screen so it fits on phones too.
        wide ? 'fixed inset-0' : 'absolute inset-0 rounded-lg',
      )}
    >
      <div
        className={clsx(
          'flex max-h-full flex-col items-center gap-3 overflow-auto rounded-2xl border border-white/10 bg-ink-soft/95 p-4 text-center shadow-2xl sm:p-5',
          wide ? 'w-full max-w-2xl' : 'max-w-md',
        )}
      >
        {children}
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
        <h2 className="font-display mr-2 text-3xl font-black text-yellow-300">Paused</h2>
        <MenuButton primary autoFocus back onClick={onResume} className="px-4! py-1.5! text-base!">
          Resume
        </MenuButton>
        <MenuButton onClick={onRetry} className="px-4! py-1.5! text-base!">
          Restart
        </MenuButton>
        <MenuButton onClick={onQuit} className="px-4! py-1.5! text-base!">
          Quit
        </MenuButton>
      </div>
      <div
        role="tablist"
        aria-label="Pause menu"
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
            {tab === 'controls' ? 'Controls' : 'Moves'}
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
  const def = FIGHTERS[id];
  return (
    <Overlay>
      <div className="text-sm font-black tracking-[0.3em] text-pink-300 uppercase">New fighter joined!</div>
      <div className="animate-[pop_0.4s_ease-out]">
        <Portrait id={id} size={140} frame={13} />
      </div>
      <h2 className="font-display text-4xl font-black text-yellow-300">{def.name}</h2>
      <p className="text-white/70">
        {def.archetype} · {def.powerName}
      </p>
      <MenuButton primary autoFocus onClick={onContinue}>
        Continue
      </MenuButton>
    </Overlay>
  );
}

export function ArcadeVictory({ player, onDone }: { player: FighterId; onDone: () => void }) {
  const def = FIGHTERS[player];
  return (
    <Screen className="justify-center">
      <Logo small />
      <h2 className="font-display animate-[pop_0.5s_ease-out] text-center text-5xl font-black text-white">
        {BOSS_NAME.toUpperCase()} IS DOWN!
      </h2>
      <Portrait id={player} size={180} frame={10} />
      <p className="max-w-md text-center text-lg text-white/80">
        {def.name} kicked {BOSS_NAME} into next week. “{def.victoryQuip}”
      </p>
      <p className="text-white/60">
        Every friend you beat stays on your roster. {BOSS_NAME} is now in Quick Match.
      </p>
      <MenuButton primary autoFocus back onClick={onDone}>
        Back to title
      </MenuButton>
    </Screen>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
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
          How to play
        </h2>
        <p className="mb-3 text-sm text-white/70">
          Menus: D-pad or left stick to move, <XboxButton>A</XboxButton> to select, <XboxButton>B</XboxButton>{' '}
          to go back.
        </p>
        <ControlsCard />
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-white/80">
          <li>
            Each fighter has their own specials. Tap the two or three arrows in order, then press the attack
            button. → is toward your opponent; ← is away. See the list below or the <b>Moves</b> tab when
            paused.
          </li>
          <li>
            Standing block stops highs, mids and jump attacks; crouch-block stops lows. Blocked specials chip
            15%.
          </li>
          <li>
            <b>Down + HP</b> is the uppercut, <b>Down + HK</b> or <b>Back + LK</b> sweeps, <b>Forward + LP</b>{' '}
            up close throws.
          </li>
          <li>
            Dial-a-combos: press the next button as a hit lands. Everyone has <b>HP, HP, HK</b> plus a 4-hit
            signature. Each link costs Run meter.
          </li>
          <li>
            {BOSS_NAME} only fears <b>kicks</b>. Jump kicks deal extra; punches just clink.
          </li>
        </ul>
        <h3 className="font-display mt-4 mb-2 text-xl font-black">Specials</h3>
        <div className="grid gap-1 text-sm sm:grid-cols-2">
          {FIGHTER_IDS.map((id) => {
            const def = FIGHTERS[id];
            return (
              <div key={id} className="rounded-lg bg-white/5 px-2 py-1">
                <b>{def.name}</b>
                <div className="text-white/70">
                  {def.specials.map(({ moveId, motion, button }) => (
                    <div key={moveId}>
                      {getMove(moveId).name}:{' '}
                      <span className="whitespace-nowrap">{specialCommand(motion, button)}</span>
                    </div>
                  ))}
                </div>
                <div className="text-white/50">
                  Combo: {def.signatureCombo.inputs.map((b) => b.toUpperCase()).join(', ')}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-5 text-right">
          <MenuButton primary autoFocus back onClick={onClose}>
            Got it
          </MenuButton>
        </div>
      </div>
    </div>
  );
}
