import type { Chart } from './chartBuilder';
import { FEINT_REACH, LANDING_CIRCLES, LIFT_HEIGHT, PASS_TRAVEL_BEATS } from './constants';
import type { BallState, BeatEvent, PassDirection, SeatIndex, SeatOccupant, SeatPose } from './types';

/** A fumble the table is recovering from: the balls scatter until `recoverBeat`, then snap back. */
export interface Fumble {
  beat: number;
  recoverBeat: number;
  /** Direction of the pass that went wrong (the incoming ball comes from the opposite neighbour). */
  direction: PassDirection;
  passLike: boolean;
}

const SQUASH_BEATS = 0.15;
/** Slam landings squash harder and longer. */
const HEAVY_SQUASH_BEATS = 0.35;
const ARC_HEIGHT = 14;
/** Across: the high lob over the middle of the table. */
const ACROSS_ARC = ARC_HEIGHT * 2.2;
/** Sip: the ball is raised up to the mouth. */
const SIP_HEIGHT = 26;
/** Slam from the table: a quick hop before slamming down. */
const SLAM_HOP = 16;

const mod4 = (n: number) => (((n % 4) + 4) % 4) as SeatIndex;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** How long the ball travels into `events[i]` (half a beat, shorter when the previous action is closer). */
function travelFor(events: readonly BeatEvent[], i: number): number {
  const previous = events[i - 1];
  return previous ? Math.min(PASS_TRAVEL_BEATS, events[i].beat - previous.beat) : PASS_TRAVEL_BEATS;
}

interface TableMotion {
  /** Signed passes completed (every ball has moved this many seats counter-clockwise). */
  passes: number;
  /** Fraction of the way toward the neighbour (feints and passes in flight), signed by direction. */
  offset: number;
  /** Extra arc height for a pass in flight. */
  arc: number;
  z: number;
  /** Beats since the last landing (squash). */
  sinceLanding: number;
  /** The last landing was a Slam. */
  heavy: boolean;
  wobble: boolean;
  /** Across in flight: 0..1 of the way to the seat straight across, signed by direction (0 = none). */
  across: number;
  frozen: boolean;
  sipping: boolean;
  /** Trap: how far a teammate lunges at the player's seat (0..FEINT_REACH) and from which side. */
  trap: number;
  trapDirection: PassDirection;
}

/** Where the whole table's motion stands at `beat` (every seat moves in unison). */
export function tableMotion(chart: Chart, beat: number): TableMotion {
  const events = chart.events;
  let passes = 0;
  let offset = 0;
  let z = 0;
  let arc = 0;
  let lastLanding = Number.NEGATIVE_INFINITY;
  let heavy = false;
  let wobble = false;
  let across = 0;
  let frozen = false;
  let sipping = false;
  let trap = 0;
  let trapDirection: PassDirection = 1;
  const land = (at: number, isHeavy = false) => {
    lastLanding = at;
    heavy = isHeavy;
  };
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    const travel = travelFor(events, i);
    const from = event.beat - travel;
    if (beat < from) break;
    const t = beat >= event.beat ? 1 : easeInOut((beat - from) / travel);
    const dir = event.direction;
    switch (event.action) {
      case 'pass': {
        const start = offset;
        if (t >= 1) {
          passes += dir;
          offset = 0;
          land(event.beat);
        } else {
          offset = start + (dir - start) * t;
          arc = Math.sin(Math.PI * t) * ARC_HEIGHT;
        }
        break;
      }
      case 'feint_fwd':
        offset = dir * FEINT_REACH * t;
        break;
      case 'feint_back':
        offset = dir * FEINT_REACH * (1 - t);
        break;
      case 'lift':
        z = LIFT_HEIGHT * t;
        break;
      case 'drop':
        z = LIFT_HEIGHT * (1 - t * t);
        if (t >= 1) land(event.beat);
        break;
      case 'across':
        if (t >= 1) {
          passes += 2 * dir;
          land(event.beat);
        } else {
          across = dir * t;
          arc = Math.sin(Math.PI * t) * ACROSS_ARC;
        }
        break;
      case 'freeze': {
        // Half the arc, then the ball hangs at the top until the thaw.
        const u = 0.5 * t;
        offset = dir * u;
        arc = Math.sin(Math.PI * u) * ARC_HEIGHT;
        frozen = t >= 1;
        break;
      }
      case 'thaw': {
        const u = 0.5 + 0.5 * t;
        frozen = false;
        if (t >= 1) {
          passes += dir;
          offset = 0;
          land(event.beat);
        } else {
          offset = dir * u;
          arc = Math.sin(Math.PI * u) * ARC_HEIGHT;
        }
        break;
      }
      case 'sip':
        z = SIP_HEIGHT * t;
        sipping = t >= 1;
        break;
      case 'sip_release':
        sipping = false;
        z = SIP_HEIGHT * (1 - t * t);
        if (t >= 1) land(event.beat);
        break;
      case 'slam': {
        const top = z;
        z = top > 1 ? top * (1 - t * t) : Math.sin(Math.PI * t) * SLAM_HOP;
        if (t >= 1) {
          z = 0;
          land(event.beat, true);
        }
        break;
      }
      case 'hold':
        wobble = beat <= event.beat + 0.5;
        if (event.trap && Math.abs(beat - event.beat) < 0.5) {
          trap = FEINT_REACH * Math.sin(Math.PI * (beat - event.beat + 0.5));
          trapDirection = dir;
        }
        break;
    }
    if (t < 1) break;
    // A frozen ball keeps hanging at the top of its arc until the thaw.
    arc = frozen ? ARC_HEIGHT : 0;
  }
  return {
    passes,
    offset,
    arc,
    z,
    sinceLanding: beat - lastLanding,
    heavy,
    wobble,
    across,
    frozen,
    sipping,
    trap,
    trapDirection,
  };
}

/** Straight over the middle of the table toward the seat across. */
function lerpAcross(seat: SeatIndex, fraction: number): { x: number; y: number } {
  const a = LANDING_CIRCLES[seat];
  const b = LANDING_CIRCLES[mod4(seat + 2)];
  const f = Math.abs(fraction);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

function lerpSeat(seat: SeatIndex, offset: number): { x: number; y: number } {
  const a = LANDING_CIRCLES[seat];
  if (offset === 0) return { x: a.x, y: a.y };
  const b = LANDING_CIRCLES[mod4(seat + Math.sign(offset))];
  const f = Math.abs(offset);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

/**
 * The four balls at `beat`. Ball `i` starts on seat `i` in its owner's skin and its logical seat is
 * always `(i + signed passes) mod 4`, so after a fumble everything snaps back exactly to the chart.
 */
export function ballStates(
  chart: Chart,
  beat: number,
  skins: readonly SeatOccupant[],
  fumble: Fumble | null,
): BallState[] {
  const motion = tableMotion(chart, beat);
  const squashBeats = motion.heavy ? HEAVY_SQUASH_BEATS : SQUASH_BEATS;
  const squashDepth = motion.heavy ? 0.45 : 0.25;
  const squash = motion.sinceLanding < squashBeats ? 1 - motion.sinceLanding / squashBeats : 0;
  // Trap: the teammate who would feed the player lunges at seat 0 and pulls back.
  const faker = motion.trap > 0 ? mod4(-motion.trapDirection) : null;
  const balls: BallState[] = [0, 1, 2, 3].map((i) => {
    const seat = mod4(i + motion.passes);
    const point =
      motion.across !== 0
        ? lerpAcross(seat, motion.across)
        : seat === faker
          ? lerpSeat(seat, motion.trapDirection * motion.trap)
          : lerpSeat(seat, motion.offset);
    const wobble = motion.wobble ? Math.sin(beat * Math.PI * 8 + i) * 0.8 : 0;
    return {
      id: i,
      skin: skins[i] ?? 'rookie',
      seat,
      x: point.x + wobble,
      y: point.y,
      z: motion.z + motion.arc,
      scaleX: 1 + squashDepth * squash,
      scaleY: 1 - squashDepth * squash,
      fumbled: false,
      frozen: motion.frozen,
      sipping: motion.sipping,
    };
  });
  if (fumble && beat >= fumble.beat - PASS_TRAVEL_BEATS && beat < fumble.recoverBeat) {
    applyFumble(chart, balls, beat, fumble);
  }
  return balls;
}

/** The player's ball stays put, the incoming ball bonks into it, and both scatter toward the floor. */
function applyFumble(chart: Chart, balls: BallState[], beat: number, fumble: Fumble): void {
  const before = tableMotion(chart, fumble.beat - PASS_TRAVEL_BEATS - 1e-6).passes;
  const mine = balls[mod4(-before)];
  const incoming = fumble.passLike ? balls[mod4(-fumble.direction - before)] : null;
  const home = LANDING_CIRCLES[0];
  if (beat < fumble.beat) {
    mine.x = home.x;
    mine.y = home.y;
    mine.z = 0;
    return;
  }
  const t = Math.min(1, (beat - fumble.beat) / Math.max(0.25, fumble.recoverBeat - fumble.beat));
  const scatter = (ball: BallState, side: number) => {
    ball.fumbled = true;
    ball.x = home.x + side * 34 * t;
    ball.y = home.y + 22 * t;
    ball.z = Math.max(0, Math.sin(Math.PI * Math.min(1, t * 1.6)) * 12);
    ball.scaleX = 1;
    ball.scaleY = 1;
  };
  scatter(mine, -fumble.direction);
  if (incoming) scatter(incoming, fumble.direction);
}

/** Which pose a seated Josista shows at `beat` (everyone passes in unison; seat 0 also reacts). */
export function seatPose(chart: Chart, beat: number, seat: SeatIndex, fumble: Fumble | null): SeatPose {
  if (seat === 0 && fumble && beat >= fumble.beat && beat < fumble.recoverBeat) return 'oops';
  const events = chart.events;
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    if (event.beat - travelFor(events, i) > beat) break;
    const next = events[i + 1];
    if (next && next.beat - travelFor(events, i + 1) <= beat) continue;
    const since = beat - event.beat;
    switch (event.action) {
      case 'pass':
        if (event.isEmphasis && since >= 0 && since < 0.6) return 'cheer';
        if (since < 0.2) return event.direction === 1 ? 'pass_right' : 'pass_left';
        break;
      case 'feint_fwd':
        return event.direction === 1 ? 'pass_right' : 'pass_left';
      case 'feint_back':
        if (since < 0.2) return event.direction === 1 ? 'pass_left' : 'pass_right';
        break;
      case 'lift':
        return 'lift';
      case 'drop':
        if (since < 0.25) return 'lift';
        break;
      case 'hold':
        if (event.trap && seat === mod4(-event.direction) && Math.abs(since) < 0.5) {
          return event.direction === 1 ? 'pass_right' : 'pass_left';
        }
        if (since < 0.6) return 'hands_up';
        break;
      case 'sip':
        return 'lift';
      case 'sip_release':
        if (since < 0) return 'lift';
        break;
      case 'across':
        return since < 0 ? 'lift' : since < 0.4 ? 'hands_up' : Math.floor(beat) % 2 === 0 ? 'bob_1' : 'bob_2';
      case 'freeze':
        if (since < 0.2) return event.direction === 1 ? 'pass_right' : 'pass_left';
        return 'hands_up';
      case 'thaw':
        if (since < 0.2) return event.direction === 1 ? 'pass_right' : 'pass_left';
        break;
      case 'slam':
        if (event.isEmphasis && since >= 0 && since < 0.6) return 'cheer';
        if (since < 0.25) return 'lift';
        break;
    }
    break;
  }
  return Math.floor(beat) % 2 === 0 ? 'bob_1' : 'bob_2';
}
