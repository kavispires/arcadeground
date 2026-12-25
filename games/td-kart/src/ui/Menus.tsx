import { DEMO_TEXT } from '@shared/demo';
import { useLanguage, useTranslation } from '@shared/i18n';
import type { ControlRow } from '@shared/ui/controls';
import { ControlsLine, ControlsTable } from '@shared/ui/controls';
import {
  type AudioPreferences,
  SettingsModal as KitSettingsModal,
  MenuButton,
  Overlay,
  Screen,
  SettingsButton,
  TitleBackdrop,
  type VolumeChannel,
} from '@shared/ui/kit';
import clsx from 'clsx';
import { Flag, HelpCircle, Lock, MonitorPlay, ScanEye, Timer, Trophy } from 'lucide-react';
import { useState } from 'react';
import { ITEM_TYPES } from '../engine/constants';
import { isCupOpen, type Progress } from '../engine/progression';
import type { GameMode, ItemType } from '../engine/types';
import { itemDescription, itemName, NEW_ITEMS } from '../i18n/content';
import { type TdKartText, tdKartText } from '../i18n/text';
import { ITEM_FRAMES } from '../renderer/sheets';
import { SheetCell } from './SheetCell';

/** The title-screen poster (also the hub card), preloaded in `main.tsx`. */
export const POSTER_URL = `${import.meta.env.BASE_URL}td-kart/poster.jpg`;

export function controlRows(t: TdKartText['controls'], autoGas: boolean): ControlRow[] {
  return [
    {
      label: t.gas,
      binding: { keyboard: ['↑', 'W', 'Z'], xbox: ['A', 'RT'], touch: [autoGas ? 'AUTO' : 'GAS'] },
    },
    { label: t.brake, binding: { keyboard: ['↓', 'S', 'X'], xbox: ['B', 'LT'], touch: ['BRAKE'] } },
    { label: t.drift, binding: { keyboard: ['Shift', 'C'], xbox: ['LB', 'RB'], touch: ['HOP'] } },
    { label: t.item, binding: { keyboard: ['Space', 'J'], xbox: ['X', 'Y'], touch: ['ITEM'] } },
    { label: t.aim, binding: { keyboard: ['↑', '↓'], xbox: ['D-pad', 'LS'], touch: [] } },
    { label: t.pause, binding: { keyboard: ['Enter', 'P', 'Esc'], xbox: ['Menu'], touch: ['II'] } },
    { label: t.mute, binding: { keyboard: ['M'], xbox: [], touch: [] } },
  ];
}

export function ControlsHelp({ autoGas }: { autoGas: boolean }) {
  const t = useTranslation(tdKartText).controls;
  return (
    <ControlsTable
      headings={{ action: t.action, scheme: { keyboard: t.keyboard, xbox: t.xbox, touch: t.touch } }}
      move={{ label: t.steer, touch: t.steerTouch }}
      rows={controlRows(t, autoGas)}
    />
  );
}

export function HowToPlay({ autoGas, onClose }: { autoGas: boolean; onClose: () => void }) {
  const t = useTranslation(tdKartText).howTo;
  return (
    <Overlay wide>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.title}</h2>
      <ul className="grid list-disc gap-1 pl-5 text-left text-sm text-white/85">
        {t.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <ItemList />
      <ControlsHelp autoGas={autoGas} />
      <MenuButton primary autoFocus back onClick={onClose}>
        {t.gotIt}
      </MenuButton>
    </Overlay>
  );
}

/** Every roulette item with its icon and what it does; the newest are flagged "New item!". */
function ItemList() {
  const t = useTranslation(tdKartText).howTo;
  const language = useLanguage();
  return (
    <section className="w-full text-left" aria-labelledby="how-to-items">
      <h3 id="how-to-items" className="mb-1 font-display text-lg font-bold">
        {t.items}
      </h3>
      <ul className="grid gap-1 text-sm text-white/85 sm:grid-cols-2">
        {ITEM_FRAMES.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <SheetCell sheet={{ kind: 'items' }} frame={item} className="size-8 shrink-0" />
            <p>
              <span className="font-bold text-white">{itemName(item, language)}</span>
              {NEW_ITEMS.has(item) && (
                <span className="ml-1 rounded bg-accent px-1 text-xs font-black text-ink uppercase">
                  {t.newItem}
                </span>
              )}{' '}
              {itemDescription(item, language)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The shared audio settings plus touch auto-gas. */
export function SettingsModal({
  preferences,
  autoGas,
  onToggleMute,
  onVolume,
  onAutoGas,
  enabledItems,
  onItem,
  onClose,
}: {
  preferences: AudioPreferences;
  autoGas: boolean;
  onToggleMute: () => void;
  onVolume: (channel: VolumeChannel, value: number) => void;
  onAutoGas: (on: boolean) => void;
  enabledItems: readonly ItemType[];
  onItem: (item: ItemType, on: boolean) => void;
  onClose: () => void;
}) {
  const t = useTranslation(tdKartText).settings;
  const language = useLanguage();
  return (
    <KitSettingsModal
      preferences={preferences}
      onToggleMute={onToggleMute}
      onVolume={onVolume}
      onClose={onClose}
    >
      <section className="mt-4 grid gap-2 border-t border-white/15 pt-4" aria-labelledby="settings-controls">
        <h3 id="settings-controls" className="font-display text-lg font-bold">
          {t.controls}
        </h3>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={autoGas}
            onChange={(event) => onAutoGas(event.currentTarget.checked)}
            aria-describedby="settings-autogas-description"
            className="accent-accent"
          />
          {t.autoGas}
        </label>
        <p id="settings-autogas-description" className="text-sm text-white/70">
          {t.autoGasDescription}
        </p>
      </section>
      <section className="mt-4 grid gap-2 border-t border-white/15 pt-4" aria-labelledby="settings-items">
        <h3 id="settings-items" className="font-display text-lg font-bold">
          {t.items}
        </h3>
        <p className="text-sm text-white/70">{t.itemsDescription}</p>
        <div className="grid grid-cols-2 gap-1">
          {ITEM_TYPES.map((item) => {
            const on = enabledItems.includes(item);
            const last = on && enabledItems.length === 1;
            return (
              <label
                key={item}
                className={clsx(
                  'flex items-center gap-2 rounded-lg px-1 py-0.5 text-sm',
                  last ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-white/10',
                  !on && 'text-white/55',
                )}
              >
                <input
                  type="checkbox"
                  checked={on}
                  disabled={last}
                  onChange={(event) => onItem(item, event.currentTarget.checked)}
                  className="accent-accent"
                />
                <SheetCell
                  sheet={{ kind: 'items' }}
                  frame={item}
                  className={clsx('size-6 shrink-0', !on && 'opacity-40')}
                />
                {itemName(item, language)}
              </label>
            );
          })}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              for (const item of ITEM_TYPES) onItem(item, true);
            }}
            className="text-xs text-white/70 underline hover:text-white"
          >
            {t.allItems}
          </button>
        </div>
      </section>
    </KitSettingsModal>
  );
}

export function Title({
  progress,
  autoGas,
  debugTools,
  onMode,
  onSettings,
  onHowTo,
  onDemo,
  onInspector,
  onUnlockAll,
  onReset,
}: {
  progress: Progress;
  autoGas: boolean;
  debugTools: boolean;
  onMode: (mode: GameMode) => void;
  onSettings: () => void;
  onHowTo: () => void;
  onDemo: () => void;
  onInspector: () => void;
  onUnlockAll: (on: boolean) => void;
  onReset: () => void;
}) {
  const t = useTranslation(tdKartText).title;
  const controls = useTranslation(tdKartText).controls;
  const demo = useTranslation(DEMO_TEXT);
  const [confirm, setConfirm] = useState(false);
  const showdownOpen = isCupOpen(progress, 'rainbow');
  const party = progress.unlockAllPartyMode;
  return (
    <Screen className="relative isolate justify-end pb-10 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:pb-3">
      <TitleBackdrop src={POSTER_URL} />
      <h1 className="sr-only">TD Kart</h1>
      <p className="text-center text-sm font-semibold tracking-[0.3em] text-white/85 uppercase [text-shadow:0_2px_6px_#000] [@media(max-height:520px)]:hidden">
        {t.tagline}
      </p>
      <p className="text-sm text-white/80 [text-shadow:0_1px_4px_#000]">
        {t.roster(progress.unlockedRacers.length, party)}
      </p>
      <nav className="grid w-full max-w-sm gap-2 [@media(max-height:520px)]:max-w-2xl [@media(max-height:520px)]:grid-cols-2">
        <MenuButton primary autoFocus onClick={() => onMode('grand_prix')}>
          <span className="inline-flex items-center gap-2">
            <Trophy className="size-5" aria-hidden="true" /> {t.grandPrix}
          </span>
        </MenuButton>
        <MenuButton onClick={() => onMode('single_race')}>
          <span className="inline-flex items-center gap-2">
            <Flag className="size-5" aria-hidden="true" /> {t.singleRace}
          </span>
        </MenuButton>
        <MenuButton onClick={() => onMode('time_trial')}>
          <span className="inline-flex items-center gap-2">
            <Timer className="size-5" aria-hidden="true" /> {t.timeTrial}
          </span>
        </MenuButton>
        <MenuButton
          disabled={!showdownOpen}
          describedBy={showdownOpen ? undefined : 'showdown-locked'}
          onClick={() => onMode('boss_showdown')}
          className="bg-[linear-gradient(120deg,#ef444455,#f59e0b55,#22c55e55,#3b82f655,#a855f755)]"
        >
          <span className="inline-flex items-center gap-2">
            {!showdownOpen && <Lock className="size-4" aria-hidden="true" />} {t.showdown}
          </span>
        </MenuButton>
        {!showdownOpen && (
          <p
            id="showdown-locked"
            className="text-center text-xs text-white/80 [text-shadow:0_1px_4px_#000] [@media(max-height:520px)]:col-span-2"
          >
            {t.showdownLocked}
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-2 [@media(max-height:520px)]:col-span-2">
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
        move={{ label: controls.steer, touch: controls.steerTouch }}
        rows={controlRows(controls, autoGas).slice(0, 4)}
        className="max-w-xl text-white/80 [text-shadow:0_1px_4px_#000] [@media(max-height:520px)]:hidden"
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
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/75 [text-shadow:0_1px_4px_#000]">
          {debugTools && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 hover:text-white">
              <input
                type="checkbox"
                checked={party}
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
  autoGas,
  onResume,
  onRestart,
  onSettings,
  onQuit,
}: {
  autoGas: boolean;
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onQuit: () => void;
}) {
  const t = useTranslation(tdKartText).pause;
  return (
    <Overlay wide>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.title}</h2>
      <div className="grid w-full gap-2">
        <MenuButton primary autoFocus back onClick={onResume}>
          {t.resume}
        </MenuButton>
        <MenuButton onClick={onRestart}>{t.restart}</MenuButton>
        <SettingsButton onClick={onSettings} />
        <MenuButton onClick={onQuit}>{t.quit}</MenuButton>
      </div>
      <ControlsHelp autoGas={autoGas} />
    </Overlay>
  );
}
