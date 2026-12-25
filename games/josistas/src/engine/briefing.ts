import { STAGES, type StageDef, stageDef } from './stages';
import type { MoveId, VariantId } from './types';

/** Stage 1's briefing: the basic song and the colour goal. */
export type BasicItem = 'pass' | 'tira_bota' | 'deixa' | 'zigue' | 'colours';
export const BASICS: readonly BasicItem[] = ['pass', 'tira_bota', 'deixa', 'zigue', 'colours'];

/** Stage twists that are not a move or a variant. */
export type TwistId = 'slow_down' | 'tempo_drop' | 'dim' | 'reverse' | 'd20' | 'boss' | 'composure';

export type BriefingItem =
  | { kind: 'basic'; id: BasicItem }
  | { kind: 'move'; id: MoveId }
  | { kind: 'variant'; id: VariantId }
  | { kind: 'twist'; id: TwistId };

export interface Briefing {
  stageId: number;
  /** Stage 1 teaches the basics; every later stage lists only what it brings for the first time. */
  basics: boolean;
  items: BriefingItem[];
}

const key = (item: BriefingItem) => `${item.kind}:${item.id}`;

/**
 * Everything a stage plays that a briefing could name, boss first, then moves, variants and twists.
 * Speeding up is part of the basics (stage 1 already ramps up), so only slow-downs count.
 */
export function stageItems(stage: StageDef): BriefingItem[] {
  const items: BriefingItem[] = [];
  const add = (item: BriefingItem) => {
    if (!items.some((other) => key(other) === key(item))) items.push(item);
  };
  if (stage.boss) {
    add({ kind: 'twist', id: 'boss' });
    add({ kind: 'twist', id: 'composure' });
  }
  for (const verse of stage.verses) for (const id of verse.moves ?? []) add({ kind: 'move', id });
  for (const verse of stage.verses) for (const id of verse.variants ?? []) add({ kind: 'variant', id });
  stage.verses.forEach((verse, index) => {
    const previous = stage.verses[index - 1];
    if (previous && verse.bpm < previous.bpm)
      add({ kind: 'twist', id: verse.change === 'step' ? 'tempo_drop' : 'slow_down' });
    if (verse.dim) add({ kind: 'twist', id: 'dim' });
    if (verse.d20) add({ kind: 'twist', id: 'd20' });
    if (verse.modifier === 'reverse') add({ kind: 'twist', id: 'reverse' });
  });
  if (stage.flipAfterZa) add({ kind: 'twist', id: 'reverse' });
  return items;
}

/** What a League stage's pre-match briefing shows (League order decides what is new). */
export function stageBriefing(stageId: number): Briefing {
  const stage = stageDef(stageId);
  if (stageId === STAGES[0].id)
    return { stageId, basics: true, items: BASICS.map((id) => ({ kind: 'basic', id })) };
  const seen = new Set(STAGES.filter((s) => s.id < stageId).flatMap((s) => stageItems(s).map(key)));
  const items = stageItems(stage).filter((item) => !seen.has(key(item)));
  return { stageId, basics: false, items };
}
