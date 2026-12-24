import { useLanguage, useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { ArrowLeft, Lock, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { ARENA_IDS } from '../engine/arenas';
import type { Unlocks } from '../engine/campaign';
import { CHARACTERS } from '../engine/characters';
import type { FriendId, GameMode } from '../engine/types';
import { arenaText, boxesText, modeText } from '../i18n/content';
import { kabumText } from '../i18n/text';
import { formatClock } from '../renderer/layout';
import type { MatchSetup as Setup } from '../state/useSaveStore';
import { Portrait, SpriteFrame } from './SpriteFrame';

interface Props {
  /** Already clamped to the unlocks (see `fitSetup`). */
  setup: Setup;
  unlocks: Unlocks;
  human: FriendId;
  onChange: (setup: Setup) => void;
  onStart: () => void;
  onBack: () => void;
}

function Group({ legend, children, className }: { legend: string; children: ReactNode; className?: string }) {
  return (
    <fieldset
      className={clsx('rounded-2xl border border-white/10 bg-ink-soft/70 px-3 pt-0.5 pb-3', className)}
    >
      <legend className="px-1 text-xs tracking-widest text-white/60 uppercase">{legend}</legend>
      {children}
    </fieldset>
  );
}

function Choice<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([option, label]) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={clsx(
            'font-display min-w-14 flex-1 rounded-lg border-2 px-2 py-1 text-sm font-black uppercase italic focus-visible:outline-2 focus-visible:outline-accent-bright',
            value === option ? 'border-accent bg-accent/25' : 'border-white/15 bg-white/5 hover:bg-white/10',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const MODES: readonly GameMode[] = ['battle', 'coin_rush'];

export function MatchSetup({ setup, unlocks, human, onChange, onStart, onBack }: Props) {
  const t = useTranslation(kabumText).setup;
  const language = useLanguage();
  const set = (patch: Partial<Setup>) => onChange({ ...setup, ...patch });
  const setPick = (index: number, pick: FriendId | null) => {
    const cpuPicks = [...setup.cpuPicks];
    cpuPicks[index] = pick;
    set({ cpuPicks });
  };
  return (
    <Screen className="justify-center gap-4">
      <h2 className="font-display text-3xl font-black text-accent-bright italic sm:text-4xl">{t.title}</h2>
      <div className="grid w-full max-w-3xl gap-3 md:grid-cols-2">
        <Group legend={t.mode} className="md:col-span-2">
          <Choice
            options={MODES.filter((mode) => unlocks.modes.includes(mode)).map(
              (mode) => [mode, modeText(mode, language).name] as const,
            )}
            value={setup.mode}
            onChange={(mode) => set({ mode })}
          />
          <p className="mt-1.5 text-xs text-white/65">{modeText(setup.mode, language).summary}</p>
        </Group>
        <Group legend={t.arena} className="md:col-span-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ARENA_IDS.map((id) => {
              const arena = arenaText(id, language);
              if (!unlocks.arenas.includes(id)) {
                return (
                  <span
                    key={id}
                    className="flex items-center gap-2 rounded-xl border-2 border-white/10 bg-black/30 p-1.5 text-white/40"
                  >
                    <span className="flex size-8 items-center justify-center rounded-md bg-black/40">
                      <Lock className="size-4" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-black uppercase italic">{t.locked}</span>
                  </span>
                );
              }
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={setup.arena === id}
                  // biome-ignore lint/a11y/noAutofocus: keyboard and pad players start on the arena pick
                  autoFocus={setup.arena === id}
                  title={arena.summary}
                  onClick={() =>
                    set({ arena: id, layout: unlocks.boxesArenas.includes(id) ? setup.layout : 'classic' })
                  }
                  className={clsx(
                    'flex items-center gap-2 rounded-xl border-2 p-1.5 text-left focus-visible:outline-2 focus-visible:outline-accent-bright',
                    setup.arena === id
                      ? 'border-accent bg-accent/20'
                      : 'border-white/15 bg-white/5 hover:bg-white/10',
                  )}
                >
                  <span className="grid shrink-0 grid-cols-2 overflow-hidden rounded-md">
                    <SpriteFrame sheet={{ kind: 'tiles', theme: id }} frame="floor_a" size={16} />
                    <SpriteFrame sheet={{ kind: 'tiles', theme: id }} frame="soft_block" size={16} />
                    <SpriteFrame sheet={{ kind: 'tiles', theme: id }} frame="hard_wall" size={16} />
                    <SpriteFrame sheet={{ kind: 'tiles', theme: id }} frame="special_tile_1" size={16} />
                  </span>
                  <span className="font-display text-sm leading-tight font-black uppercase italic">
                    {arena.name}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-white/65">{arenaText(setup.arena, language).summary}</p>
          {unlocks.boxesArenas.includes(setup.arena) && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs tracking-widest text-white/60 uppercase">{t.layout}</span>
              <div className="min-w-56 flex-1">
                <Choice
                  options={[
                    ['classic', t.classic],
                    ['boxes', boxesText(language).name],
                  ]}
                  value={setup.layout}
                  onChange={(layout) => set({ layout })}
                />
              </div>
            </div>
          )}
        </Group>
        <Group legend={t.rivals}>
          <Choice
            options={[1, 2, 3].map((n) => [n, String(n)] as const)}
            value={setup.cpuCount}
            onChange={(cpuCount) => set({ cpuCount: cpuCount as Setup['cpuCount'] })}
          />
          <ul className="mt-2 flex flex-col gap-1.5">
            <li className="flex items-center gap-2 text-sm">
              <Portrait id={human} size={28} className="rounded-md bg-black/30" />
              <span className="font-bold">{CHARACTERS[human].name}</span>
              <span className="text-xs text-accent-bright">({t.you})</span>
            </li>
            {Array.from({ length: setup.cpuCount }, (_, index) => {
              const pick = setup.cpuPicks[index] ?? null;
              const id = `kabum-cpu-${index}`;
              return (
                <li key={id} className="flex items-center gap-2 text-sm">
                  {pick ? (
                    <Portrait id={pick} size={28} className="rounded-md bg-black/30" />
                  ) : (
                    <span className="flex size-7 items-center justify-center rounded-md bg-black/30 font-black text-white/60">
                      ?
                    </span>
                  )}
                  <label htmlFor={id} className="w-12 shrink-0 text-white/60">
                    {t.rival(index + 1)}
                  </label>
                  <select
                    id={id}
                    value={pick ?? ''}
                    onChange={(event) => setPick(index, (event.target.value || null) as FriendId | null)}
                    className="min-w-0 flex-1 rounded-lg border border-white/20 bg-ink px-2 py-1"
                  >
                    <option value="">{t.random}</option>
                    {unlocks.characters.map((character) => (
                      <option key={character} value={character}>
                        {CHARACTERS[character].name}
                      </option>
                    ))}
                  </select>
                </li>
              );
            })}
          </ul>
        </Group>
        <div className="flex flex-col gap-3">
          <Group legend={t.difficulty}>
            <Choice
              options={
                unlocks.hard
                  ? [
                      ['easy', t.easy],
                      ['normal', t.normal],
                      ['hard', t.hard],
                    ]
                  : [
                      ['easy', t.easy],
                      ['normal', t.normal],
                    ]
              }
              value={setup.cpuDifficulty}
              onChange={(cpuDifficulty) => set({ cpuDifficulty })}
            />
          </Group>
          {setup.mode === 'battle' && (
            <Group legend={t.trophies}>
              <Choice
                options={[1, 3, 5].map((n) => [n, String(n)] as const)}
                value={setup.trophiesToWin}
                onChange={(trophiesToWin) => set({ trophiesToWin: trophiesToWin as Setup['trophiesToWin'] })}
              />
            </Group>
          )}
          <Group legend={t.timer}>
            <Choice
              options={[90, 120, 180].map((n) => [n, formatClock(n)] as const)}
              value={setup.roundSeconds}
              onChange={(roundSeconds) => set({ roundSeconds: roundSeconds as Setup['roundSeconds'] })}
            />
          </Group>
          {unlocks.equalStats && (
            <label className="flex items-start gap-2 rounded-2xl border border-white/10 bg-ink-soft/70 px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={setup.equalStats}
                onChange={(event) => set({ equalStats: event.target.checked })}
                className="mt-0.5 size-4 accent-orange-500"
              />
              <span>
                <b>{t.equalStats}</b>
                <span className="block text-xs text-white/60">{t.equalStatsHint}</span>
              </span>
            </label>
          )}
        </div>
      </div>
      <div className="flex gap-3">
        <MenuButton back onClick={onBack}>
          <span className="inline-flex items-center gap-2">
            <ArrowLeft className="size-4" aria-hidden="true" /> {t.back}
          </span>
        </MenuButton>
        <MenuButton primary onClick={onStart}>
          <span className="inline-flex items-center gap-2">
            <Play className="size-4" aria-hidden="true" /> {t.start}
          </span>
        </MenuButton>
      </div>
    </Screen>
  );
}
