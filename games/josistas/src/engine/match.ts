import { buildChart, type Chart, extendChart, isPassLike } from './chartBuilder';
import { ENDLESS_MISSES, GRADE_OK, GRADE_SUPERB } from './constants';
import { createJudgeState, type JudgeState, judgeInput, judgeRelease, judgeTimeouts } from './judge';
import { mulberry32, type Rng } from './prng';
import type { Fumble } from './simulation';
import type { StageDef } from './stages';
import type {
  ActivePerks,
  GameEvent,
  GameMode,
  InputDir,
  MatchResult,
  SeatOccupant,
  StageGrade,
} from './types';

/**
 * A match in progress. Pure state driven by the song clock: the UI feeds `songSec` (AudioContext time
 * minus the calibration offset) into `advanceMatch` every frame and directional presses into `inputMatch`.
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
  };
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

export function inputMatch(match: Match, input: InputDir, songSec = match.songSec): void {
  if (match.finished) return;
  push(match, judgeInput(match.chart, match.judge, input, songSec, match.rng));
  checkEnd(match);
}

/** Letting go of a direction (only a Sip's end beat cares). */
export function releaseMatch(match: Match, input: InputDir, songSec = match.songSec): void {
  if (match.finished) return;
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

export function matchResult(match: Match): MatchResult {
  const { judge, chart } = match;
  const judged = chart.events.filter((e) => e.judged !== null).length;
  const total = chart.endless ? Math.max(1, judged) : chart.events.length;
  const accuracy = (judge.perfects + judge.goods) / total;
  let grade = chart.endless ? 'try_again' : gradeFor(accuracy, judge.misses);
  if (match.cheated && grade === 'try_again') grade = 'ok';
  return {
    mode: match.mode,
    stageId: match.stage?.id ?? null,
    grade,
    goldRibbon: grade === 'perfect' && judge.goods === 0,
    cleared: !chart.endless && grade !== 'try_again',
    accuracy,
    perfects: judge.perfects,
    goods: judge.goods,
    misses: judge.misses,
    score: judge.score,
    bestStreak: judge.bestStreak,
    bestBpm: match.bestBpm,
    cheated: match.cheated,
  };
}

/** Hands the UI everything that happened since the last call (judgments, cues, fumbles, the end). */
export function drainEvents(match: Match): GameEvent[] {
  const events = match.pending;
  match.pending = [];
  return events;
}

/**
 * The XYBAXYBA cheat: every remaining beat lands Perfect and the League stage ends through the normal
 * results flow. Endless Circle has nothing to win, so it refuses.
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
  match.cheated = true;
  match.fumble = null;
  finish(match);
  return true;
}

/** Boss Composure: empties exactly when the National Team reaches the 70% hit threshold. */
export function bossComposure(match: Match): number {
  const hits = match.judge.perfects + match.judge.goods;
  return Math.max(0, 1 - hits / (GRADE_OK * match.chart.events.length));
}

/** Seconds of song time at a beat (for the UI and scheduler). */
export function beatToSec(match: Match, beat: number): number {
  return match.chart.tempo.beatToSec(beat);
}
