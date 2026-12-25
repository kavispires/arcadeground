import { buildChart, type Chart, extendChart, isPassLike } from './chartBuilder';
import {
  type ColourState,
  chargeMeter,
  createColourState,
  grantColours,
  isComplete,
  pressCollect,
  updateColours,
} from './colours';
import { COLLECT_SHOW_BEATS, COLOURS_TO_CLEAR, ENDLESS_MISSES, GRADE_OK, GRADE_SUPERB } from './constants';
import { createJudgeState, type JudgeState, judgeInput, judgeRelease, judgeTimeouts } from './judge';
import { COLLECT_BUTTON } from './moves';
import { mulberry32, type Rng } from './prng';
import { type Fumble, seatPose } from './simulation';
import type { StageDef } from './stages';
import type {
  ActivePerks,
  BallColour,
  GameEvent,
  GameMode,
  MatchResult,
  PlayerInput,
  SeatIndex,
  SeatOccupant,
  SeatPose,
  StageGrade,
} from './types';

/**
 * A match in progress. Pure state driven by the song clock: the UI feeds `songSec` (AudioContext time
 * minus the calibration offset) into `advanceMatch` every frame and presses into `inputMatch`.
 */
export interface Match {
  mode: GameMode;
  stage: StageDef | null;
  seats: SeatOccupant[];
  chart: Chart;
  judge: JudgeState;
  rng: Rng;
  songSec: number;
  beat: number;
  fumble: Fumble | null;
  cueCursor: number;
  pending: GameEvent[];
  finished: boolean;
  result: MatchResult | null;
  cheated: boolean;
  /** Endless: highest BPM of a verse fully survived. */
  bestBpm: number;
  /** Endless: verses whose BPM has been banked. */
  versesBanked: number;
  /** League: the colour-ball goal (null in Endless). */
  colours: ColourState | null;
  /** The last colour ball collected, and when (South holds it up for `COLLECT_SHOW_BEATS`). */
  lastCollect: { beat: number; colour: BallColour } | null;
}

export interface MatchOptions {
  stage: StageDef | null;
  seats: readonly SeatOccupant[];
  seed?: number | string;
}

export function createMatch({ stage, seats, seed = Date.now() }: MatchOptions): Match {
  const chart = buildChart({ stage, seats, seed });
  return {
    mode: stage ? 'league' : 'endless',
    stage,
    seats: [...seats],
    chart,
    judge: createJudgeState(),
    rng: mulberry32(`${seed}:d20`),
    songSec: chart.tempo.beatToSec(0),
    beat: 0,
    fumble: null,
    cueCursor: 0,
    pending: [],
    finished: false,
    result: null,
    cheated: false,
    bestBpm: 0,
    versesBanked: 0,
    colours: stage ? createColourState(chart, stage.id) : null,
    lastCollect: null,
  };
}

/** The colour ball South is holding up right now (just collected), or null. */
export function collectShowing(match: Match, beat = match.beat): BallColour | null {
  const shown = match.lastCollect;
  return shown && beat >= shown.beat && beat < shown.beat + COLLECT_SHOW_BEATS ? shown.colour : null;
}

/**
 * The pose a seat shows: everyone cheers once the match is cleared; South's `oops` (fumble) beats its `cheer`
 * while holding up a colour ball it just collected, which beats the table's own pose.
 */
export function displayPose(match: Match, seat: SeatIndex, beat = match.beat): SeatPose {
  if (match.finished && match.result?.cleared) return 'cheer';
  const fumble = seat === 0 ? match.fumble : null;
  const pose = seatPose(match.chart, beat, seat, fumble);
  if (seat === 0 && pose !== 'oops' && collectShowing(match, beat)) return 'cheer';
  return pose;
}

/** Perks in force on the current verse (the Wildcard may change them verse to verse). */
export function currentPerks(match: Match): ActivePerks {
  const verse = currentVerseIndex(match);
  return match.chart.verses[verse].perks;
}

export function currentVerseIndex(match: Match): number {
  const { verses } = match.chart;
  let index = 0;
  for (let i = 0; i < verses.length; i++) if (verses[i].startBeat - 4 <= match.beat) index = i;
  return index;
}

function push(match: Match, events: GameEvent[]): void {
  for (const event of events) {
    if (event.type === 'judged' && match.colours) {
      match.pending.push(event);
      push(match, chargeMeter(match.colours, event.points, match.beat));
      continue;
    }
    if (event.type === 'colour_collected') match.lastCollect = { beat: event.beat, colour: event.colour };
    if (event.type === 'fumble') {
      const source = match.chart.events.find((e) => e.beat === event.beat);
      match.fumble = {
        beat: event.beat,
        recoverBeat: event.recoverBeat,
        direction: source?.direction ?? 1,
        passLike: source ? isPassLike(source.action) : false,
      };
    }
    match.pending.push(event);
  }
}

export function inputMatch(match: Match, input: PlayerInput, songSec = match.songSec): void {
  if (match.finished) return;
  // A only collects colour balls: it never judges (or misses) a beat.
  if (input === COLLECT_BUTTON) {
    collectMatch(match, songSec);
    return;
  }
  push(match, judgeInput(match.chart, match.judge, input, songSec, match.rng));
  checkEnd(match);
}

function collectMatch(match: Match, songSec: number): void {
  const { colours, chart } = match;
  if (!colours) return;
  const beat = chart.tempo.secToBeat(songSec);
  const blocks = { used: match.judge.holdBlocksUsed };
  push(match, pressCollect(colours, chart, beat, currentPerks(match), blocks));
  match.judge.holdBlocksUsed = blocks.used;
}

/** Letting go of an input (only a Sip's end beat cares, on X). */
export function releaseMatch(match: Match, input: PlayerInput, songSec = match.songSec): void {
  if (match.finished || input === COLLECT_BUTTON) return;
  push(match, judgeRelease(match.chart, match.judge, input, songSec, match.rng));
  checkEnd(match);
}

export function advanceMatch(match: Match, songSec: number): void {
  if (match.finished) return;
  match.songSec = songSec;
  match.beat = match.chart.tempo.secToBeat(songSec);
  const { chart } = match;
  if (chart.endless) {
    const last = chart.verses[chart.verses.length - 1];
    if (match.beat > last.startBeat - 8) extendChart(chart, chart.verses.length + 1);
  }
  push(match, judgeTimeouts(chart, match.judge, songSec, match.rng));
  if (match.colours) push(match, updateColours(match.colours, chart, match.beat, currentPerks(match)));
  while (match.cueCursor < chart.cues.length && chart.cues[match.cueCursor].beat <= match.beat) {
    push(match, [{ type: 'cue', cue: chart.cues[match.cueCursor] }]);
    match.cueCursor += 1;
  }
  if (match.fumble && match.beat >= match.fumble.recoverBeat) match.fumble = null;
  if (chart.endless) bankEndlessVerses(match);
  checkEnd(match);
}

/** Endless: a verse counts as survived once its last beat is judged with the circle still going. */
function bankEndlessVerses(match: Match): void {
  const { chart } = match;
  while (match.versesBanked < chart.verses.length) {
    const verse = chart.verses[match.versesBanked];
    const last = chart.events.filter((e) => e.verse === verse.index).at(-1);
    if (!last || last.judged === null) break;
    match.bestBpm = Math.max(match.bestBpm, verse.bpm);
    match.versesBanked += 1;
  }
}

function checkEnd(match: Match): void {
  if (match.finished) return;
  const { chart, judge } = match;
  const over = chart.endless
    ? judge.misses >= ENDLESS_MISSES
    : match.beat >= chart.endBeat && chart.events.every((e) => e.judged !== null);
  if (over) finish(match);
}

function finish(match: Match): void {
  match.finished = true;
  match.result = matchResult(match);
  match.pending.push({ type: 'match_end', result: match.result });
}

export function gradeFor(accuracy: number, misses: number): StageGrade {
  if (misses === 0) return 'perfect';
  if (accuracy >= GRADE_SUPERB) return 'superb';
  if (accuracy >= GRADE_OK) return 'ok';
  return 'try_again';
}

/**
 * League stages clear on their 3 colours; the grade still comes from accuracy (at least OK once cleared).
 * Without the colours it is Try again whatever the accuracy.
 */
export function matchResult(match: Match): MatchResult {
  const { judge, chart, colours } = match;
  const judged = chart.endless ? chart.events.filter((e) => e.judged !== null).length : 0;
  // Collect beats spent collecting are excused: out of the totals.
  const excused = chart.events.filter((e) => e.judged === 'excused').length;
  const total = chart.endless ? Math.max(1, judged) : Math.max(1, chart.events.length - excused);
  const accuracy = (judge.perfects + judge.goods) / total;
  const cleared = !!colours && isComplete(colours);
  const byAccuracy = gradeFor(accuracy, judge.misses);
  const grade: StageGrade = !cleared ? 'try_again' : byAccuracy === 'try_again' ? 'ok' : byAccuracy;
  return {
    mode: match.mode,
    stageId: match.stage?.id ?? null,
    grade,
    goldRibbon: grade === 'perfect' && judge.goods === 0,
    cleared,
    accuracy,
    perfects: judge.perfects,
    goods: judge.goods,
    misses: judge.misses,
    score: judge.score,
    bestStreak: judge.bestStreak,
    bestBpm: match.bestBpm,
    cheated: match.cheated,
    targetColours: colours ? [...colours.targets] : [],
    colours: colours ? [...colours.collected] : [],
  };
}

/** Hands the UI everything that happened since the last call (judgments, cues, fumbles, the end). */
export function drainEvents(match: Match): GameEvent[] {
  const events = match.pending;
  match.pending = [];
  return events;
}

/**
 * The debug SKIP / LB RB LB RB cheat: every remaining beat lands Perfect and the League stage ends
 * through the normal results flow. Endless Circle has nothing to win, so it refuses.
 */
export function cheatWin(match: Match): boolean {
  if (match.mode === 'endless' || match.finished) return false;
  const { chart, judge } = match;
  for (const event of chart.events) {
    if (event.judged !== null) continue;
    event.judged = 'perfect';
    judge.perfects += 1;
    judge.streak += 1;
    judge.bestStreak = Math.max(judge.bestStreak, judge.streak);
    judge.score += 100;
    judge.hype = Math.min(1, judge.hype + 0.03);
  }
  judge.cursor = chart.events.length;
  if (match.colours) grantColours(match.colours, chart);
  match.cheated = true;
  match.fumble = null;
  finish(match);
  return true;
}

/** Boss Composure: each colour collected knocks a third off; it empties when the Final is won. */
export function bossComposure(match: Match): number {
  const collected = match.colours?.collected.length ?? 0;
  return Math.max(0, 1 - collected / COLOURS_TO_CLEAR);
}

/** Seconds of song time at a beat (for the UI and scheduler). */
export function beatToSec(match: Match, beat: number): number {
  return match.chart.tempo.beatToSec(beat);
}
