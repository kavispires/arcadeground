import { DEMO_TEXT } from '@shared/demo';
import { DOGS, DogPicture } from '@shared/dogs';
import { useTranslation } from '@shared/i18n';
import type { Binding, ControlRow } from '@shared/ui/controls';
import { ControlsLine, ControlsTable } from '@shared/ui/controls';
import { MenuButton, Overlay, Screen, SettingsButton, TitleBackdrop } from '@shared/ui/kit';
import { HelpCircle, Map as MapIcon, MonitorPlay, ScanEye, Star, Swords } from 'lucide-react';
import { useState } from 'react';
import { CHARACTERS } from '../engine/characters';
import type { ClearOutcome } from '../engine/overworld';
import type { CharacterId, SaveData } from '../engine/types';
import { type BossBattlesText, bossBattlesText } from '../i18n/text';

/** The Fire buttons (also named by the Paçoquinha power-up splash). */
export const FIRE_BINDING: Binding = { keyboard: ['C', 'L'], xbox: ['X', 'Y'], touch: ['FIRE'] };

export function controlRows(t: BossBattlesText['controls']): ControlRow[] {
  return [
    { label: t.jump, binding: { keyboard: ['Space', 'Z'], xbox: ['A'], touch: ['JUMP'] } },
    { label: t.spin, binding: { keyboard: ['X', 'K'], xbox: ['B'], touch: ['SPIN'] } },
    { label: t.run, binding: { keyboard: ['Shift', 'J'], xbox: ['X', 'Y'], touch: ['RUN'] } },
    { label: t.fire, binding: FIRE_BINDING },
    { label: t.pause, binding: { keyboard: ['Enter', 'Esc', 'P'], xbox: ['Menu'], touch: ['II'] } },
    { label: t.swap, binding: { keyboard: ['Tab'], xbox: ['View'], touch: [] } },
    { label: t.mute, binding: { keyboard: ['M'], xbox: [], touch: [] } },
  ];
}

export function ControlsHelp() {
  const t = useTranslation(bossBattlesText).controls;
  return (
    <ControlsTable
      headings={{ action: t.action, scheme: { keyboard: t.keyboard, xbox: t.xbox, touch: t.touch } }}
      move={{ label: t.move, touch: t.moveTouch }}
      rows={controlRows(t)}
    />
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const t = useTranslation(bossBattlesText).howTo;
  return (
    <Overlay wide>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.title}</h2>
      <ul className="grid list-disc gap-1 pl-5 text-left text-sm text-white/85">
        {t.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <ControlsHelp />
      <MenuButton primary autoFocus back onClick={onClose}>
        {t.gotIt}
      </MenuButton>
    </Overlay>
  );
}

export function Title({
  save,
  debugTools,
  onPlay,
  onFree,
  onDemo,
  onSettings,
  onHowTo,
  onInspector,
  onUnlockAll,
  onReset,
}: {
  save: SaveData;
  debugTools: boolean;
  onPlay: () => void;
  onFree: () => void;
  onDemo: () => void;
  onSettings: () => void;
  onHowTo: () => void;
  onInspector: () => void;
  onUnlockAll: (on: boolean) => void;
  onReset: () => void;
}) {
  const t = useTranslation(bossBattlesText).title;
  const controls = useTranslation(bossBattlesText).controls;
  const demo = useTranslation(DEMO_TEXT);
  const [confirm, setConfirm] = useState(false);
  const cleared = save.clearedBossIds.length + (save.bossDefeated ? 1 : 0);
  return (
    <Screen className="relative isolate justify-end pb-10 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:pb-4">
      {/* The square poster's logo sits mid-image: crop low so it lands above the menu. */}
      <TitleBackdrop src={`${import.meta.env.BASE_URL}boss-battles/poster.jpg`} crop="object-[50%_80%]" />
      <h1 className="sr-only">Boss Battles</h1>
      <p className="sr-only">{t.tagline}</p>
      <p className="text-sm text-white/85 [text-shadow:0_2px_6px_#000]">
        {t.progress(Math.min(9, cleared), save.noHitBossIds.length)}
      </p>
      {save.unlockAllPartyMode && <p className="text-xs text-amber-300">{t.party}</p>}
      <nav className="grid w-full max-w-sm gap-2">
        <MenuButton primary autoFocus onClick={onPlay}>
          <span className="inline-flex items-center gap-2">
            <MapIcon className="size-5" aria-hidden="true" /> {t.play}
          </span>
        </MenuButton>
        <MenuButton onClick={onFree}>
          <span className="inline-flex items-center gap-2">
            <Swords className="size-5" aria-hidden="true" /> {t.freeBattle}
          </span>
        </MenuButton>
        <div className="flex flex-wrap justify-center gap-2">
          <MenuButton onClick={onHowTo}>
            <span className="inline-flex items-center gap-1.5">
              <HelpCircle className="size-4" aria-hidden="true" /> {t.howToPlay}
            </span>
          </MenuButton>
          <MenuButton onClick={onDemo}>
            <span className="inline-flex items-center gap-1.5">
              <MonitorPlay className="size-4" aria-hidden="true" /> {demo.button}
            </span>
          </MenuButton>
          <SettingsButton onClick={onSettings} />
          {debugTools && (
            <MenuButton onClick={onInspector}>
              <span className="inline-flex items-center gap-1.5">
                <ScanEye className="size-4" aria-hidden="true" /> {t.sprites}
              </span>
            </MenuButton>
          )}
        </div>
      </nav>
      <ControlsLine
        move={{ label: controls.move, touch: controls.moveTouch }}
        rows={controlRows(controls).slice(0, 4)}
        className="max-w-xl text-white/80 [@media(max-height:520px)]:hidden"
      />
      {confirm ? (
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm" data-pad-modal>
          <span>{t.eraseProgress}</span>
          <MenuButton
            className="text-sm"
            onClick={() => {
              setConfirm(false);
              onReset();
            }}
          >
            {t.confirmReset}
          </MenuButton>
          <MenuButton className="text-sm" back autoFocus onClick={() => setConfirm(false)}>
            {t.cancel}
          </MenuButton>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/75">
          {debugTools && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 hover:text-white">
              <input
                type="checkbox"
                checked={save.unlockAllPartyMode}
                onChange={(event) => onUnlockAll(event.currentTarget.checked)}
                className="accent-accent"
              />
              {t.unlockAll}
            </label>
          )}
          <button type="button" onClick={() => setConfirm(true)} className="underline hover:text-white">
            {t.changePlayer}
          </button>
        </div>
      )}
    </Screen>
  );
}

export function PauseOverlay({
  onResume,
  onRetry,
  onSettings,
  onQuit,
  quitLabel,
}: {
  onResume: () => void;
  onRetry: () => void;
  onSettings: () => void;
  onQuit: () => void;
  quitLabel?: string;
}) {
  const t = useTranslation(bossBattlesText).pause;
  return (
    <Overlay wide>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.title}</h2>
      <div className="grid w-full gap-2">
        <MenuButton primary autoFocus back onClick={onResume}>
          {t.resume}
        </MenuButton>
        <MenuButton onClick={onRetry}>{t.retry}</MenuButton>
        <SettingsButton onClick={onSettings} />
        <MenuButton onClick={onQuit}>{quitLabel ?? t.quit}</MenuButton>
      </div>
      <ControlsHelp />
    </Overlay>
  );
}

/** After a win: who joined, the No-Hit star, time and score. */
export function RecruitOverlay({
  bossId,
  outcome,
  time,
  score,
  onContinue,
}: {
  bossId: CharacterId;
  outcome: ClearOutcome;
  time: number;
  score: number;
  onContinue: () => void;
}) {
  const t = useTranslation(bossBattlesText).recruit;
  const boss = CHARACTERS[bossId];
  return (
    <Overlay>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.cleared(boss.name)}</h2>
      <p className="bb-pop font-display text-2xl font-black" style={{ color: boss.color }}>
        {outcome.recruited ? t.joined : t.already}
      </p>
      {outcome.newStar && (
        <p className="bb-pop inline-flex items-center gap-2 font-display text-lg font-black text-amber-300">
          <Star className="size-5 fill-current" aria-hidden="true" /> {t.star}
        </p>
      )}
      <p className="font-mono text-sm text-white/80 tabular-nums">
        {t.time(Math.floor(time))} · {t.score(score)}
      </p>
      <MenuButton primary autoFocus onClick={onContinue}>
        {t.continue}
      </MenuButton>
    </Overlay>
  );
}

export function DefeatOverlay({
  bossId,
  canRetryPhase4,
  onRetry,
  onRetryPhase4,
  onQuit,
  quitLabel,
}: {
  bossId: CharacterId;
  canRetryPhase4: boolean;
  onRetry: () => void;
  onRetryPhase4: () => void;
  onQuit: () => void;
  quitLabel?: string;
}) {
  const t = useTranslation(bossBattlesText).defeat;
  return (
    <Overlay>
      <h2 className="font-display text-3xl font-black text-rose-300">{t.title}</h2>
      <p className="text-white/80">{t.body(CHARACTERS[bossId].name)}</p>
      <div className="grid w-full gap-2">
        {canRetryPhase4 && (
          <MenuButton primary autoFocus onClick={onRetryPhase4}>
            {t.retryPhase4}
          </MenuButton>
        )}
        <MenuButton primary={!canRetryPhase4} autoFocus={!canRetryPhase4} onClick={onRetry}>
          {t.retry}
        </MenuButton>
        <MenuButton back onClick={onQuit}>
          {quitLabel ?? t.overworld}
        </MenuButton>
      </div>
    </Overlay>
  );
}

/** The ending: the castle boss joins and the dogs cheer. */
export function GameComplete({ stars, onContinue }: { stars: number; onContinue: () => void }) {
  const t = useTranslation(bossBattlesText).complete;
  return (
    <Overlay wide>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.title}</h2>
      <p className="text-white/85">{t.body}</p>
      <div className="flex items-end justify-center gap-2" role="img" aria-label={t.cheer}>
        {DOGS.map((dog, i) => (
          <span
            key={dog.id}
            className="bb-bounce block size-16 sm:size-20"
            style={{ animationDelay: `${i * 0.12}s` }}
          >
            <DogPicture dog={dog} flip={i >= DOGS.length / 2} />
          </span>
        ))}
      </div>
      <p className="text-sm text-white/70">{t.cheer}</p>
      <p className="inline-flex items-center gap-2 font-display font-black text-amber-300">
        <Star className="size-5 fill-current" aria-hidden="true" /> {t.stars(stars)}
      </p>
      <MenuButton primary autoFocus onClick={onContinue}>
        {t.continue}
      </MenuButton>
    </Overlay>
  );
}

/** A Free Battle win: time and score only (nothing is recorded). */
export function FreeWinOverlay({
  bossId,
  time,
  score,
  onAgain,
  onBack,
}: {
  bossId: CharacterId;
  time: number;
  score: number;
  onAgain: () => void;
  onBack: () => void;
}) {
  const text = useTranslation(bossBattlesText);
  const boss = CHARACTERS[bossId];
  return (
    <Overlay>
      <h2 className="font-display text-3xl font-black text-accent-bright">{text.free.won(boss.name)}</h2>
      <p className="font-mono text-sm text-white/80 tabular-nums">
        {text.recruit.time(Math.floor(time))} · {text.recruit.score(score)}
      </p>
      <div className="grid w-full gap-2">
        <MenuButton primary autoFocus onClick={onAgain}>
          {text.free.again}
        </MenuButton>
        <MenuButton back onClick={onBack}>
          {text.free.another}
        </MenuButton>
      </div>
    </Overlay>
  );
}
