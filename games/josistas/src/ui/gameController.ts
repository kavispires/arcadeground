import { CheatCode } from '@shared/cheat';
import { connectedGamepad, PAD_START, padDirections, padPressed } from '@shared/gamepad';
import { LEAD_IN_SEC } from '../audio/soundEngine';
import {
  advanceMatch,
  cheatWin,
  createMatch,
  drainEvents,
  inputMatch,
  type Match,
  releaseMatch,
} from '../engine/match';
import type { StageDef } from '../engine/stages';
import type { GameEvent, InputDir, SeatOccupant } from '../engine/types';

const KEY_DIRS: Record<string, InputDir> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};
const PAUSE_KEYS = new Set(['KeyP', 'Escape', 'Enter']);
const DIRS: InputDir[] = ['up', 'down', 'left', 'right'];
/** Swipes shorter than this (CSS px) don't count (spec §11.7). */
export const SWIPE_THRESHOLD_PX = 24;

export function keyDirection(code: string): InputDir | undefined {
  return KEY_DIRS[code];
}

export function isPauseKey(code: string): boolean {
  return PAUSE_KEYS.has(code);
}

/** The dominant direction of a drag, or null while it is still under the threshold. */
export function swipeDirection(dx: number, dy: number, threshold = SWIPE_THRESHOLD_PX): InputDir | null {
  if (Math.hypot(dx, dy) < threshold) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** Where the song clock comes from: the AudioContext, or a pausable wall clock when there is none. */
export interface SongClock {
  /** Seconds since song beat 0 (before the calibration offset), or null without audio. */
  songTime(): number | null;
}

export interface Session {
  id: number;
  stage: StageDef | null;
  seats: SeatOccupant[];
  seed: string;
}

/**
 * Owns one match: the pure engine state, the song clock (AudioContext time when available, a pausable
 * `performance.now` clock otherwise), calibration, keyboard / pad / touch presses and pause. Presses are
 * judged at the moment they happen, not on the next frame.
 */
export class GameController {
  readonly match: Match;
  paused = false;
  /** Called when the player asks to pause or resume (key, Start); the app owns the pause UI. */
  onPauseToggle: (() => void) | null = null;
  private offsetSec: number;
  private clock: SongClock | null = null;
  private wallStart = 0;
  private wallPausedAt: number | null = null;
  private heldKeys = new Set<InputDir>();
  private padHeld = new Set<InputDir>();
  private padStartHeld = false;
  private suppressedPad = false;
  private cheat: CheatCode | null;

  constructor(
    session: Session,
    { offsetMs = 0, cheats = false }: { offsetMs?: number; cheats?: boolean } = {},
  ) {
    this.match = createMatch({ stage: session.stage, seats: session.seats, seed: session.seed });
    this.offsetSec = offsetMs / 1000;
    this.cheat = cheats ? new CheatCode(() => cheatWin(this.match)) : null;
  }

  /** Starts the song clock; `clock` is the sound engine when its AudioContext is running. */
  start(clock: SongClock | null, now = performance.now()): void {
    this.clock = clock && clock.songTime() !== null ? clock : null;
    this.wallStart = now + LEAD_IN_SEC * 1000;
  }

  /** Song seconds as judged: audio clock minus the calibration offset. */
  songSec(now = performance.now()): number {
    const audio = this.clock?.songTime();
    const raw = audio ?? ((this.wallPausedAt ?? now) - this.wallStart) / 1000;
    return raw - this.offsetSec;
  }

  get finished(): boolean {
    return this.match.finished;
  }

  press(dir: InputDir): void {
    if (this.paused || this.match.finished) return;
    inputMatch(this.match, dir, this.songSec());
  }

  /** Letting go of a direction (key-up, pad release, finger lift): a Sip ends on it. */
  release(dir: InputDir): void {
    if (this.paused || this.match.finished) return;
    releaseMatch(this.match, dir, this.songSec());
  }

  /** Returns true when the key is a game control (so the caller can prevent scrolling). */
  keyDown(code: string, repeat: boolean): boolean {
    if (isPauseKey(code)) {
      if (!repeat && !this.match.finished) this.togglePause();
      return true;
    }
    this.cheat?.key(code, repeat, !this.paused);
    const dir = keyDirection(code);
    if (!dir) return code === 'Space';
    if (!repeat && !this.heldKeys.has(dir)) this.press(dir);
    this.heldKeys.add(dir);
    return true;
  }

  keyUp(code: string): void {
    const dir = keyDirection(code);
    if (!dir) return;
    const wasHeld = this.heldKeys.delete(dir);
    if (wasHeld) this.release(dir);
  }

  releaseAll(): void {
    this.heldKeys.clear();
  }

  setPaused(paused: boolean, now = performance.now()): void {
    if (paused === this.paused || (paused && this.match.finished)) return;
    this.paused = paused;
    this.releaseAll();
    if (!this.clock) {
      if (paused) this.wallPausedAt = now;
      else if (this.wallPausedAt !== null) {
        this.wallStart += now - this.wallPausedAt;
        this.wallPausedAt = null;
      }
    }
    if (!paused) this.suppressedPad = true;
  }

  togglePause(): void {
    if (this.onPauseToggle) this.onPauseToggle();
    else this.setPaused(!this.paused);
  }

  pollGamepad(): void {
    const pad = connectedGamepad();
    const directions = padDirections(pad);
    const next = new Set<InputDir>(DIRS.filter((dir) => directions[dir]));
    // Directions held when resuming from the pause menu stay ignored until released.
    if (this.suppressedPad) {
      if (next.size === 0) this.suppressedPad = false;
    } else if (!this.paused) {
      for (const dir of next) if (!this.padHeld.has(dir)) this.press(dir);
      for (const dir of this.padHeld) if (!next.has(dir)) this.release(dir);
    }
    this.padHeld = next;
    this.cheat?.pad(pad, !this.paused);
    const start = padPressed(pad, PAD_START);
    if (start && !this.padStartHeld && pad && !this.match.finished) this.togglePause();
    this.padStartHeld = start;
  }

  /** Advances the engine to the current song time (frozen while paused). */
  tick(now = performance.now()): void {
    this.pollGamepad();
    if (this.paused) return;
    advanceMatch(this.match, this.songSec(now));
  }

  drainEvents(): GameEvent[] {
    return drainEvents(this.match);
  }
}
