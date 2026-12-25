import { CheatCode } from '@shared/cheat';
import { connectedGamepad, PAD_START, padDirections, padPressed } from '@shared/gamepad';
import { type Autopilot, createAutopilot } from '../engine/autopilot';
import { FIXED_DT, MAX_FRAME_DT } from '../engine/constants';
import { cheatWin, createBattle, drainEvents, stepBattle } from '../engine/simulation';
import type { BattleConfig, BattleState, GameEvent, InputState } from '../engine/types';

export type Control = 'left' | 'right' | 'up' | 'down' | 'jump' | 'spin' | 'run' | 'fire';
type Latch = 'jump' | 'spin' | 'fire';

/** Keyboard (spec §4 plus the house overrides): Shift / J run and fire, C / L fire only. */
const KEY_CONTROLS: Record<string, Control[]> = {
  ArrowLeft: ['left'],
  KeyA: ['left'],
  ArrowRight: ['right'],
  KeyD: ['right'],
  ArrowUp: ['up'],
  KeyW: ['up'],
  ArrowDown: ['down'],
  KeyS: ['down'],
  Space: ['jump'],
  KeyZ: ['jump'],
  KeyX: ['spin'],
  KeyK: ['spin'],
  ShiftLeft: ['run', 'fire'],
  ShiftRight: ['run', 'fire'],
  KeyJ: ['run', 'fire'],
  KeyC: ['fire'],
  KeyL: ['fire'],
};
const PAUSE_KEYS = new Set(['KeyP', 'Escape', 'Enter']);
const MUTE_KEY = 'KeyM';

/** Xbox by position: A jump, B spin jump, X / Y run and fire. */
const PAD_BUTTONS: [number, Control[]][] = [
  [0, ['jump']],
  [1, ['spin']],
  [2, ['run', 'fire']],
  [3, ['run', 'fire']],
];
const STICK_DEADZONE = 0.3;

export function keyControls(code: string): readonly Control[] | undefined {
  return KEY_CONTROLS[code];
}

export function isPauseKey(code: string): boolean {
  return PAUSE_KEYS.has(code);
}

/**
 * Owns one fight: the engine state, held controls from keyboard, gamepad and touch, the fixed 1/60 s
 * accumulator, pause and the debug SKIP cheat. Jump, spin and fire latch on the press edge and are
 * consumed by exactly one tick.
 */
export class GameController {
  state: BattleState;
  onPauseToggle: (() => void) | null = null;
  onMute: (() => void) | null = null;
  /** Touch RUN is a toggle (holding two thumbs on a phone is awkward). */
  touchRun = false;
  private keys = new Set<Control>();
  private touch = new Set<Control>();
  private pad = new Set<Control>();
  private padX = 0;
  private latched = new Set<Latch>();
  private suppressedPad = new Set<number>();
  /** Starts held so the confirm press that launched the fight can't jump on frame one. */
  private padStartHeld = true;
  private accumulator = 0;
  private cheat: CheatCode | null;
  private readonly input: InputState = {
    moveX: 0,
    duck: false,
    jumpHeld: false,
    jumpPressed: false,
    spinHeld: false,
    spinPressed: false,
    runHeld: false,
    firePressed: false,
    pausePressed: false,
  };

  /** Demo mode: the autopilot plays the hero and the real inputs are ignored. */
  private autopilot: Autopilot | null;

  constructor(
    config: BattleConfig,
    { cheats = false, demo = false }: { cheats?: boolean; demo?: boolean } = {},
  ) {
    this.state = createBattle(config);
    this.autopilot = demo ? createAutopilot() : null;
    this.cheat = cheats ? new CheatCode(() => cheatWin(this.state)) : null;
    for (const [index] of PAD_BUTTONS) this.suppressedPad.add(index);
  }

  get paused(): boolean {
    return this.state.paused;
  }

  get over(): boolean {
    return this.state.phase === 'won' || this.state.phase === 'lost';
  }

  /** Returns true when the key is a game control (so the caller can prevent scrolling). */
  keyDown(code: string, repeat: boolean): boolean {
    // The cheat goes first so SKIP's final P wins the fight instead of pausing.
    if (this.cheat?.key(code, repeat, !this.paused)) return true;
    if (isPauseKey(code)) {
      if (!repeat) this.togglePause();
      return true;
    }
    if (code === MUTE_KEY) {
      if (!repeat) this.onMute?.();
      return true;
    }
    if (code === 'Tab') return true;
    const controls = keyControls(code);
    if (!controls) return false;
    for (const control of controls) {
      if (!repeat && !this.keys.has(control)) this.press(control);
      this.keys.add(control);
    }
    return true;
  }

  keyUp(code: string): void {
    for (const control of keyControls(code) ?? []) this.keys.delete(control);
  }

  setTouch(control: Control, down: boolean): void {
    if (down) {
      if (!this.touch.has(control)) this.press(control);
      this.touch.add(control);
    } else this.touch.delete(control);
  }

  releaseAll(): void {
    this.keys.clear();
    this.touch.clear();
    this.pad.clear();
    this.padX = 0;
    this.latched.clear();
  }

  pause(): void {
    if (this.over) return;
    this.state.paused = true;
    this.releaseAll();
  }

  resume(): void {
    this.state.paused = false;
  }

  togglePause(): void {
    if (this.onPauseToggle) this.onPauseToggle();
    else if (this.paused) this.resume();
    else this.pause();
  }

  /** Debug: wins the current fight instantly (also bound to SKIP / LB RB LB RB). */
  cheatWin(): void {
    cheatWin(this.state);
  }

  private press(control: Control): void {
    if (this.paused) return;
    if (control === 'jump' || control === 'spin' || control === 'fire') this.latched.add(control);
  }

  private held(control: Control): boolean {
    return this.keys.has(control) || this.touch.has(control) || this.pad.has(control);
  }

  pollGamepad(): void {
    const pad = connectedGamepad();
    const paused = this.paused;
    const next = new Set<Control>();
    for (const [index, controls] of PAD_BUTTONS) {
      if (!padPressed(pad, index)) this.suppressedPad.delete(index);
      else if (paused) this.suppressedPad.add(index);
      else if (!this.suppressedPad.has(index)) for (const c of controls) next.add(c);
    }
    this.padX = 0;
    if (pad && !paused) {
      const dirs = padDirections(pad);
      const x = pad.axes[0] ?? 0;
      if (Math.abs(x) > STICK_DEADZONE) this.padX = Math.max(-1, Math.min(1, x));
      if (padPressed(pad, 14)) this.padX = -1;
      if (padPressed(pad, 15)) this.padX = 1;
      if (dirs.down) next.add('down');
      if (dirs.up) next.add('up');
    }
    for (const control of next) {
      if (!this.pad.has(control) && !this.keys.has(control) && !this.touch.has(control)) this.press(control);
    }
    this.cheat?.pad(pad, !paused);
    const start = padPressed(pad, PAD_START);
    if (start && !this.padStartHeld && pad) this.togglePause();
    this.padStartHeld = start;
    this.pad = next;
  }

  currentInput(): InputState {
    const input = this.input;
    const digital = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    input.moveX = digital !== 0 ? digital : Math.abs(this.padX) > 0.6 ? Math.sign(this.padX) : 0;
    input.duck = this.held('down');
    input.jumpHeld = this.held('jump');
    input.spinHeld = this.held('spin');
    input.runHeld = this.held('run') || this.touchRun;
    input.jumpPressed = this.latched.has('jump');
    input.spinPressed = this.latched.has('spin');
    input.firePressed = this.latched.has('fire');
    input.pausePressed = false;
    return input;
  }

  advance(frameDt: number): void {
    if (!this.autopilot) this.pollGamepad();
    if (this.paused) return;
    this.accumulator += Math.min(Math.max(frameDt, 0), MAX_FRAME_DT);
    while (this.accumulator >= FIXED_DT) {
      const input = this.autopilot ? this.autopilot.next(this.state) : this.currentInput();
      stepBattle(this.state, input, FIXED_DT);
      this.latched.clear();
      this.accumulator -= FIXED_DT;
    }
  }

  drainEvents(): GameEvent[] {
    return drainEvents(this.state);
  }
}
