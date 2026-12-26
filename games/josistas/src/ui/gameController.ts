import { CheatCode } from '@shared/cheat';
import { connectedGamepad, PAD_START, padDirections, padPressed } from '@shared/gamepad';
import { LEAD_IN_SEC } from '../audio/soundEngine';
import { autopilotInputs } from '../engine/autopilot';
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
import { type TutorialStep, type TutorialStop, tutorialStops } from '../engine/tutorial';
import type { FaceButton, GameEvent, InputDir, PlayerInput, SeatOccupant } from '../engine/types';
import { FACE_KEYS } from './controlBindings';

const KEY_INPUTS: Record<string, PlayerInput> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ...Object.fromEntries(
    (Object.entries(FACE_KEYS) as [FaceButton, string][]).map(([button, key]) => [`Key${key}`, button]),
  ),
};
const PAUSE_KEYS = new Set(['KeyP', 'Escape', 'Enter']);
const DIRS: InputDir[] = ['up', 'down', 'left', 'right'];
/** Standard-mapping face buttons. */
const PAD_FACE: [number, FaceButton][] = [
  [0, 'A'],
  [1, 'B'],
  [2, 'X'],
  [3, 'Y'],
];
/** Swipes shorter than this (CSS px) don't count (spec §11.7). */
export const SWIPE_THRESHOLD_PX = 24;

/** What a key presses: arrows / WASD are directions, the I / J / K / L diamond the face buttons. */
export function keyInput(code: string): PlayerInput | undefined {
  return KEY_INPUTS[code];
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
  /** Demo mode: the autopilot plays and nothing is saved. */
  demo?: boolean;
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
  /** Tutorial: the match just stopped itself for this coach card; the app resumes it when dismissed. */
  onTutorialStop: ((step: TutorialStep) => void) | null = null;
  private stops: TutorialStop[];
  private offsetSec: number;
  private clock: SongClock | null = null;
  private wallStart = 0;
  private wallPausedAt: number | null = null;
  private heldKeys = new Set<PlayerInput>();
  private padHeld = new Set<PlayerInput>();
  private padStartHeld = false;
  private suppressedPad = false;
  /** False until the song clock starts (the pre-stage briefing is up): inputs and pause are ignored. */
  private started = false;
  private cheat: CheatCode | null;
  private readonly demo: boolean;

  constructor(
    session: Session,
    { offsetMs = 0, cheats = false }: { offsetMs?: number; cheats?: boolean } = {},
  ) {
    this.match = createMatch({ stage: session.stage, seats: session.seats, seed: session.seed });
    this.offsetSec = offsetMs / 1000;
    this.cheat = cheats && !session.demo ? new CheatCode(() => cheatWin(this.match)) : null;
    this.demo = !!session.demo;
    this.stops = session.stage?.tutorial && !session.demo ? tutorialStops(this.match.chart) : [];
  }

  /** Starts the song clock; `clock` is the sound engine when its AudioContext is running. */
  start(clock: SongClock | null, now = performance.now()): void {
    this.clock = clock && clock.songTime() !== null ? clock : null;
    this.wallStart = now + LEAD_IN_SEC * 1000;
    this.started = true;
    // Whatever is held as the song starts (the briefing's A / B confirm) stays ignored until released.
    this.suppressedPad = true;
  }

  get running(): boolean {
    return this.started;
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

  press(input: PlayerInput): void {
    if (!this.started || this.paused || this.match.finished) return;
    inputMatch(this.match, input, this.songSec());
  }

  /** Letting go of an input (key-up, pad release, finger lift): a Sip ends on letting go of X. */
  release(input: PlayerInput): void {
    if (!this.started || this.paused || this.match.finished) return;
    releaseMatch(this.match, input, this.songSec());
  }

  /** Returns true when the key is a game control (so the caller can prevent scrolling). */
  keyDown(code: string, repeat: boolean): boolean {
    if (!this.started) return false;
    // The cheat sees keys before pause, so SKIP's P wins instead of pausing.
    if (this.cheat?.key(code, repeat, !this.paused)) return true;
    if (isPauseKey(code)) {
      if (!repeat && !this.match.finished) this.togglePause();
      return true;
    }
    const input = keyInput(code);
    if (!input) return code === 'Space';
    if (!repeat && !this.heldKeys.has(input)) this.press(input);
    this.heldKeys.add(input);
    return true;
  }

  keyUp(code: string): void {
    const input = keyInput(code);
    if (!input) return;
    const wasHeld = this.heldKeys.delete(input);
    if (wasHeld) this.release(input);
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
    if (!this.started) return;
    if (this.onPauseToggle) this.onPauseToggle();
    else this.setPaused(!this.paused);
  }

  pollGamepad(): void {
    const pad = connectedGamepad();
    const directions = padDirections(pad);
    const next = new Set<PlayerInput>(DIRS.filter((dir) => directions[dir]));
    for (const [index, button] of PAD_FACE) if (padPressed(pad, index)) next.add(button);
    // Inputs held when resuming from the pause menu (its A confirms) stay ignored until released.
    if (this.suppressedPad) {
      if (next.size === 0) this.suppressedPad = false;
    } else if (!this.paused) {
      for (const input of next) if (!this.padHeld.has(input)) this.press(input);
      for (const input of this.padHeld) if (!next.has(input)) this.release(input);
    }
    this.padHeld = next;
    const start = padPressed(pad, PAD_START);
    const startPressed = start && !this.padStartHeld;
    this.padStartHeld = start;
    if (!this.started) return;
    this.cheat?.pad(pad, !this.paused);
    if (startPressed && pad && !this.match.finished) this.togglePause();
  }

  /** Advances the engine to the current song time (frozen while paused). */
  tick(now = performance.now()): void {
    if (!this.demo) this.pollGamepad();
    if (!this.started || this.paused) return;
    const songSec = this.songSec(now);
    if (this.demo) {
      const { press, release } = autopilotInputs(this.match, songSec);
      for (const input of release) releaseMatch(this.match, input, songSec);
      for (const input of press) inputMatch(this.match, input, songSec);
    }
    const stop = this.stops[0];
    if (stop && this.match.chart.tempo.secToBeat(songSec) >= stop.beat) {
      this.stops.shift();
      this.setPaused(true, now);
      this.onTutorialStop?.(stop.step);
      return;
    }
    advanceMatch(this.match, songSec);
  }

  drainEvents(): GameEvent[] {
    return drainEvents(this.match);
  }
}
