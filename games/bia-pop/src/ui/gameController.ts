import { CheatCode } from '@shared/cheat';
import { connectedGamepad, PAD_START, padDirections, padPressed } from '@shared/gamepad';
import { autopilotInput } from '../engine/autopilot';
import { FIXED_DT, MAX_FRAME_DT } from '../engine/constants';
import { cheatWin, createInitialState, drainEvents, setPaused, stepSimulation } from '../engine/simulation';
import type { GameEvent, GameMode, GameState, InputState } from '../engine/types';

export type Control = 'left' | 'right' | 'up' | 'down' | 'fire';

const KEY_CONTROLS: Record<string, Control> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'fire',
  KeyZ: 'fire',
  KeyJ: 'fire',
};
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
/** Xbox A and X fire. */
const PAD_FIRE = [0, 2];

export interface SessionOptions {
  mode: GameMode;
  stageIndex: number;
  seed: string;
  /** Debug mode: SKIP (keyboard) or L R L R (bumpers) clears the stage. */
  cheats?: boolean;
  /** Title-screen demo: the autopilot plays Bia and the player's controls are ignored. */
  demo?: boolean;
}

/**
 * Owns one game session: the engine state, held controls from keyboard, gamepad and touch, and the
 * fixed-timestep accumulator. Fire and pause are latched on the press edge and consumed by exactly one tick.
 */
export class GameController {
  state: GameState;
  private keys = new Set<Control>();
  private touch = new Set<Control>();
  private pad = new Set<Control>();
  /** Pad buttons pressed while paused (e.g. A on Resume) stay ignored until released. */
  private suppressedPad = new Set<number>();
  private padStartHeld = false;
  private fireLatch = false;
  private pauseLatch = false;
  private accumulator = 0;
  private cheat: CheatCode | null;
  private demo: boolean;
  /** Game seconds per real second (the Speed setting). */
  speed = 1;

  constructor(options: SessionOptions) {
    this.state = createInitialState(options);
    this.cheat = options.cheats ? new CheatCode(() => cheatWin(this.state)) : null;
    this.demo = !!options.demo;
  }

  /** Returns true when the key is a game control (so the caller can prevent scrolling). */
  keyDown(code: string, repeat: boolean): boolean {
    if (this.cheat?.key(code, repeat, this.state.phase !== 'paused')) return true;
    if (PAUSE_KEYS.has(code)) {
      if (!repeat) this.pauseLatch = true;
      return true;
    }
    const control = KEY_CONTROLS[code];
    if (!control) return false;
    if (control === 'fire' && !repeat && !this.keys.has('fire')) this.fireLatch = true;
    this.keys.add(control);
    return true;
  }

  keyUp(code: string): void {
    const control = KEY_CONTROLS[code];
    if (control) this.keys.delete(control);
  }

  setTouch(control: Control, down: boolean): void {
    if (down) {
      if (control === 'fire' && !this.touch.has('fire')) this.fireLatch = true;
      this.touch.add(control);
    } else {
      this.touch.delete(control);
    }
  }

  releaseAll(): void {
    this.keys.clear();
    this.touch.clear();
    this.pad.clear();
  }

  pause(): void {
    setPaused(this.state, true);
    this.releaseAll();
  }

  resume(): void {
    setPaused(this.state, false);
  }

  private held(control: Control): boolean {
    return this.keys.has(control) || this.touch.has(control) || this.pad.has(control);
  }

  private input(): InputState {
    return {
      left: this.held('left'),
      right: this.held('right'),
      up: this.held('up'),
      down: this.held('down'),
      firePressed: this.fireLatch,
      fireHeld: this.held('fire'),
      pausePressed: this.pauseLatch,
    };
  }

  pollGamepad(): void {
    const pad = connectedGamepad();
    const paused = this.state.phase === 'paused';
    this.cheat?.pad(pad, !paused);
    const next = new Set<Control>();
    for (const index of PAD_FIRE) {
      if (!padPressed(pad, index)) this.suppressedPad.delete(index);
      else if (paused) this.suppressedPad.add(index);
      else if (!this.suppressedPad.has(index)) next.add('fire');
    }
    if (pad && !paused) {
      const directions = padDirections(pad);
      for (const control of ['left', 'right', 'up', 'down'] as const)
        if (directions[control]) next.add(control);
    }
    if (next.has('fire') && !this.pad.has('fire') && !this.held('fire')) this.fireLatch = true;
    const start = padPressed(pad, PAD_START);
    if (start && !this.padStartHeld) this.pauseLatch = true;
    this.padStartHeld = start;
    this.pad = next;
  }

  /** Runs as many fixed ticks as `frameDt` allows; returns the interpolation alpha for rendering. */
  advance(frameDt: number): number {
    if (!this.demo) this.pollGamepad();
    this.accumulator += Math.min(Math.max(frameDt, 0), MAX_FRAME_DT) * this.speed;
    while (this.accumulator >= FIXED_DT) {
      stepSimulation(this.state, this.demo ? autopilotInput(this.state) : this.input(), FIXED_DT);
      this.fireLatch = false;
      this.pauseLatch = false;
      this.accumulator -= FIXED_DT;
    }
    return this.accumulator / FIXED_DT;
  }

  drainEvents(): GameEvent[] {
    return drainEvents(this.state);
  }
}
