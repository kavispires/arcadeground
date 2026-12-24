import type { SeatIndex } from './types';

/** Timing windows in milliseconds (Perfect is widened by Flaviane's Steady Caffeine). */
export const PERFECT_WINDOW_MS = 45;
export const GOOD_WINDOW_MS = 100;
/** The player's audio-offset calibration range. */
export const CALIBRATION_LIMIT_MS = 150;

/** Accuracy needed per grade (Perfect needs zero misses). */
export const GRADE_SUPERB = 0.9;
export const GRADE_OK = 0.7;

export const POINTS_PERFECT = 100;
export const POINTS_GOOD = 50;

/** 1 - 2 - 3 - GO! clacks before the first verse. */
export const COUNT_IN_CLICKS = 4;
/** The count-in plus the "Os es-" pickup beat, so the song's first downbeat lands after it. */
export const COUNT_IN_BEATS = COUNT_IN_CLICKS + 1;
/**
 * One verse: 42 sung beats (2/4 bars, both halves repeated) plus a 4-beat instrumental turnaround
 * where tempo shifts and fouls land; the next verse's pickup sits in its last beat.
 */
export const VERSE_BEATS = 46;
export const DEFAULT_BPM = 100;

/** Endless Circle ends on this many misses. */
export const ENDLESS_MISSES = 3;
export const ENDLESS_MIN_BPM = 80;
export const ENDLESS_MAX_BPM = 165;

/** Base neon warning before a Reverse flip; AStephanie adds to it. */
export const BASE_REVERSE_WARNING_BEATS = 2;
/** Beats of warning before a Grand Final foul. */
export const BOSS_FOUL_WARNING_BEATS = 2;

/** Ball travel before landing on its beat (capped by the gap to the previous action). */
export const PASS_TRAVEL_BEATS = 0.5;
export const LIFT_HEIGHT = 18;
/** How far along the arc a feint reaches before yanking back. */
export const FEINT_REACH = 0.45;

/** Logical canvas (16:9). */
export const CANVAS_WIDTH = 480;
export const CANVAS_HEIGHT = 270;

/** The regulation table and its four painted landing circles. */
export const TABLE = { x: 240, y: 156, rx: 128, ry: 64 } as const;
export const LANDING_CIRCLES: Record<SeatIndex, { x: number; y: number }> = {
  0: { x: 240, y: 198 },
  1: { x: 332, y: 156 },
  2: { x: 240, y: 116 },
  3: { x: 148, y: 156 },
};
/** Where each seated Josista is drawn (feet/seat anchor). */
export const SEAT_ANCHORS: Record<SeatIndex, { x: number; y: number; scale: number }> = {
  0: { x: 240, y: 272, scale: 0.62 },
  1: { x: 410, y: 186, scale: 0.5 },
  2: { x: 240, y: 104, scale: 0.44 },
  3: { x: 70, y: 186, scale: 0.5 },
};
