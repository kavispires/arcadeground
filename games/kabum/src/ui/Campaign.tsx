import { useLanguage, useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { ArrowLeft, Bomb, Coins, Crown, Play, Star } from 'lucide-react';
import {
  firstArenaStage,
  GENTLE_CURSES,
  type NewUnlocks,
  STAGE_COUNT,
  STAGES,
  type StageDef,
  stageDef,
  stageNewcomer,
  stageStatus,
} from '../engine/campaign';
import { CHARACTER_IDS, CHARACTERS } from '../engine/characters';
import { CURSE_TYPES } from '../engine/powerups';
import type { CurseType, FriendId, MatchConfig } from '../engine/types';
import {
  arenaLabel,
  arenaText,
  boxesText,
  curseText,
  modeText,
  perkText,
  powerUpText,
} from '../i18n/content';
import { kabumText } from '../i18n/text';
import { Portrait, PowerUpIcon, SpriteFrame } from './SpriteFrame';

const HEADING = 'font-display text-3xl font-black text-accent-bright italic sm:text-4xl';

/** First launch: "Who are you?" picks the player, by name, as in TD Fight. */
export function NameSelect({ onPick }: { onPick: (id: FriendId) => void }) {
  const t = useTranslation(kabumText).nameSelect;
  return (
    <Screen className="justify-center">
      <div className="text-center">
        <h2 className="font-display text-3xl font-black text-white">{t.heading}</h2>
        <p className="mt-1 text-white/70">{t.intro}</p>
      </div>
      <div className="grid w-full max-w-3xl grid-cols-3 gap-3">
        {[...CHARACTER_IDS]
          .sort((a, b) =>
            CHARACTERS[a].name.localeCompare(CHARACTERS[b].name, undefined, { sensitivity: 'base' }),
          )
          .map((id, index) => (
            <button
              key={id}
              type="button"
              // biome-ignore lint/a11y/noAutofocus: keyboard and pad players start on the first name
              autoFocus={index === 0}
              onClick={() => onPick(id)}
              className="font-display rounded-2xl border border-white/10 bg-white/5 px-3 py-5 text-xl font-black text-white transition hover:-translate-y-1 hover:border-accent-bright/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-accent-bright"
            >
              {CHARACTERS[id].name}
            </button>
          ))}
      </div>
    </Screen>
  );
}

function ModeIcon({ def, className }: { def: StageDef; className?: string }) {
  if (def.boss) return <Crown className={className} aria-hidden="true" />;
  return def.mode === 'battle' ? (
    <Bomb className={className} aria-hidden="true" />
  ) : (
    <Coins className={className} aria-hidden="true" />
  );
}

/** Four tiles of the arena's sheet: a tiny preview of its look. */
function ArenaChip({ def, size = 14 }: { def: StageDef; size?: number }) {
  const sheet = { kind: 'tiles', theme: def.arena } as const;
  return (
    <span className="grid shrink-0 grid-cols-2 overflow-hidden rounded-md">
      <SpriteFrame sheet={sheet} frame="floor_a" size={size} />
      <SpriteFrame sheet={sheet} frame="soft_block" size={size} />
      <SpriteFrame sheet={sheet} frame={def.layout === 'boxes' ? 'soft_block' : 'hard_wall'} size={size} />
      <SpriteFrame sheet={sheet} frame={def.layout === 'boxes' ? 'floor_b' : 'special_tile_1'} size={size} />
    </span>
  );
}

interface MapProps {
  player: FriendId;
  cleared: number;
  unlockAll: boolean;
  onPlay: (stage: number) => void;
  onBack: () => void;
}

/** The 16 stages: arena, mode, rival count and status (next / cleared ★); locked ones show only their number and a ?. */
export function CampaignMap({ player, cleared, unlockAll, onPlay, onBack }: MapProps) {
  const t = useTranslation(kabumText).campaign;
  const language = useLanguage();
  const focus = Math.min(cleared + 1, STAGE_COUNT);
  return (
    <Screen className="justify-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <h2 className={HEADING}>{t.title}</h2>
        <span className="flex items-center gap-2 rounded-full bg-black/40 py-0.5 pr-3 pl-0.5 text-sm">
          <Portrait id={player} size={26} className="rounded-full bg-black/30" />
          {t.progress(cleared, STAGE_COUNT)}
        </span>
      </div>
      <ol className="grid w-full max-w-4xl grid-cols-2 gap-2 sm:grid-cols-4">
        {STAGES.map((def) => {
          const status = stageStatus(def.id, cleared, unlockAll);
          const locked = status === 'locked';
          return (
            <li key={def.id}>
              <button
                type="button"
                disabled={locked}
                // biome-ignore lint/a11y/noAutofocus: keyboard and pad players start on the next stage
                autoFocus={def.id === focus}
                onClick={() => onPlay(def.id)}
                aria-label={
                  locked
                    ? `${t.stage(def.id)}, ${t.locked}`
                    : `${t.stage(def.id)}: ${
                        def.boss
                          ? CHARACTERS.kafladidristemarmaris.name
                          : arenaLabel(def.arena, def.layout === 'boxes', language)
                      }, ${def.boss ? t.boss : modeText(def.mode, language).name}, ${t.versus(def.rivals)}, ${t[status]}`
                }
                className={clsx(
                  'flex h-full w-full flex-col gap-1 rounded-xl border-2 p-2 text-left transition focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed',
                  status === 'next' && 'border-accent bg-accent/20 hover:bg-accent/30',
                  status === 'cleared' && 'border-emerald-400/50 bg-emerald-400/10 hover:bg-emerald-400/20',
                  locked && 'border-white/10 bg-white/5 opacity-55',
                  def.boss && !locked && 'border-fuchsia-400 bg-fuchsia-500/20',
                  locked && 'min-h-24',
                )}
              >
                {locked ? (
                  <>
                    <span className="font-display text-xs font-black tracking-wider uppercase italic">
                      {t.stage(def.id)}
                    </span>
                    <span
                      className="font-display flex flex-1 items-center justify-center text-4xl font-black text-white/50"
                      aria-hidden="true"
                    >
                      ?
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex items-center justify-between gap-1 text-xs">
                      <span className="font-display font-black tracking-wider uppercase italic">
                        {def.boss ? t.boss : t.stage(def.id)}
                      </span>
                      {status === 'cleared' ? (
                        <Star className="size-4 fill-amber-300 text-amber-300" aria-hidden="true" />
                      ) : (
                        <span className="rounded bg-accent px-1 text-[10px] font-black text-ink uppercase">
                          {t.next}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {def.boss ? (
                        <Portrait id="kafladidristemarmaris" size={28} className="rounded-md bg-black/30" />
                      ) : (
                        <ArenaChip def={def} />
                      )}
                      <span className="min-w-0 text-xs leading-tight font-bold">
                        {def.boss
                          ? CHARACTERS.kafladidristemarmaris.name
                          : arenaText(def.arena, language).name}
                      </span>
                    </span>
                    {def.layout === 'boxes' && (
                      <span className="self-start rounded bg-amber-700/60 px-1 text-[10px] font-black tracking-wide uppercase">
                        {boxesText(language).name}
                      </span>
                    )}
                    <span className="mt-auto flex items-center gap-1 text-[11px] text-white/70">
                      <ModeIcon def={def} className="size-3.5" />
                      {def.boss ? t.boss : modeText(def.mode, language).name}
                      <span className="ml-auto font-mono">{t.versus(def.rivals)}</span>
                    </span>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <MenuButton back onClick={onBack}>
        <span className="inline-flex items-center gap-2">
          <ArrowLeft className="size-4" aria-hidden="true" /> {t.back}
        </span>
      </MenuButton>
    </Screen>
  );
}

function curseIntro(def: StageDef): readonly CurseType[] {
  if (def.newCurses === 'gentle') return GENTLE_CURSES;
  if (def.newCurses === 'all') return CURSE_TYPES.filter((c) => !GENTLE_CURSES.includes(c));
  return [];
}

interface IntroProps {
  stage: number;
  config: MatchConfig;
  player: FriendId;
  /** True until the stage is first cleared (the newcomer is still a rival, not a recruit). */
  firstTime: boolean;
  /** Who the player may fight as (stage 2 on): the starting character plus recruits. */
  fighters: readonly FriendId[];
  onFighter: (id: FriendId) => void;
  onPlay: () => void;
  onBack: () => void;
}

/** Stage 1 notes the standard stats; later stages let the player pick who to fight as. */
function FighterPick({
  stage,
  current,
  fighters,
  onFighter,
}: {
  stage: number;
  current: FriendId;
  fighters: readonly FriendId[];
  onFighter: (id: FriendId) => void;
}) {
  const t = useTranslation(kabumText).campaign;
  const language = useLanguage();
  if (stage === 1) {
    return (
      <p className="flex items-center gap-2 text-sm text-white/85">
        <Portrait id={current} size={30} className="shrink-0 rounded-md bg-black/30" />
        {t.standardStats}
      </p>
    );
  }
  if (fighters.length < 2) return null;
  const perk = perkText(current, language);
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5 rounded-xl border-0 bg-black/25 p-2.5">
      <legend className="float-left mb-1.5 text-xs tracking-widest text-white/55 uppercase">
        {t.playAs}
      </legend>
      <div className="clear-left flex flex-wrap gap-1.5">
        {fighters.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === current}
            aria-label={CHARACTERS[id].name}
            title={CHARACTERS[id].name}
            onClick={() => onFighter(id)}
            className={clsx(
              'rounded-lg p-0.5 focus-visible:outline-2 focus-visible:outline-accent-bright',
              id === current ? 'bg-accent/40 ring-2 ring-accent' : 'bg-black/30 opacity-70 hover:opacity-100',
            )}
          >
            <Portrait id={id} size={36} className="rounded-md" />
          </button>
        ))}
      </div>
      <p className="text-sm text-white/85">
        <b className="text-white">{CHARACTERS[current].name}</b> ·{' '}
        <b className="text-accent-bright">{perk.perkName}.</b> {perk.perkSummary}
      </p>
    </fieldset>
  );
}

/** The card before a stage: goal, rivals, NEW! power-ups and curses, arena trick or the boss's taunt. */
export function StageIntro({
  stage,
  config,
  player,
  firstTime,
  fighters,
  onFighter,
  onPlay,
  onBack,
}: IntroProps) {
  const t = useTranslation(kabumText).campaign;
  const language = useLanguage();
  const def = stageDef(stage);
  const newcomer = firstTime ? stageNewcomer(stage, player) : null;
  const curses = curseIntro(def);
  const showTrick = !def.boss && def.arena !== 'courtyard' && firstArenaStage(def.arena) === stage;
  const section = 'flex flex-col gap-1.5 rounded-xl bg-black/25 p-2.5';
  const label = 'text-xs tracking-widest text-white/55 uppercase';
  return (
    <Screen className="justify-center">
      <article
        aria-labelledby="stage-intro-title"
        className={clsx(
          'boom-banner flex w-full max-w-xl flex-col gap-2.5 rounded-2xl border bg-ink-soft/90 p-4 shadow-2xl sm:p-5',
          def.boss ? 'border-fuchsia-400/60' : 'border-white/10',
        )}
      >
        <header className="flex items-center gap-3">
          {def.boss ? (
            <SpriteFrame
              sheet={{ kind: 'character', id: 'kafladidristemarmaris' }}
              frame="victory"
              size={96}
              className="shrink-0 rounded-xl bg-fuchsia-950/60"
              label={CHARACTERS.kafladidristemarmaris.name}
            />
          ) : (
            <ArenaChip def={def} size={24} />
          )}
          <div className="min-w-0">
            <p className="text-xs tracking-widest text-white/60 uppercase">
              {t.stage(stage)} · {def.boss ? t.boss : modeText(def.mode, language).name}
            </p>
            <h2
              id="stage-intro-title"
              className={clsx(
                'font-display text-2xl font-black break-words italic sm:text-3xl',
                def.boss ? 'text-fuchsia-300' : 'text-accent-bright',
              )}
            >
              {def.boss
                ? CHARACTERS.kafladidristemarmaris.name
                : arenaLabel(def.arena, def.layout === 'boxes', language)}
            </h2>
          </div>
        </header>
        {def.boss && <p className="text-base font-bold text-white italic">“{t.bossTaunt}”</p>}
        <p className="text-sm text-white/85">
          <b className="text-white">{t.objective}:</b>{' '}
          {def.boss
            ? t.objectiveBoss
            : def.mode === 'battle'
              ? t.objectiveBattle
              : t.objectiveCoins(config.roundSeconds)}
        </p>
        {def.boss && <p className="text-sm text-fuchsia-200">{t.bossTip}</p>}
        <FighterPick
          stage={stage}
          current={config.characters[0] as FriendId}
          fighters={fighters}
          onFighter={onFighter}
        />
        {!def.boss && (
          <div className={section}>
            <span className={label}>{t.rivals}</span>
            <ul className="flex flex-wrap gap-2">
              {config.characters.slice(1).map((id) => (
                <li
                  key={id}
                  className={clsx(
                    'flex items-center gap-1.5 rounded-lg py-0.5 pr-2 pl-0.5 text-sm font-bold',
                    id === newcomer ? 'bg-accent/30 ring-2 ring-accent' : 'bg-black/30',
                  )}
                >
                  <Portrait id={id} size={30} className="rounded-md bg-black/30" />
                  {CHARACTERS[id].name}
                  {id === newcomer && (
                    <span className="rounded bg-accent px-1 text-[10px] font-black text-ink uppercase">
                      {t.newRival}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {def.newPowerUps.length > 0 && (
          <div className={section}>
            <span className="flex items-center gap-2">
              <span className="font-display rounded bg-rose-500 px-1.5 text-sm font-black text-white italic">
                {t.newBadge}
              </span>
              <span className={label}>{t.newPowerUps}</span>
            </span>
            <ul className="flex flex-col gap-1.5">
              {def.newPowerUps.map((type) => {
                const info = powerUpText(type, language);
                return (
                  <li key={type} className="flex items-start gap-2 text-sm">
                    <span className="shrink-0 rounded-md bg-black/40">
                      <PowerUpIcon type={type} size={28} />
                    </span>
                    <span>
                      <b className="text-white">{info.name}.</b> {info.summary}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {curses.length > 0 && (
          <div className={section}>
            <span className="flex items-center gap-2 text-sm text-white/85">
              <span className="shrink-0 rounded-md bg-black/40">
                <PowerUpIcon type="skull_curse" size={24} />
              </span>
              {def.newCurses === 'gentle' ? t.gentleCurses : t.allCurses}
            </span>
            <ul className="flex flex-col gap-0.5 text-sm">
              {curses.map((type) => {
                const info = curseText(type, language);
                return (
                  <li key={type}>
                    <b className="text-white">{info.name}.</b> {info.summary}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {showTrick && (
          <p className="text-sm text-white/85">
            <b className="text-white">{t.arenaTrick}:</b> {arenaText(def.arena, language).summary}
          </p>
        )}
        {def.layout === 'boxes' && (
          <p className="text-sm text-white/85">
            <b className="text-amber-300">{boxesText(language).name}:</b> {boxesText(language).summary}
          </p>
        )}
        {stage === 1 && <p className="text-xs text-white/60">{t.yourStats}</p>}
        <div className="mt-1 flex flex-wrap justify-center gap-3">
          <MenuButton back onClick={onBack}>
            <span className="inline-flex items-center gap-2">
              <ArrowLeft className="size-4" aria-hidden="true" /> {t.map}
            </span>
          </MenuButton>
          <MenuButton primary autoFocus onClick={onPlay}>
            <span className="inline-flex items-center gap-2">
              <Play className="size-4" aria-hidden="true" /> {t.play}
            </span>
          </MenuButton>
        </div>
      </article>
    </Screen>
  );
}

/** Unlock lines for a stage's first clear. */
export function UnlockList({ news }: { news: NewUnlocks }) {
  const t = useTranslation(kabumText).campaign;
  const language = useLanguage();
  const lines = [
    ...news.characters.map((id) => ({
      key: id,
      icon: <Portrait id={id} size={26} />,
      text: t.joins(CHARACTERS[id].name),
    })),
    ...news.modes.map((mode) => ({
      key: mode,
      icon: null,
      text: t.modeUnlocked(modeText(mode, language).name),
    })),
    ...news.arenas.map((arena) => ({
      key: `arena-${arena}`,
      icon: null,
      text: t.arenaUnlocked(arenaText(arena, language).name),
    })),
    ...news.boxesArenas.map((arena) => ({
      key: `boxes-${arena}`,
      icon: null,
      text: t.boxesUnlocked(arenaText(arena, language).name),
    })),
  ];
  if (!lines.length) return null;
  return (
    <ul className="flex w-full flex-col gap-1">
      {lines.map((line) => (
        <li
          key={line.key}
          className="flex items-center gap-2 rounded-lg bg-accent/20 px-2 py-1 text-sm font-bold text-accent-bright"
        >
          {line.icon ?? <Star className="size-4 shrink-0 fill-amber-300 text-amber-300" aria-hidden="true" />}
          {line.text}
        </li>
      ))}
    </ul>
  );
}
