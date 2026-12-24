import { useLanguage } from '@shared/i18n';
import clsx from 'clsx';
import { useState } from 'react';
import { BOSS_NAME } from '../engine/boss';
import { FIGHTERS, getFighter } from '../engine/fighters';
import {
  BOSS_STAGE,
  EXTRA_STAGES,
  FUSION_STAGE,
  GENERIC_STAGES,
  HOME_STAGES,
  STAGES,
  type StageInfo,
} from '../engine/progression';
import type { FighterId, GameMode, OpponentId, StageId } from '../engine/types';
import { fighterText, stageLabel } from '../i18n/content';
import { tdFightText } from '../i18n/text';
import { MenuButton } from './Menus';
import { Portrait } from './Portrait';

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTY_LEVEL: Record<Difficulty, number> = { easy: 0.15, normal: 0.5, hard: 0.9 };

export interface SelectResult {
  p1: FighterId;
  p2: OpponentId;
  stageId: StageId;
  difficulty: Difficulty;
  /** CPU vs CPU demo (Quick Match only). */
  p1Cpu: boolean;
}

interface Props {
  mode: GameMode;
  rosterOrder: FighterId[];
  available: FighterId[];
  specialOpponentsAvailable: boolean;
  initialFighter: FighterId;
  onStart: (result: SelectResult) => void;
  onBack: () => void;
}

const STAGE_GROUPS: ['arenas' | 'home' | 'extra' | 'boss', StageInfo[]][] = [
  ['arenas', GENERIC_STAGES],
  ['home', HOME_STAGES],
  ['extra', EXTRA_STAGES],
  ['boss', STAGES.filter((stage) => stage.id === 'cosmic')],
];

/** Fighter grid (locked silhouettes) plus opponent, stage and difficulty for Quick Match / Practice. */
export function CharacterSelect({
  mode,
  rosterOrder,
  available,
  specialOpponentsAvailable,
  initialFighter,
  onStart,
  onBack,
}: Props) {
  const language = useLanguage();
  const t = tdFightText[language].select;
  const [p1, setP1] = useState<FighterId>(available.includes(initialFighter) ? initialFighter : available[0]);
  const [p1Cpu, setP1Cpu] = useState(false);
  const demo = mode === 'versus_ai' && p1Cpu;
  const opponents: OpponentId[] = [...available];
  // The CPU can only pilot player 1 against another fighter, not against Yvolanda.
  if (specialOpponentsAvailable && mode === 'versus_ai')
    opponents.push('fusion', ...(demo ? [] : ['boss' as const]));
  const [chosenP2, setP2] = useState<OpponentId>(opponents.find((id) => id !== p1) ?? opponents[0]);
  const p2 = opponents.includes(chosenP2) ? chosenP2 : (opponents.find((id) => id !== p1) ?? opponents[0]);
  const [stageId, setStageId] = useState<StageId>('backyard');
  const fixedStage = p2 === 'boss' ? BOSS_STAGE : p2 === 'fusion' ? FUSION_STAGE : undefined;
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const custom = mode !== 'arcade';
  const def = FIGHTERS[p1];
  const text = fighterText(p1, language);

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col items-center gap-4 px-4 py-6 pb-20">
      <h2 className="font-display text-3xl font-black text-yellow-300">{t.titles[mode]}</h2>
      <div className="flex w-full flex-col items-center gap-4 md:flex-row md:items-start">
        <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-white/5 p-3 md:w-64">
          <Portrait id={p1} size={170} frame={13} />
          <div className="font-display text-3xl font-black text-white">{def.name}</div>
          <div className="text-sm text-white/60">
            {text.archetype} · {text.powerName}
          </div>
          <div className="mt-1 text-xs text-white/50">{t.stats(def.maxHp, def.speedMult.toFixed(2))}</div>
        </div>
        <div className="grid flex-1 grid-cols-3 gap-2">
          {rosterOrder.map((id) => {
            const unlocked = available.includes(id);
            return (
              <button
                key={id}
                type="button"
                disabled={!unlocked}
                onClick={() => setP1(id)}
                aria-label={unlocked ? FIGHTERS[id].name : t.lockedFighter}
                className={clsx(
                  'flex flex-col items-center rounded-xl border p-1.5 transition',
                  p1 === id ? 'border-yellow-300 bg-yellow-300/15' : 'border-white/10 bg-white/5',
                  unlocked ? 'hover:border-yellow-200/70' : 'cursor-not-allowed opacity-60',
                )}
              >
                <Portrait id={id} size={72} locked={!unlocked} />
                <span className="text-xs font-bold text-white">{unlocked ? FIGHTERS[id].name : '???'}</span>
              </button>
            );
          })}
        </div>
      </div>

      {custom && (
        <div
          className={clsx(
            'grid w-full gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm',
            mode === 'versus_ai' ? 'md:grid-cols-4' : 'md:grid-cols-3',
          )}
        >
          {mode === 'versus_ai' && (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-white/60">{t.player1}</legend>
              <div className="flex gap-1">
                {([false, true] as const).map((cpu) => (
                  <button
                    key={String(cpu)}
                    type="button"
                    aria-pressed={p1Cpu === cpu}
                    onClick={() => setP1Cpu(cpu)}
                    className={clsx(
                      'flex-1 rounded-lg border px-2 py-1.5',
                      p1Cpu === cpu
                        ? 'border-yellow-300 bg-yellow-300/20 text-yellow-200'
                        : 'border-white/20',
                    )}
                  >
                    {cpu ? t.cpuDemo : t.you}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <label className="flex flex-col gap-1">
            <span className="text-white/60">{mode === 'practice' ? t.dummy : t.opponent}</span>
            <select
              value={p2}
              onChange={(event) => setP2(event.target.value as OpponentId)}
              className="rounded-lg border border-white/20 bg-ink px-2 py-1.5 text-white"
            >
              {opponents.map((id) => (
                <option key={id} value={id}>
                  {id === 'boss' ? BOSS_NAME : getFighter(id).name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-white/60">{t.stage}</span>
            <select
              value={fixedStage ?? stageId}
              disabled={fixedStage !== undefined}
              onChange={(event) => setStageId(event.target.value as StageId)}
              className="rounded-lg border border-white/20 bg-ink px-2 py-1.5 text-white"
            >
              {STAGE_GROUPS.map(([label, stages]) => (
                <optgroup key={label} label={t.stageGroups[label]}>
                  {stages.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stageLabel(stage.id, language)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {mode === 'versus_ai' && (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-white/60">{t.difficulty}</legend>
              <div className="flex gap-1">
                {(['easy', 'normal', 'hard'] as Difficulty[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={clsx(
                      'flex-1 rounded-lg border px-2 py-1.5',
                      difficulty === level
                        ? 'border-yellow-300 bg-yellow-300/20 text-yellow-200'
                        : 'border-white/20',
                    )}
                  >
                    {t.difficulties[level]}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <MenuButton
          primary
          autoFocus
          onClick={() =>
            onStart({ p1, p2: custom ? p2 : p1, stageId: fixedStage ?? stageId, difficulty, p1Cpu: demo })
          }
        >
          {mode === 'arcade' ? t.startRun : demo ? t.watch : t.fight}
        </MenuButton>
        <MenuButton back onClick={onBack}>
          {t.back}
        </MenuButton>
      </div>
    </main>
  );
}
