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

/** League goal: collect this many colour balls to clear a stage. */
export const COLOURS_TO_CLEAR = 3;
/**
 * The charge meter's base threshold, as a share of the stage's flat points (every beat Perfect, no
 * multipliers). Tuned so clean play fills it about 5–6 times over a 2-verse stage and ~75% play about 4.
 */
export const COLOUR_METER_SHARE = 0.125;
/** Every lost colour ball cuts the next threshold by this share of the base... */
export const COLOUR_LOST_CUT = 0.15;
/** ...down to this share of the base. */
export const COLOUR_THRESHOLD_FLOOR = 0.5;
/** A colour ball only spawns if it can land in the player's hands this many beats before the song ends. */
export const COLOUR_MIN_HANDS_BEATS = 1;
/** An A (collect) press with no colour ball in your hands locks collecting for this many beats. */
export const COLLECT_FUMBLE_LOCK_BEATS = 1;
/** Beats South turns to the camera holding up a colour ball it just collected (front `cheer`). */
export const COLLECT_SHOW_BEATS = 1;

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
  2: { x: 240, y: 106 },
  3: { x: 148, y: 156 },
};
/**
 * Where each seated Josista is drawn: the cell's seat line (`SEAT_Y`) lands on (x, y) and the 256-px character
 * cell is drawn `size` px wide. North uses the front view, a little smaller, sitting behind the table: below
 * `NORTH_TUCK_Y` the tabletop hides its bench and legs, so only its hands reach over the far rim to its circle;
 * East / West the side view, hands reaching onto the table next to their landing circle; South the back view, its head below its landing circle and hands either
 * side of it (the body runs under the karaoke strip), drawn `SOUTH_BACK_DROP` lower than its front view.
 */
/** South's back view sits this much lower than its front view, so its head clears the landing circle. */
export const SOUTH_BACK_DROP = 8;
/** North's sprite tucks behind the tabletop below this line (just inside the far rim, under its hands). */
export const NORTH_TUCK_Y = 104;
export const SEAT_ANCHORS: Record<SeatIndex, { x: number; y: number; size: number }> = {
  0: { x: 240, y: 290, size: 128 },
  1: { x: 386, y: 196, size: 136 },
  2: { x: 240, y: 112, size: 104 },
  3: { x: 94, y: 196, size: 136 },
};
