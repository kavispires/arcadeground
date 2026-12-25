import { DEMO_TEXT } from '@shared/demo';
import { useLanguage, useTranslation } from '@shared/i18n';
import { type Binding, ControlsLine, ControlsTable } from '@shared/ui/controls';
import { MenuButton, Overlay, Screen, SettingsButton, TitleBackdrop } from '@shared/ui/kit';
import clsx from 'clsx';
import { HelpCircle, Infinity as InfinityIcon, MonitorPlay, Play, RotateCcw, Trophy } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { STAGES } from '../engine/stages';
import type { GameMode, GameSpeed, HudSnapshot } from '../engine/types';
import { PRIZE_HELP, PRIZE_ORDER, stageText } from '../i18n/content';
import { biaPopText } from '../i18n/text';
import { BIA_SKINS, type BiaSkin, biaSheetUrl } from '../renderer/biaSprite';
import type { SaveData } from '../state/useSaveStore';
import { PickupIcon } from './GameHud';

export const POSTER_URL = `${import.meta.env.BASE_URL}bia-pop/poster.jpg`;

function useNumber(): (value: number) => string {
  const language = useLanguage();
  return (value) => value.toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US');
}

interface TitleProps {
  save: SaveData;
  onStart: (mode: GameMode, stageIndex: number) => void;
  onHowTo: () => void;
  onDemo: () => void;
  onSettings: () => void;
  onReset: () => void;
  onSkin: (skin: BiaSkin) => void;
}

/** Bia's first idle frame cropped from an outfit's 4×3 sheet. */
function SkinPortrait({ skin }: { skin: BiaSkin }) {
  const url = biaSheetUrl(skin);
  return (
    <span
      aria-hidden="true"
      className="block size-11 bg-no-repeat"
      style={
        url
          ? { backgroundImage: `url(${url})`, backgroundSize: '400% 300%', backgroundPosition: '0 0' }
          : undefined
      }
    />
  );
}

function SkinPicker({ skin, onSkin }: { skin: BiaSkin; onSkin: (skin: BiaSkin) => void }) {
  const t = useTranslation(biaPopText).title;
  return (
    <fieldset className="rounded-2xl border border-white/10 bg-ink/70 px-2 pt-0.5 pb-2 backdrop-blur-sm">
      <legend className="px-1 text-xs tracking-widest text-white/60 uppercase">{t.outfit}</legend>
      <div className="grid grid-cols-2 gap-2">
        {BIA_SKINS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={skin === option}
            onClick={() => onSkin(option)}
            className={clsx(
              'flex items-center justify-center gap-1.5 rounded-xl border-2 pr-3 focus-visible:outline-2 focus-visible:outline-accent-bright',
              skin === option ? 'border-accent bg-accent/20' : 'border-white/15 bg-white/5 hover:bg-white/10',
            )}
          >
            <SkinPortrait skin={option} />
            <span className="font-display text-sm font-black tracking-wide uppercase italic">
              {t.skins[option]}
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function TitleScreen({ save, onStart, onHowTo, onDemo, onSettings, onReset, onSkin }: TitleProps) {
  const controls = useBiaControls();
  const t = useTranslation(biaPopText).title;
  const demo = useTranslation(DEMO_TEXT);
  const language = useLanguage();
  const number = useNumber();
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <Screen className="relative isolate justify-end pb-14">
      <TitleBackdrop src={POSTER_URL} />
      <h1 className="sr-only">Bia Pop!</h1>
      <p className="text-sm font-semibold tracking-[0.3em] text-white/85 uppercase [text-shadow:0_2px_6px_#000]">
        {t.tagline}
      </p>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <SkinPicker skin={save.skin} onSkin={onSkin} />
        <MenuButton primary autoFocus onClick={() => onStart('tour', 0)}>
          <span className="inline-flex items-center gap-2">
            <Play className="size-5" aria-hidden="true" /> {t.tour}
          </span>
        </MenuButton>
        {save.furthestStage > 0 && (
          <fieldset className="rounded-2xl border border-white/10 bg-ink/70 px-2 pt-0.5 pb-2 backdrop-blur-sm">
            <legend className="px-1 text-xs tracking-widest text-white/60 uppercase">{t.startFrom}</legend>
            <div className="grid grid-cols-10 gap-1">
              {STAGES.map((stage, index) => {
                const locked = index > save.furthestStage;
                const name = stageText(index, language).name;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    disabled={locked}
                    onClick={() => onStart('tour', index)}
                    title={locked ? t.lockedStage : name}
                    aria-label={t.stageButton(stage.code, name)}
                    className="font-display rounded-md border border-white/15 bg-white/10 py-1 text-sm font-black hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    {stage.code}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        <MenuButton onClick={() => onStart('panic', 0)}>
          <span className="inline-flex items-center gap-2">
            <InfinityIcon className="size-5" aria-hidden="true" /> {t.panic}
          </span>
        </MenuButton>
        <div className="grid grid-cols-3 gap-3">
          <MenuButton onClick={onHowTo} className="px-2! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <HelpCircle className="size-4" aria-hidden="true" /> {t.howToPlay}
            </span>
          </MenuButton>
          <MenuButton onClick={onDemo} className="px-2! text-sm!">
            <span className="inline-flex items-center gap-1.5">
              <MonitorPlay className="size-4" aria-hidden="true" /> {demo.button}
            </span>
          </MenuButton>
          <SettingsButton onClick={onSettings} className="px-2! text-sm!" />
        </div>
      </div>
      <dl className="flex flex-wrap justify-center gap-x-5 gap-y-1 rounded-2xl border border-white/10 bg-ink/70 px-4 py-2 text-sm backdrop-blur-sm">
        <div className="flex items-center gap-1.5">
          <dt className="text-white/60">{t.tour}</dt>
          <dd className="inline-flex items-center gap-1 font-mono text-accent-bright">
            <Trophy className="size-3.5" aria-hidden="true" /> {number(save.highScores.tour)}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-white/60">{t.panic}</dt>
          <dd className="inline-flex items-center gap-1 font-mono text-accent-bright">
            <Trophy className="size-3.5" aria-hidden="true" /> {number(save.highScores.panic)}
            {save.bestPanicLevel > 0 && (
              <span className="text-white/60">· {t.bestLevel(save.bestPanicLevel)}</span>
            )}
          </dd>
        </div>
      </dl>
      <ControlsLine
        move={controls.move}
        rows={controls.summary}
        className="text-white/60 [text-shadow:0_1px_4px_#000]"
      />
      <div className="text-xs text-white/60 [text-shadow:0_1px_4px_#000]">
        {confirmReset ? (
          <span className="inline-flex items-center gap-2">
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

/** A message card over the arena that never takes input (ready, stage clear). */
function Banner({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3">
      <div className="flex max-h-full max-w-sm flex-col items-center gap-1 overflow-auto rounded-2xl border border-white/10 bg-ink-soft/90 px-5 py-3 text-center shadow-2xl backdrop-blur-sm sm:gap-2 sm:px-7 sm:py-4">
        {children}
      </div>
    </div>
  );
}

const HEADING = 'font-display text-2xl font-black italic sm:text-3xl';

interface OverlayProps {
  hud: HudSnapshot;
  stageBonus: number;
  newRecord: boolean;
  onResume: () => void;
  onRetry: () => void;
  onSettings: () => void;
  onMenu: () => void;
}

/** Message shown over the arena for every phase except normal play. */
export function PhaseOverlay({
  hud,
  stageBonus,
  newRecord,
  onResume,
  onRetry,
  onSettings,
  onMenu,
}: OverlayProps) {
  const t = useTranslation(biaPopText).phase;
  const language = useLanguage();
  const number = useNumber();
  const stage = stageText(hud.stageIndex, language);

  switch (hud.phase) {
    case 'ready':
      return (
        <Banner>
          {hud.mode === 'tour' ? (
            <>
              <p className="text-xs tracking-[0.3em] text-white/60 uppercase">{t.stage(hud.stageCode)}</p>
              <p className={HEADING}>{stage.name}</p>
              <p className="hidden text-sm text-white/70 sm:block">{stage.hint}</p>
            </>
          ) : (
            <p className={HEADING}>{t.panicMode}</p>
          )}
          <p className="font-display text-xl font-black tracking-widest text-accent-bright italic">
            {t.ready}
          </p>
        </Banner>
      );
    case 'paused':
      return (
        <Overlay wide>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <p className={clsx(HEADING, 'mr-2 text-accent-bright')}>{t.paused}</p>
            <MenuButton primary autoFocus back onClick={onResume} className="px-4! py-1.5! text-base!">
              <span className="inline-flex items-center gap-2">
                <Play className="size-4" aria-hidden="true" /> {t.resume}
              </span>
            </MenuButton>
            <MenuButton onClick={onRetry} className="px-4! py-1.5! text-base!">
              <span className="inline-flex items-center gap-2">
                <RotateCcw className="size-4" aria-hidden="true" /> {t.restart}
              </span>
            </MenuButton>
            <MenuButton onClick={onMenu} className="px-4! py-1.5! text-base!">
              {t.menu}
            </MenuButton>
          </div>
          <ControlsCard />
          <SettingsButton onClick={onSettings} className="px-4! py-1.5! text-base!" />
        </Overlay>
      );
    case 'stage_clear':
      return (
        <Banner>
          <p className={clsx(HEADING, 'text-accent-bright')}>{t.stageClear}</p>
          <p className="font-mono text-sm">{t.bonus(number(stageBonus))}</p>
          <p className="text-xs text-white/60">{t.fireToContinue}</p>
        </Banner>
      );
    case 'game_over':
    case 'victory':
      return (
        <Overlay>
          <p
            className={clsx(
              HEADING,
              'text-3xl!',
              hud.phase === 'victory' ? 'text-accent-bright' : 'text-white',
            )}
          >
            {hud.phase === 'victory' ? t.tourComplete : t.gameOver}
          </p>
          <p className="font-mono text-lg">{t.points(number(hud.score))}</p>
          {hud.mode === 'panic' && <p className="text-sm text-white/70">{t.reachedLevel(hud.panicLevel)}</p>}
          {newRecord && (
            <p className="rounded-full bg-accent px-3 py-1 text-xs font-black tracking-widest text-ink uppercase">
              {t.newHighScore}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <MenuButton primary autoFocus onClick={onRetry}>
              <span className="inline-flex items-center gap-2">
                <RotateCcw className="size-4" aria-hidden="true" />
                {hud.phase === 'game_over' && hud.mode === 'tour'
                  ? t.continueFrom(hud.stageCode)
                  : t.playAgain}
              </span>
            </MenuButton>
            <MenuButton back onClick={onMenu}>
              {t.menu}
            </MenuButton>
          </div>
        </Overlay>
      );
    default:
      return null;
  }
}

const SPEED_OPTIONS: readonly GameSpeed[] = ['slow', 'normal', 'fast'];

/** Settings section: Slow / Normal / Faster game speed. */
export function SpeedSettings({ speed, onSpeed }: { speed: GameSpeed; onSpeed: (speed: GameSpeed) => void }) {
  const t = useTranslation(biaPopText).speed;
  return (
    <section className="mt-4 grid gap-2" aria-labelledby="settings-speed">
      <h3 id="settings-speed" className="font-display text-lg font-bold">
        {t.heading}
      </h3>
      <div className="grid grid-cols-3 gap-2">
        {SPEED_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={speed === option}
            onClick={() => onSpeed(option)}
            className={clsx(
              'rounded-lg border px-3 py-1.5 text-sm font-bold focus-visible:outline-accent-bright',
              speed === option ? 'border-accent bg-accent text-ink' : 'border-white/20 hover:bg-white/10',
            )}
          >
            {t.options[option]}
          </button>
        ))}
      </div>
    </section>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const t = useTranslation(biaPopText).howTo;
  const prizes = PRIZE_HELP[useLanguage()];
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      data-pad-modal
      ref={dialogRef}
      aria-labelledby="howto-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-auto rounded-2xl border border-white/10 bg-ink-soft p-5 text-white shadow-2xl backdrop:bg-black/70 sm:p-6"
    >
      <h2 id="howto-title" className="font-display text-3xl font-black text-accent-bright">
        {t.title}
      </h2>
      <div className="mt-4 grid gap-4 text-sm text-white/80 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-lg font-bold text-white">{t.controls}</h3>
          <ControlsCard />
          <h3 className="font-display text-lg font-bold text-white">{t.balloons}</h3>
          <p>{t.balloonsText}</p>
          <h3 className="font-display text-lg font-bold text-white">{t.scoring}</h3>
          <p>{t.scoringText}</p>
          <h3 className="font-display text-lg font-bold text-white">{t.panic}</h3>
          <p>{t.panicText}</p>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-lg font-bold text-white">{t.prizes}</h3>
          <ul className="flex flex-col gap-1.5">
            {PRIZE_ORDER.map((type) => (
              <li key={type} className="flex items-start gap-2">
                <span className="mt-0.5 rounded-md bg-black/40 p-0.5">
                  <PickupIcon type={type} size={18} />
                </span>
                <span>
                  <b className="text-white">{prizes[type][0]}.</b> {prizes[type][1]}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-white/60">{t.glass}</p>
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

type ControlAction = 'fire' | 'pause' | 'back' | 'mute';

/** Touch bindings name the on-screen Fire button and the status bar's pause and speaker buttons. */
function controlBindings(fireLabel: string): Record<ControlAction, Binding> {
  return {
    fire: { keyboard: ['Space', 'Z', 'J'], xbox: ['A', 'X'], touch: [fireLabel] },
    pause: { keyboard: ['P', 'Esc'], xbox: ['Menu'], touch: ['❚❚'] },
    back: { keyboard: [], xbox: ['B'], touch: [] },
    mute: { keyboard: ['M'], xbox: [], touch: ['🔊'] },
  };
}

/** Bia Pop!'s bindings with the active language's labels, for the shared controls components. */
function useBiaControls() {
  const text = useTranslation(biaPopText);
  const t = text.controls;
  const bindings = controlBindings(text.touch.fireLabel);
  const row = (action: ControlAction) => ({ label: t[action], binding: bindings[action] });
  return {
    headings: { action: t.action, scheme: { keyboard: t.keyboard, xbox: t.xbox, touch: t.touch } },
    move: { label: t.move, touch: t.touchDpad },
    rows: (Object.keys(bindings) as ControlAction[]).map(row),
    /** The title screen's one-line summary skips menu-only and mute. */
    summary: [row('fire'), row('pause')],
  };
}

/** The selected controller's bindings, shown on the pause screen and in How to play. */
export function ControlsCard() {
  const { headings, move, rows } = useBiaControls();
  return <ControlsTable headings={headings} move={move} rows={rows} />;
}
