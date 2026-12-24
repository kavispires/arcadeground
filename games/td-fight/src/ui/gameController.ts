import { CheatCode } from '@shared/cheat';
import { connectedGamepad, PAD_START, padDirections, padPressed } from '@shared/gamepad';
import { type AiState, aiInput, createAi } from '../engine/ai';
import { FIXED_DT, MAX_FRAME_DT } from '../engine/constants';
import { EMPTY_INPUT } from '../engine/inputBuffer';
import { getMove } from '../engine/moves';
import { cheatWin, createMatch, drainEvents, setPaused, stepMatch } from '../engine/simulation';
import type { Button, GameEvent, InputFrame, MatchSetup, MatchState, Motion } from '../engine/types';

export type Control = keyof InputFrame;
export type DummyMode = 'stand' | 'crouch' | 'block' | 'crouch_block' | 'cpu';

export const KEY_CONTROLS: Record<string, Control> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyU: 'lp',
  KeyI: 'hp',
  KeyJ: 'lk',
  KeyK: 'hk',
  KeyO: 'block',
  Space: 'block',
  KeyL: 'run',
  ShiftLeft: 'run',
  ShiftRight: 'run',
};
const PAUSE_KEYS = new Set(['Enter', 'Escape']);

/** SNES MK3 layout on the standard gamepad mapping. */
const PAD_BUTTONS: [number, Control][] = [
  [0, 'lk'],
  [1, 'hk'],
  [2, 'lp'],
  [3, 'hp'],
  [4, 'run'],
  [5, 'block'],
];
const CONTROLS: Control[] = ['left', 'right', 'up', 'down', 'lp', 'hp', 'lk', 'hk', 'block', 'run'];

export interface SessionOptions {
  setup: MatchSetup;
  /** CPU difficulty 0..1. */
  difficulty: number;
  dummy?: DummyMode;
  /** Demo mode: the CPU also controls player 1. */
  cpuP1?: boolean;
  /** Debug mode: SKIP (keyboard) or L R L R (bumpers) wins the match. */
  cheats?: boolean;
}

export interface HistoryEntry {
  id: number;
  dir: string;
  buttons: string[];
}

const DIR_GLYPHS: Record<string, string> = {
  '': '•',
  u: '↑',
  d: '↓',
  f: '→',
  b: '←',
  uf: '↗',
  ub: '↖',
  df: '↘',
  db: '↙',
};

/**
 * Owns one match: the engine state, the player's controls (keyboard, gamepad, touch), the CPU opponent
 * and the fixed-timestep accumulator. Presses shorter than a tick are latched so they always register.
 */
export class GameController {
  state: MatchState;
  dummy: DummyMode;
  history: HistoryEntry[] = [];
  private ai: AiState;
  private p1Ai: AiState | null;
  private keys = new Set<Control>();
  private touch = new Set<Control>();
  private pad = new Set<Control>();
  private latched = new Set<Control>();
  private pauseLatch = false;
  private padStartHeld = true;
  // A/B can enter a fight from a menu; require a fresh press before treating them as kicks.
  private suppressedKicks = new Set([0, 1]);
  private accumulator = 0;
  private lastHistoryKey = '';
  private historyId = 0;
  private script: InputFrame[] = [];
  private cheat: CheatCode | null;

  constructor(options: SessionOptions) {
    this.state = createMatch(options.setup);
    this.ai = createAi(options.setup.seed ^ 0x5bd1e995, options.difficulty);
    this.dummy = options.dummy ?? 'cpu';
    this.p1Ai = options.cpuP1 ? createAi(options.setup.seed ^ 0x9e3779b9, options.difficulty) : null;
    this.cheat = options.cheats ? new CheatCode(() => cheatWin(this.state)) : null;
  }

  /** Returns true when the key is a game control (so the caller can prevent scrolling). */
  keyDown(code: string, repeat: boolean): boolean {
    if (this.cheat?.key(code, repeat, !this.paused)) return true;
    if (PAUSE_KEYS.has(code)) {
      if (!repeat) this.pauseLatch = true;
      return true;
    }
    const control = KEY_CONTROLS[code];
    if (!control) return false;
    if (!this.keys.has(control)) this.latched.add(control);
    this.keys.add(control);
    return true;
  }

  keyUp(code: string): void {
    const control = KEY_CONTROLS[code];
    if (control) this.keys.delete(control);
  }

  setTouch(control: Control, down: boolean): void {
    if (down) {
      if (!this.touch.has(control)) this.latched.add(control);
      this.touch.add(control);
    } else {
      this.touch.delete(control);
    }
  }

  requestPause(): void {
    this.pauseLatch = true;
  }

  releaseAll(): void {
    this.keys.clear();
    this.touch.clear();
    this.pad.clear();
    this.latched.clear();
  }

  pause(): void {
    setPaused(this.state, true);
    this.releaseAll();
  }

  resume(): void {
    this.suppressedKicks.add(0);
    this.suppressedKicks.add(1);
    setPaused(this.state, false);
  }

  get paused(): boolean {
    return this.state.paused;
  }

  private pollGamepad(): void {
    const gp = connectedGamepad();
    this.cheat?.pad(gp, !this.paused);
    const next = new Set<Control>();
    for (const [index, control] of PAD_BUTTONS) {
      if (!padPressed(gp, index)) this.suppressedKicks.delete(index);
      else if (this.paused && (index === 0 || index === 1)) this.suppressedKicks.add(index);
      else if (!this.paused && !this.suppressedKicks.has(index)) next.add(control);
    }
    if (!this.paused && gp) {
      const { up, down, left, right } = padDirections(gp);
      if (up) next.add('up');
      if (down) next.add('down');
      if (left) next.add('left');
      if (right) next.add('right');
    }
    const start = padPressed(gp, PAD_START);
    if (start && !this.padStartHeld) this.pauseLatch = true;
    this.padStartHeld = start;
    for (const control of next) if (!this.pad.has(control)) this.latched.add(control);
    this.pad = next;
  }

  /** Plays a special's motion and button as player 1, exactly as if the inputs were tapped. */
  performSpecial(moveId: string, motion: Motion, button: Button): void {
    const effect = getMove(moveId).effect;
    if (this.state.mode === 'practice' && effect?.type === 'heal') {
      // Healing needs missing HP and Run meter; set both up so the preview always plays.
      const p1 = this.state.p1;
      p1.hp = Math.min(p1.hp, p1.maxHp - effect.amount);
      p1.lastHitFrame = this.state.frame;
      p1.runMeter = Math.max(p1.runMeter, effect.meterCost);
    }
    const forward = this.state.p1.facing === 1 ? 'right' : 'left';
    const back = forward === 'right' ? 'left' : 'right';
    const frames: InputFrame[] = [];
    const hold = (input: Partial<InputFrame>, count: number) => {
      for (let i = 0; i < count; i++) frames.push({ ...EMPTY_INPUT, ...input });
    };
    for (const dir of motion) {
      hold({ [dir === 'F' ? forward : dir === 'B' ? back : 'down']: true }, 3);
      hold({}, 2);
    }
    hold({ [button]: true }, 3);
    hold({}, 1);
    this.script = frames;
  }

  private playerInput(): InputFrame {
    const scripted = this.script.shift();
    if (scripted) return scripted;
    const input = { ...EMPTY_INPUT };
    for (const control of CONTROLS) {
      input[control] =
        this.keys.has(control) ||
        this.touch.has(control) ||
        this.pad.has(control) ||
        this.latched.has(control);
    }
    return input;
  }

  private opponentInput(): InputFrame {
    if (this.state.mode !== 'practice' || this.dummy === 'cpu') return aiInput(this.ai, this.state, 1);
    switch (this.dummy) {
      case 'crouch':
        return { ...EMPTY_INPUT, down: true };
      case 'block':
        return { ...EMPTY_INPUT, block: true };
      case 'crouch_block':
        return { ...EMPTY_INPUT, down: true, block: true };
      default:
        return EMPTY_INPUT;
    }
  }

  private recordHistory(input: InputFrame): void {
    const facing = this.state.p1.facing;
    const f = facing === 1 ? input.right : input.left;
    const b = facing === 1 ? input.left : input.right;
    const dir = `${input.up ? 'u' : input.down ? 'd' : ''}${f ? 'f' : b ? 'b' : ''}`;
    const buttons = (['lp', 'hp', 'lk', 'hk', 'block', 'run'] as const)
      .filter((k) => input[k])
      .map((k) => k.toUpperCase());
    const key = `${dir}|${buttons.join('+')}`;
    if (key === this.lastHistoryKey) return;
    this.lastHistoryKey = key;
    if (!dir && buttons.length === 0) return;
    this.history = [{ id: this.historyId++, dir: DIR_GLYPHS[dir] ?? '•', buttons }, ...this.history].slice(
      0,
      14,
    );
  }

  /** Runs as many fixed ticks as `frameDt` allows; returns true when the pause key was pressed. */
  advance(frameDt: number): boolean {
    this.pollGamepad();
    const pauseRequested = this.pauseLatch;
    this.pauseLatch = false;
    this.accumulator += Math.min(Math.max(frameDt, 0), MAX_FRAME_DT);
    while (this.accumulator >= FIXED_DT) {
      const input = this.p1Ai ? aiInput(this.p1Ai, this.state, 0) : this.playerInput();
      if (!this.p1Ai) this.recordHistory(input);
      stepMatch(this.state, [input, this.opponentInput()]);
      this.latched.clear();
      this.accumulator -= FIXED_DT;
    }
    return pauseRequested;
  }

  drainEvents(): GameEvent[] {
    return drainEvents(this.state);
  }
}
