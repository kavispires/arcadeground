import { CheatCode } from '@shared/cheat';
import { connectedGamepad, PAD_START, padDirections, padPressed } from '@shared/gamepad';
import { FIXED_DT, ITEM_TYPES, MAX_FRAME_DT } from '../engine/constants';
import {
  cheatWin,
  createRace,
  debugGiveItem,
  drainEvents,
  setPaused,
  skipFusion,
  stepRace,
} from '../engine/simulation';
import type { GameEvent, InputState, RaceConfig, RaceState } from '../engine/types';

export type Control = 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'item' | 'aimUp' | 'aimDown';
type Button = 'drift' | 'item';

const DIGIT_ITEM = /^Digit(\d)$/;

/** Up / Down double as gas / brake and as item aim (spec §7). */
const KEY_CONTROLS: Record<string, Control[]> = {
  ArrowLeft: ['left'],
  KeyA: ['left'],
  ArrowRight: ['right'],
  KeyD: ['right'],
  ArrowUp: ['gas', 'aimUp'],
  KeyW: ['gas', 'aimUp'],
  KeyZ: ['gas'],
  ArrowDown: ['brake', 'aimDown'],
  KeyS: ['brake', 'aimDown'],
  KeyX: ['brake'],
  ShiftLeft: ['drift'],
  ShiftRight: ['drift'],
  KeyC: ['drift'],
  Space: ['item'],
  KeyJ: ['item'],
};
const PAUSE_KEYS = new Set(['KeyP', 'Escape', 'Enter']);
/** Confirm keys skip the boss fusion (Enter pauses again once the countdown starts). */
const SKIP_KEYS = new Set(['Enter', 'Space']);
const PAD_A = 0;
const MUTE_KEY = 'KeyM';

/** Xbox layout: A / RT gas, B / LT brake, X / Y item, LB / RB hop-drift. */
const PAD_BUTTONS: [number, Control][] = [
  [0, 'gas'],
  [7, 'gas'],
  [1, 'brake'],
  [6, 'brake'],
  [2, 'item'],
  [3, 'item'],
  [4, 'drift'],
  [5, 'drift'],
];
const STEER_DEADZONE = 0.3;

export function keyControls(code: string): readonly Control[] | undefined {
  return KEY_CONTROLS[code];
}

export function isPauseKey(code: string): boolean {
  return PAUSE_KEYS.has(code);
}

/**
 * Owns one race: the engine state, held controls from keyboard, gamepad and touch, the fixed-timestep
 * accumulator, pause and the debug cheat. Hop and item presses latch on the press edge and are consumed
 * by exactly one tick.
 */
export class GameController {
  state: RaceState;
  /** The app owns the pause UI; called on Enter / P / Esc / Menu. */
  onPauseToggle: (() => void) | null = null;
  onMute: (() => void) | null = null;
  /** Touch play: hold the gas unless braking. */
  autoGas = false;
  private keys = new Set<Control>();
  private touch = new Set<Control>();
  private pad = new Set<Control>();
  private padSteer = 0;
  private latched = new Set<Button>();
  private suppressedPad = new Set<number>();
  private padStartHeld = false;
  /** Starts held so a confirm press still down from the menu that launched the race can't skip the fusion. */
  private padSkipHeld = true;
  private accumulator = 0;
  private cheat: CheatCode | null;
  private fusionSkipAfter: number | undefined;
  private readonly input: InputState = {
    steer: 0,
    accel: false,
    brake: false,
    drift: false,
    driftPressed: false,
    itemPressed: false,
    aimDir: 0,
    pausePressed: false,
  };

  /** `instantFusionSkip`: the boss fusion was already seen, so it can be skipped from its first frame. */
  constructor(
    config: RaceConfig,
    { cheats = false, instantFusionSkip = false }: { cheats?: boolean; instantFusionSkip?: boolean } = {},
  ) {
    this.state = createRace(config);
    this.cheat = cheats ? new CheatCode(() => cheatWin(this.state)) : null;
    this.fusionSkipAfter = instantFusionSkip ? 0 : undefined;
  }

  private get inFusion(): boolean {
    return this.state.phase === 'fusion' && !this.paused;
  }

  /** Confirm (Enter / Space, pad A / Menu, a tap on the reveal) skips the boss fusion to the countdown. */
  skipFusion(): boolean {
    return skipFusion(this.state, this.fusionSkipAfter);
  }

  get paused(): boolean {
    return this.state.paused;
  }

  /** Returns true when the key is a game control (so the caller can prevent scrolling). */
  keyDown(code: string, repeat: boolean): boolean {
    if (this.cheat?.key(code, repeat, !this.paused)) return true;
    const digit = this.cheat && !this.paused ? DIGIT_ITEM.exec(code) : null;
    if (digit) {
      // Debug: 1..9, 0 put the matching item (in `ITEM_TYPES` order) in the player's slot.
      if (!repeat) debugGiveItem(this.state, ITEM_TYPES[(Number(digit[1]) + 9) % 10]);
      return true;
    }
    if (this.inFusion && SKIP_KEYS.has(code)) {
      if (!repeat) this.skipFusion();
      return true;
    }
    if (isPauseKey(code)) {
      if (!repeat) this.togglePause();
      return true;
    }
    if (code === MUTE_KEY) {
      if (!repeat) this.onMute?.();
      return true;
    }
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
    } else {
      this.touch.delete(control);
    }
  }

  releaseAll(): void {
    this.keys.clear();
    this.touch.clear();
    this.pad.clear();
    this.padSteer = 0;
    this.latched.clear();
  }

  pause(): void {
    if (this.state.phase === 'finished') return;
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

  private press(control: Control): void {
    if (this.paused) return;
    if (control === 'drift' || control === 'item') this.latched.add(control);
  }

  private held(control: Control): boolean {
    return this.keys.has(control) || this.touch.has(control) || this.pad.has(control);
  }

  pollGamepad(): void {
    const pad = connectedGamepad();
    const paused = this.paused;
    const fusion = this.inFusion;
    const next = new Set<Control>();
    for (const [index, control] of PAD_BUTTONS) {
      if (!padPressed(pad, index)) this.suppressedPad.delete(index);
      // A pressed to skip the fusion stays off the gas until it is released.
      else if (paused || (fusion && index === PAD_A)) this.suppressedPad.add(index);
      else if (!this.suppressedPad.has(index)) next.add(control);
    }
    this.padSteer = 0;
    if (pad && !paused) {
      const directions = padDirections(pad);
      const x = pad.axes[0] ?? 0;
      if (Math.abs(x) > STEER_DEADZONE) this.padSteer = Math.max(-1, Math.min(1, x));
      if (padPressed(pad, 14)) this.padSteer = -1;
      if (padPressed(pad, 15)) this.padSteer = 1;
      if (directions.up) next.add('aimUp');
      if (directions.down) next.add('aimDown');
    }
    for (const control of next) {
      if (!this.pad.has(control) && !this.keys.has(control) && !this.touch.has(control)) this.press(control);
    }
    this.cheat?.pad(pad, !paused);
    const start = padPressed(pad, PAD_START);
    const confirm = !!pad && (start || padPressed(pad, PAD_A));
    if (fusion && confirm && !this.padSkipHeld) this.skipFusion();
    else if (start && !this.padStartHeld && pad && !fusion) this.togglePause();
    this.padSkipHeld = confirm;
    this.padStartHeld = start;
    this.pad = next;
  }

  /** The engine input for this tick from every held control. */
  currentInput(): InputState {
    const input = this.input;
    const left = this.held('left');
    const right = this.held('right');
    const digital = (right ? 1 : 0) - (left ? 1 : 0);
    input.steer = digital !== 0 ? digital : this.padSteer;
    input.brake = this.held('brake');
    input.accel = this.held('gas') || (this.autoGas && !input.brake);
    input.drift = this.held('drift');
    input.driftPressed = this.latched.has('drift');
    input.itemPressed = this.latched.has('item');
    input.aimDir = this.held('aimUp') ? 1 : this.held('aimDown') ? -1 : 0;
    return input;
  }

  /** Runs as many fixed ticks as `frameDt` allows; returns the interpolation alpha for rendering. */
  advance(frameDt: number): number {
    this.pollGamepad();
    if (this.paused) return 1;
    this.accumulator += Math.min(Math.max(frameDt, 0), MAX_FRAME_DT);
    while (this.accumulator >= FIXED_DT) {
      stepRace(this.state, this.currentInput());
      this.latched.clear();
      this.accumulator -= FIXED_DT;
    }
    return this.accumulator / FIXED_DT;
  }

  drainEvents(): GameEvent[] {
    return drainEvents(this.state);
  }
}
