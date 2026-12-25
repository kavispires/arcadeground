import { CheatCode } from '@shared/cheat';
import { connectedGamepad, PAD_START, padDirections, padPressed } from '@shared/gamepad';
import { cpuInput } from '../engine/ai';
import { FIXED_DT, MAX_FRAME_DT } from '../engine/constants';
import { stepMatch } from '../engine/runner';
import { cheatWin, createMatch, drainEvents, nextRound, setPaused } from '../engine/simulation';
import type { GameEvent, GameState, InputState, MatchConfig } from '../engine/types';

export type Direction = 'up' | 'down' | 'left' | 'right';
export type Button = 'bomb' | 'action' | 'special' | 'detonate';
export type Control = Direction | Button;

const KEY_CONTROLS: Record<string, Control> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'bomb',
  KeyZ: 'bomb',
  KeyX: 'action',
  KeyJ: 'action',
  KeyC: 'special',
  KeyK: 'special',
  KeyR: 'detonate',
  ShiftLeft: 'detonate',
};
const PAUSE_KEYS = new Set(['KeyP', 'Escape', 'Enter']);

/** Xbox layout: A = Bomb, X = Action, Y = Special, RB / RT = Detonate. */
const PAD_BUTTONS: [number, Button][] = [
  [0, 'bomb'],
  [2, 'action'],
  [3, 'special'],
  [5, 'detonate'],
  [7, 'detonate'],
];
const BUTTONS: Button[] = ['bomb', 'action', 'special', 'detonate'];
const DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];

export function keyControl(code: string): Control | undefined {
  return KEY_CONTROLS[code];
}

export function isPauseKey(code: string): boolean {
  return PAUSE_KEYS.has(code);
}

/** Builds the engine input from held controls and the buttons pressed since the last tick. */
export function toInput(held: (control: Control) => boolean, pressed: ReadonlySet<Button>): InputState {
  return {
    up: held('up'),
    down: held('down'),
    left: held('left'),
    right: held('right'),
    bombPressed: pressed.has('bomb'),
    actionPressed: pressed.has('action'),
    specialPressed: pressed.has('special'),
    detonatePressed: pressed.has('detonate'),
  };
}

/** `demo`: the title-screen demo, where a Normal CPU plays P1 and nothing is recorded. */
export type Session = { config: MatchConfig; id: number; demo?: boolean };

/**
 * Owns one match: the engine state, held controls from keyboard, gamepad and touch, the fixed-timestep
 * accumulator and pause. Button presses are latched on the press edge and consumed by
 * exactly one tick.
 */
export class GameController {
  state: GameState;
  /** Called when the player asks to pause or resume (key, Start); the app owns the pause UI. */
  onPauseToggle: (() => void) | null = null;
  private keys = new Set<Control>();
  private touch = new Set<Control>();
  private pad = new Set<Control>();
  private latched = new Set<Button>();
  /** Pad buttons pressed while paused (e.g. A on Resume) stay ignored until released. */
  private suppressedPad = new Set<number>();
  private padStartHeld = false;
  private accumulator = 0;
  private cheat: CheatCode | null;
  private demo: boolean;

  constructor(
    config: MatchConfig,
    { cheats = false, demo = false }: { cheats?: boolean; demo?: boolean } = {},
  ) {
    this.state = createMatch(config);
    this.cheat = cheats ? new CheatCode(() => cheatWin(this.state)) : null;
    this.demo = demo;
  }

  get paused(): boolean {
    return this.state.phase === 'paused';
  }

  /** Returns true when the key is a game control (so the caller can prevent scrolling). */
  keyDown(code: string, repeat: boolean): boolean {
    if (this.cheat?.key(code, repeat, !this.paused)) return true;
    if (isPauseKey(code)) {
      if (!repeat) this.togglePause();
      return true;
    }
    const control = keyControl(code);
    if (!control) return false;
    if (!repeat && !this.keys.has(control)) this.press(control);
    this.keys.add(control);
    return true;
  }

  keyUp(code: string): void {
    const control = keyControl(code);
    if (control) this.keys.delete(control);
  }

  setTouch(control: Control, down: boolean): void {
    if (down) {
      if (!this.touch.has(control)) this.press(control);
      this.touch.add(control);
    } else {
      this.touch.delete(control);
    }
  }

  releaseAll(): void {
    this.keys.clear();
    this.touch.clear();
    this.pad.clear();
    this.latched.clear();
  }

  pause(): void {
    if (this.state.phase === 'match_end') return;
    setPaused(this.state, true);
    this.releaseAll();
  }

  resume(): void {
    setPaused(this.state, false);
  }

  togglePause(): void {
    if (this.onPauseToggle) this.onPauseToggle();
    else if (this.paused) this.resume();
    else this.pause();
  }

  /** Starts the next round from the round-end banner (same as pressing Bomb). */
  continueRound(): void {
    if (this.state.phase === 'round_end') nextRound(this.state);
  }

  private press(control: Control): void {
    if (this.paused || DIRECTIONS.includes(control as Direction)) return;
    if (control === 'bomb' && this.state.phase === 'round_end') {
      nextRound(this.state);
      return;
    }
    this.latched.add(control as Button);
  }

  private held = (control: Control): boolean =>
    this.keys.has(control) || this.touch.has(control) || this.pad.has(control);

  pollGamepad(): void {
    const pad = connectedGamepad();
    const paused = this.paused;
    const next = new Set<Control>();
    for (const [index, button] of PAD_BUTTONS) {
      if (!padPressed(pad, index)) this.suppressedPad.delete(index);
      else if (paused) this.suppressedPad.add(index);
      else if (!this.suppressedPad.has(index)) next.add(button);
    }
    if (pad && !paused) {
      const directions = padDirections(pad);
      for (const direction of DIRECTIONS) if (directions[direction]) next.add(direction);
    }
    for (const button of BUTTONS) {
      if (next.has(button) && !this.pad.has(button) && !this.keys.has(button) && !this.touch.has(button)) {
        this.press(button);
      }
    }
    this.cheat?.pad(pad, !paused);
    const start = padPressed(pad, PAD_START);
    if (start && !this.padStartHeld && pad) this.togglePause();
    this.padStartHeld = start;
    this.pad = next;
  }

  /** Runs as many fixed ticks as `frameDt` allows; returns the interpolation alpha for rendering. */
  advance(frameDt: number): number {
    if (!this.demo) this.pollGamepad();
    this.accumulator += Math.min(Math.max(frameDt, 0), MAX_FRAME_DT);
    while (this.accumulator >= FIXED_DT) {
      const input = this.demo ? cpuInput(this.state, 'p1', 'normal') : toInput(this.held, this.latched);
      stepMatch(this.state, input);
      this.latched.clear();
      this.accumulator -= FIXED_DT;
    }
    return this.accumulator / FIXED_DT;
  }

  drainEvents(): GameEvent[] {
    return drainEvents(this.state);
  }
}
