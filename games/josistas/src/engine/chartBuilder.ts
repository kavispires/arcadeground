import {
  BOSS_FOUL_WARNING_BEATS,
  COUNT_IN_BEATS,
  COUNT_IN_CLICKS,
  ENDLESS_MAX_BPM,
  ENDLESS_MIN_BPM,
  VERSE_BEATS,
} from './constants';
import { MELODY, ZA_BEATS } from './melody';
import {
  D20_CHORUS_PICKS,
  D20_OPENER_PICKS,
  d20Pick,
  isMoveId,
  MOVE_BUTTONS,
  MOVE_IDS,
  VARIANT_IDS,
  verseActions,
} from './moves';
import { resolvePerks, softenBpm, wildcardCandidates } from './perks';
import { mulberry32, pick, randInt, rollD20 } from './prng';
import { ENDLESS_STYLES, type StageDef, TAVERN_BPM, tavernOutcome, type VersePlan } from './stages';
import { TempoMap } from './tempoMap';
import type {
  ActivePerks,
  BeatAction,
  BeatEvent,
  Cue,
  D20Pick,
  FaceButton,
  InputDir,
  LyricSyllable,
  MoveId,
  MoveLevel,
  PassDirection,
  PlayerInput,
  SeatOccupant,
  VariantId,
  VerseInfo,
} from './types';

/** Beats of the verse where a ramp runs (guerreiros → zigue) and where a step lands (the turnaround). */
const RAMP_FROM = 34;
const SHIFT_AT = 42;
/** Beats of warning before a move's first appearance (the NEW MOVE! callout). */
const NEW_MOVE_LEAD = 3;
/** Where the Tavern's opening roll lands (during the count-in). */
const OPENER_ROLL_BEAT = 1;

export interface ChartOptions {
  /** Null builds the Endless Circle (verses appended on demand). */
  stage: StageDef | null;
  seats: readonly SeatOccupant[];
  seed: number | string;
}

/** A verse plan with every random choice already made (tempo is the softened BPM actually played). */
export interface ResolvedVerse extends VerseInfo {
  bpm: number;
  change: 'step' | 'ramp';
  perks: ActivePerks;
  dim: boolean;
  d20Kind?: 'opener' | 'chorus';
}

/** The whole beat chart of a match: tempo map, events, karaoke syllables and broadcast cues. */
export interface Chart {
  options: ChartOptions;
  endless: boolean;
  tempo: TempoMap;
  verses: ResolvedVerse[];
  events: BeatEvent[];
  lyrics: LyricSyllable[];
  cues: Cue[];
  /** The opening BPM (Bia softens toward it). */
  baseBpm: number;
  /** Where the song (and the match) ends; grows in Endless. */
  endBeat: number;
  /** Table direction going into the next verse (AStephanie's flips carry across). */
  direction: PassDirection;
  /** Direction of the previous judged pass (for flip detection). */
  lastDirection: PassDirection;
  /** The next verse, resolved early because the current verse's tempo curve leads into it. */
  pending: ResolvedVerse | null;
  /** Signature moves already shown this match (each gets one NEW MOVE! callout). */
  introduced: Set<MoveId>;
}

export function verseStartBeat(index: number): number {
  return COUNT_IN_BEATS + index * VERSE_BEATS;
}

/**
 * What the player presses for an action: the basic song on directions (Reverse flips pass / feint /
 * Freeze), the other signature moves on their own face buttons (never flipped).
 */
export function expectedInputFor(action: BeatAction, direction: PassDirection): PlayerInput | null {
  const forward: InputDir = direction === 1 ? 'right' : 'left';
  const back: InputDir = direction === 1 ? 'left' : 'right';
  switch (action) {
    case 'pass':
    case 'feint_fwd':
    case 'freeze':
    case 'thaw':
      return forward;
    case 'feint_back':
      return back;
    case 'lift':
      return 'up';
    case 'drop':
      return 'down';
    case 'sip':
    case 'sip_release':
      return MOVE_BUTTONS.sip;
    case 'across':
      return MOVE_BUTTONS.across;
    case 'slam':
      return MOVE_BUTTONS.slam;
    case 'hold':
      return null;
  }
}

const FACE_BUTTONS: readonly FaceButton[] = ['A', 'B', 'X', 'Y'];

export function isFaceButton(input: PlayerInput): input is FaceButton {
  return (FACE_BUTTONS as readonly string[]).includes(input);
}

/** Judged when the input is let go (key-up, pad release, finger lift) instead of pressed. */
export function isReleaseAction(action: BeatAction): boolean {
  return action === 'sip_release';
}

/** Endless variants (Boca Fechada comes with the twist verses instead). */
const ENDLESS_VARIANTS: readonly VariantId[] = VARIANT_IDS.filter((id) => id !== 'boca_fechada');

/** Endless Circle: random BPM every verse, a twist every 2 verses. Deterministic per seed and index. */
export function endlessPlan(seed: number | string, index: number): VersePlan {
  const rng = mulberry32(`${seed}:endless:${index}`);
  const bpm = index === 0 ? 100 : randInt(rng, ENDLESS_MIN_BPM, ENDLESS_MAX_BPM);
  const twist = index > 0 && index % 2 === 1;
  const plan: VersePlan = {
    bpm,
    change: rng() < 0.5 ? 'step' : 'ramp',
    modifier: twist ? pick(rng, ['boca_fechada', 'reverse'] as const) : 'normal',
    style: pick(rng, ENDLESS_STYLES),
  };
  // From the second verse on: one random move every verse, plus a variant on the verses without a twist.
  if (index > 0) {
    plan.moves = [pick(rng, MOVE_IDS)];
    plan.level = index >= 4 ? 'full' : 'intro';
    if (!twist) plan.variants = [pick(rng, ENDLESS_VARIANTS)];
  }
  return plan;
}

function planFor(chart: Chart, index: number): VersePlan | null {
  const { stage, seed } = chart.options;
  if (!stage) return endlessPlan(seed, index);
  return stage.verses[index] ?? null;
}

/** Applies every random roll (Tavern d20, Wildcard copy) and Bia's softening to a verse plan. */
function resolveVerse(chart: Chart, index: number, plan: VersePlan): ResolvedVerse {
  const { stage, seats, seed } = chart.options;
  const rng = mulberry32(`${seed}:verse:${index}`);
  let bpm = plan.bpm;
  let modifier = plan.modifier;
  let moves: MoveId[] = plan.moves ?? [];
  let level: MoveLevel = plan.level ?? 'intro';
  let variants: VariantId[] = plan.variants ?? [];
  let d20Roll: number | undefined;
  let pickedByD20: D20Pick | undefined;
  if (plan.d20 === 'opener') {
    d20Roll = rollD20(rng);
    const picked = d20Pick(d20Roll, D20_OPENER_PICKS);
    pickedByD20 = picked;
    moves = [picked];
  } else if (plan.d20 === 'chorus') {
    d20Roll = rollD20(rng);
    const outcome = tavernOutcome(d20Roll);
    if (outcome === 'slow') bpm = TAVERN_BPM.slow;
    else if (outcome === 'fast') bpm = TAVERN_BPM.fast;
    else modifier = 'reverse';
    const picked = d20Pick(d20Roll, D20_CHORUS_PICKS);
    pickedByD20 = picked;
    if (isMoveId(picked)) {
      moves = [picked];
      level = 'full';
    } else variants = [picked];
  }
  if (variants.includes('boca_fechada') && modifier === 'normal') modifier = 'boca_fechada';
  const candidates = wildcardCandidates(seats);
  const hasWildcard = seats.includes('kafladidristemarmaris');
  const wildcardCopy = hasWildcard && candidates.length > 0 ? pick(rng, candidates) : undefined;
  const perks = resolvePerks(seats, wildcardCopy);
  const baseBpm = chart.verses[0]?.bpm ?? plan.bpm;
  return {
    index,
    startBeat: verseStartBeat(index),
    modifier,
    style: plan.style ?? stage?.style ?? 'samba',
    transpose: plan.transpose ?? stage?.transpose ?? 0,
    minor: plan.minor ?? stage?.minor ?? false,
    direction: 1,
    d20Roll,
    d20Pick: pickedByD20,
    d20Kind: plan.d20,
    moves,
    level,
    variants,
    bossFoul: plan.bossFoul,
    wildcardCopy,
    bpm: index === 0 ? bpm : Math.round(softenBpm(bpm, baseBpm, perks.tempoSoftenFactor) * 100) / 100,
    change: plan.change,
    perks,
    dim: plan.dim ?? false,
  };
}

/** Extends the tempo map through verse `v`, which needs to know the next verse's tempo. */
function appendTempo(chart: Chart, verse: ResolvedVerse, next: ResolvedVerse | null): void {
  const start = verse.startBeat;
  const end = start + VERSE_BEATS;
  const bpm = verse.bpm;
  const push = (from: number, to: number, a: number, b: number) => {
    if (to > from) chart.tempo.append({ startBeat: from, endBeat: to, startBpm: a, endBpm: b });
  };
  if (verse.index === 0) push(0, start, bpm, bpm);
  if (!next || next.bpm === bpm) {
    push(start, end, bpm, bpm);
    return;
  }
  if (next.change === 'ramp') {
    push(start, start + RAMP_FROM, bpm, bpm);
    push(start + RAMP_FROM, start + SHIFT_AT, bpm, next.bpm);
  } else {
    push(start, start + SHIFT_AT, bpm, bpm);
  }
  push(start + SHIFT_AT, end, next.bpm, next.bpm);
}

function addVerseContent(chart: Chart, verse: ResolvedVerse, next: ResolvedVerse | null): void {
  const start = verse.startBeat;
  const stage = chart.options.stage;
  let direction: PassDirection = verse.modifier === 'reverse' ? -1 : 1;
  if (stage?.flipAfterZa) direction = chart.direction;
  verse.direction = direction;

  if (verse.d20Kind === 'opener' && verse.d20Roll !== undefined && verse.d20Pick) {
    chart.cues.push({
      type: 'd20_roll',
      beat: Math.min(OPENER_ROLL_BEAT, start),
      roll: verse.d20Roll,
      outcome: null,
      pick: verse.d20Pick,
    });
  }

  let opener = -1;
  for (const step of verseActions(verse.moves, verse.level, verse.variants)) {
    const beat = start + step.beat;
    const announce: MoveId | undefined = step.move ?? (step.glitch ? 'glitch' : undefined);
    if (announce && !chart.introduced.has(announce)) {
      chart.introduced.add(announce);
      chart.cues.push({ type: 'new_move', beat: Math.max(0, beat - NEW_MOVE_LEAD), move: announce });
    }
    // Only direction inputs flip, so the Reverse warning leads the first flipped pass (or Freeze).
    if (step.action === 'pass' || step.action === 'feint_fwd' || step.action === 'freeze') {
      if (direction !== chart.lastDirection) {
        chart.cues.push({
          type: 'reverse_warning',
          beat: beat - verse.perks.reverseWarningBeats,
          flipBeat: beat,
        });
        chart.lastDirection = direction;
      }
    }
    const id = chart.events.length;
    const closes = step.action === 'sip_release' || step.action === 'thaw';
    chart.events.push({
      id,
      beat,
      timeSec: chart.tempo.beatToSec(beat),
      action: step.action,
      direction,
      expectedInput: expectedInputFor(step.action, direction),
      lyric: step.lyric,
      isEmphasis: step.emphasis === true,
      verse: verse.index,
      judged: null,
      ...(step.move ? { move: step.move } : {}),
      ...(step.glitch ? { glitch: true } : {}),
      ...(step.trap ? { trap: true } : {}),
      ...(closes && opener >= 0 ? { pairId: opener } : {}),
    });
    if (step.action === 'sip' || step.action === 'freeze') opener = id;
    if (stage?.flipAfterZa && ZA_BEATS.includes(step.beat)) direction = direction === 1 ? -1 : 1;
  }
  chart.direction = stage?.flipAfterZa ? direction : 1;

  for (const note of MELODY) {
    if (!note.syllable) continue;
    chart.lyrics.push({
      beat: start + note.beat,
      duration: note.duration,
      text: note.syllable,
      verse: verse.index,
      wordStart: note.wordStart,
    });
  }

  chart.cues.push({ type: 'verse_start', beat: start, verse: verse.index });
  if (next) {
    const shiftBeat = start + (next.change === 'ramp' ? RAMP_FROM : SHIFT_AT);
    if (next.bossFoul) {
      chart.cues.push({ type: 'boss_foul', beat: shiftBeat - BOSS_FOUL_WARNING_BEATS, foul: next.bossFoul });
    }
    if (next.d20Kind === 'chorus' && next.d20Roll !== undefined && next.d20Pick) {
      chart.cues.push({
        type: 'd20_roll',
        beat: start + 34,
        roll: next.d20Roll,
        outcome: tavernOutcome(next.d20Roll),
        pick: next.d20Pick,
      });
    }
    if (next.bpm !== verse.bpm) {
      chart.cues.push({ type: 'tempo_warning', beat: shiftBeat - 1, fromBpm: verse.bpm, toBpm: next.bpm });
    }
  }
}

function sortCues(chart: Chart): void {
  chart.cues.sort((a, b) => a.beat - b.beat);
}

/** Builds verses until `count` exist (Endless keeps calling this as the circle goes on). */
export function extendChart(chart: Chart, count: number): void {
  while (chart.verses.length < count) {
    const index = chart.verses.length;
    const plan = planFor(chart, index);
    if (!plan) break;
    // The first verse is resolved on its own so the opening BPM (Bia's anchor) is known.
    const verse = chart.pending ?? resolveVerse(chart, index, plan);
    chart.verses.push(verse);
    const nextPlan = planFor(chart, index + 1);
    const next = nextPlan ? resolveVerse(chart, index + 1, nextPlan) : null;
    chart.pending = next;
    appendTempo(chart, verse, next);
    addVerseContent(chart, verse, next);
    chart.endBeat = next ? next.startBeat : verse.startBeat + VERSE_BEATS - 2;
  }
  sortCues(chart);
}

export function buildChart(options: ChartOptions): Chart {
  const chart: Chart = {
    options,
    endless: options.stage === null,
    tempo: new TempoMap([]),
    verses: [],
    events: [],
    lyrics: [],
    cues: [],
    baseBpm: 0,
    endBeat: 0,
    direction: 1,
    lastDirection: 1,
    pending: null,
    introduced: new Set(),
  };
  for (let count = 0; count < COUNT_IN_CLICKS; count++)
    chart.cues.push({ type: 'count', beat: count, count: count + 1 });
  extendChart(chart, options.stage ? options.stage.verses.length : 2);
  chart.baseBpm = chart.verses[0]?.bpm ?? 100;
  return chart;
}

/** Pass/feint events only: what moves a ball around the table. */
export function isPassLike(action: BeatAction): boolean {
  return (
    action === 'pass' ||
    action === 'feint_fwd' ||
    action === 'feint_back' ||
    action === 'freeze' ||
    action === 'thaw'
  );
}
