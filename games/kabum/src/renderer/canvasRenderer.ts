/** Draws one frame of a Kabum! match into the 576 × 432 logical stage (DPR-aware, interpolated). */
import { getLanguage, type Localized } from '@shared/i18n';
import { CHARACTERS } from '../engine/characters';
import {
  BOARD_OFFSET_X,
  BOARD_OFFSET_Y,
  BOSS_WARP_TELEGRAPH_SEC,
  COLS,
  CRUMBLE_SEC,
  PARACHUTE_TELEGRAPH_SEC,
  ROUND_INTRO_SEC,
  ROWS,
  TILE_SIZE,
} from '../engine/constants';
import { conveyorDir } from '../engine/grid';
import type {
  Bomb,
  Bomber,
  BomberId,
  CoinKind,
  Direction,
  GameEvent,
  GameState,
  HudSnapshot,
  PowerUpType,
} from '../engine/types';
import { CARD_RECTS, formatClock, STAGE_HEIGHT, STAGE_WIDTH, TIMER_RECT, toStage } from './layout';
import { type Ctx2D, drawCurseBadge, mix, POWERUP_COLORS, rgba, roundRectPath } from './procedural';
import {
  type BombFrame,
  CELL,
  type CharacterFrame,
  cellOrigin,
  type FlameFrame,
  FOOT_X,
  FOOT_Y,
  PORTRAIT_CROP,
  type TileFrame,
} from './sheets';
import type { SpriteBank } from './spriteBank';

const FONT = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
const DISPLAY = '"Avenir Next Condensed", "Avenir Next", "Arial Narrow", system-ui, sans-serif';
/** On-board size of a 128-px character cell. */
const BOMBER_DRAW = 46;
/** Kafladidristemarmaris stands about a tile and a half tall. */
const BOSS_DRAW_SCALE = 1.5;
const BOMB_DRAW = 44;
const DIR_ANGLE: Record<Direction, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

interface Fx {
  kind: 'puff' | 'spark' | 'text' | 'drop' | 'ring' | 'warp';
  x: number;
  y: number;
  t: number;
  life: number;
  text?: string;
  color?: string;
}

interface Callout {
  text: string;
  sub?: string;
  color: string;
  t: number;
  life: number;
}

export interface RenderFrame {
  state: GameState;
  hud: HudSnapshot;
  /** Interpolation between the previous and current tick (0–1). */
  alpha: number;
}

const tileCenter = (v: number) => (Number.isInteger(v) ? v + 0.5 : v);

/** Arcade callouts drawn on the board, read from the language setting when each one fires. */
const CALLOUTS: Localized<{
  round: (n: number) => string;
  stage: (n: number) => string;
  boss: string;
  ready: string;
  go: string;
  hurry: string;
  fever: string;
  tiebreak: string;
}> = {
  en: {
    round: (n) => `ROUND ${n}`,
    stage: (n) => `STAGE ${n}`,
    boss: 'BOSS',
    ready: 'READY?',
    go: 'GO!',
    hurry: 'HURRY UP!',
    fever: 'FEVER TIME!',
    tiebreak: 'TIEBREAK!',
  },
  pt: {
    round: (n) => `RODADA ${n}`,
    stage: (n) => `FASE ${n}`,
    boss: 'CHEFE',
    ready: 'PRONTOS?',
    go: 'JÁ!',
    hurry: 'CORRE!',
    fever: 'HORA DA FEBRE!',
    tiebreak: 'DESEMPATE!',
  },
};

export class CanvasRenderer {
  private ctx: Ctx2D | null;
  private width = STAGE_WIDTH;
  private dpr = 1;
  private fx: Fx[] = [];
  private callouts: Callout[] = [];
  private shake = 0;
  private time = 0;
  private lastPhase = '';
  reducedMotion = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private bank: SpriteBank,
  ) {
    this.ctx = canvas.getContext('2d') as Ctx2D | null;
  }

  resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  /** Turns simulation events into visual effects and arcade callouts. */
  handleEvents(events: GameEvent[], state: GameState): void {
    const say = CALLOUTS[getLanguage()];
    for (const e of events) {
      switch (e.type) {
        case 'round_intro': {
          // Campaign stages are single matches: name the stage; Coin Rush has no rounds at all.
          const { boss, campaignStage } = state.config;
          const title = boss
            ? say.boss
            : campaignStage
              ? say.stage(campaignStage)
              : state.mode === 'battle'
                ? say.round(e.round)
                : null;
          this.callouts = [
            title
              ? { text: title, sub: say.ready, color: '#fde047', t: 0, life: ROUND_INTRO_SEC }
              : { text: say.ready, color: '#fde047', t: 0, life: ROUND_INTRO_SEC },
          ];
          break;
        }
        case 'round_start':
          this.callouts = [{ text: say.go, color: '#4ade80', t: 0, life: 0.8 }];
          break;
        case 'hurry_up':
          this.callouts.push({ text: say.hurry, color: '#f87171', t: 0, life: 1.8 });
          break;
        case 'fever_start':
          this.callouts.push({ text: say.fever, sub: '×2', color: '#facc15', t: 0, life: 2 });
          break;
        case 'tiebreak_start':
          this.callouts.push({ text: say.tiebreak, color: '#fb923c', t: 0, life: 2 });
          break;
        case 'bomb_exploded':
          if (!this.reducedMotion) this.shake = Math.min(3, this.shake + (e.chained ? 0.6 : 1.4));
          break;
        case 'block_destroyed':
          this.addFx('puff', e.x, e.y, 0.5);
          break;
        case 'powerup_destroyed':
          this.addFx('spark', e.x, e.y, 0.35);
          break;
        case 'powerup_collected':
          this.addFx('ring', e.x, e.y, 0.35, undefined, POWERUP_COLORS[e.powerUp]);
          break;
        case 'bomber_ko': {
          const b = state.bombers.find((x) => x.id === e.bomberId);
          this.addFx('text', e.x, e.y, 1.1, 'K.O.', b ? CHARACTERS[b.characterId].color : '#ffffff');
          this.addFx('spark', e.x, e.y, 0.4);
          break;
        }
        case 'coin_collected':
          this.addFx('text', e.x, e.y, 0.8, `+${e.value}`, '#fde047');
          break;
        case 'coins_dropped':
          this.addFx('text', e.x, e.y, 0.9, `-${e.amount}`, '#fca5a5');
          break;
        case 'pressure_block':
          this.addFx('drop', e.x, e.y, 0.22);
          break;
        case 'warp':
          this.addFx('warp', e.fromX, e.fromY, 0.4);
          this.addFx('warp', e.x, e.y, 0.4);
          break;
        case 'boss_shimmer':
          this.addFx('ring', e.x, e.y, 0.8, undefined, '#c084fc');
          break;
        case 'boss_warp':
          this.addFx('warp', e.fromX, e.fromY, 0.5);
          this.addFx('puff', e.fromX, e.fromY, 0.5);
          this.addFx('warp', e.x, e.y, 0.5);
          if (!this.reducedMotion) this.shake = Math.min(3, this.shake + 0.8);
          break;
        case 'boss_hit': {
          const b = state.bombers.find((x) => x.id === e.bomberId);
          if (b) {
            this.addFx('text', b.x, b.y, 1, e.hp > 0 ? `♥ ${e.hp}` : 'K.O.', '#fb7185');
            this.addFx('spark', b.x, b.y, 0.4);
          }
          break;
        }
        case 'heart_lost':
        case 'curse_applied': {
          const b = state.bombers.find((x) => x.id === e.bomberId);
          if (b)
            this.addFx('ring', b.x, b.y, 0.4, undefined, e.type === 'heart_lost' ? '#fb7185' : '#a855f7');
          break;
        }
        default:
          break;
      }
    }
  }

  private addFx(kind: Fx['kind'], x: number, y: number, life: number, text?: string, color?: string): void {
    this.fx.push({ kind, x: tileCenter(x), y: tileCenter(y), t: 0, life, text, color });
  }

  /** Advances effect timers by real time (frozen while the match is paused). */
  update(dt: number, paused: boolean): void {
    if (paused) return;
    this.time += dt;
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.life);
    for (const c of this.callouts) c.t += dt;
    this.callouts = this.callouts.filter((c) => c.t < c.life);
    this.shake = Math.max(0, this.shake - dt * 10);
  }

  render({ state, hud, alpha }: RenderFrame): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (state.phase !== this.lastPhase) {
      if (state.phase === 'round_end' || state.phase === 'match_end') this.callouts = [];
      this.lastPhase = state.phase;
    }
    const scale = (this.width / STAGE_WIDTH) * this.dpr;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#0c0a09';
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    ctx.save();
    if (this.shake > 0) {
      ctx.translate(Math.sin(this.time * 90) * this.shake, Math.cos(this.time * 70) * this.shake);
    }
    this.drawBoard(ctx, state);
    this.drawCrumbles(ctx, state);
    this.drawPickups(ctx, state);
    this.drawCoins(ctx, state);
    this.drawParachuteShadows(ctx, state);
    this.drawBombs(ctx, state, alpha);
    this.drawFlames(ctx, state);
    this.drawBombers(ctx, state, alpha);
    this.drawParachutes(ctx, state);
    this.drawFx(ctx);
    ctx.restore();

    this.drawPanels(ctx, state, hud);
    this.drawTimer(ctx, hud);
    this.drawCallouts(ctx);
  }

  // --- Sprites --------------------------------------------------------------------------------------

  private tile(ctx: Ctx2D, state: GameState, frame: TileFrame, tx: number, ty: number): void {
    const sheet = this.bank.get({ kind: 'tiles', theme: state.arena }).canvas;
    const { sx, sy } = cellOrigin('tiles', frame);
    const p = toStage(tx, ty);
    ctx.drawImage(sheet, sx, sy, CELL, CELL, p.x, p.y, TILE_SIZE, TILE_SIZE);
  }

  private entity(ctx: Ctx2D, frame: BombFrame, cx: number, cy: number, size: number): void {
    const sheet = this.bank.get({ kind: 'bombs' }).canvas;
    const { sx, sy } = cellOrigin('bombs', frame);
    ctx.drawImage(sheet, sx, sy, CELL, CELL, cx - size / 2, cy - size / 2, size, size);
  }

  private fxFrame(
    ctx: Ctx2D,
    sheet: CanvasImageSource,
    frame: FlameFrame,
    cx: number,
    cy: number,
    size: number,
  ) {
    const { sx, sy } = cellOrigin('flames_fx', frame);
    ctx.drawImage(sheet, sx, sy, CELL, CELL, cx - size / 2, cy - size / 2, size, size);
  }

  private coin(ctx: Ctx2D, kind: CoinKind, cx: number, cy: number, size: number): void {
    this.fxFrame(
      ctx,
      this.bank.get({ kind: 'flames_fx' }).canvas,
      `coin_${kind}` as FlameFrame,
      cx,
      cy,
      size,
    );
  }

  private powerupIcon(ctx: Ctx2D, type: PowerUpType, cx: number, cy: number, size: number): void {
    const sheet = this.bank.get({ kind: 'powerups' }).canvas;
    const { sx, sy } = cellOrigin('powerups', type);
    ctx.drawImage(sheet, sx, sy, CELL, CELL, cx - size / 2, cy - size / 2, size, size);
  }

  // --- Board ----------------------------------------------------------------------------------------

  private drawBoard(ctx: Ctx2D, state: GameState): void {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x;
        const kind = state.tiles[i];
        if (kind === 'border') {
          this.tile(ctx, state, 'border_wall', x, y);
          continue;
        }
        this.tile(ctx, state, (x + y) % 2 === 0 ? 'floor_a' : 'floor_b', x, y);
        this.drawFloorSpecial(ctx, state, x, y);
        // Soft drop shadow from the block above.
        const above = y > 0 ? state.tiles[i - COLS] : 'floor';
        if (kind === 'floor' && above !== 'floor') {
          const p = toStage(x, y);
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(p.x, p.y, TILE_SIZE, 6);
        }
        if (kind === 'hard') this.tile(ctx, state, 'hard_wall', x, y);
        else if (kind === 'soft') this.tile(ctx, state, 'soft_block', x, y);
        else if (kind === 'pressure') {
          const drop = this.fx.find(
            (f) => f.kind === 'drop' && Math.floor(f.x) === x && Math.floor(f.y) === y,
          );
          if (drop) {
            const k = 1 - drop.t / drop.life;
            const p = toStage(x + 0.5, y + 0.5);
            ctx.fillStyle = `rgba(0,0,0,${0.35 * (1 - k)})`;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y + 6, 14 * (1 - k * 0.5), 6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.save();
            ctx.translate(0, -k * k * 90);
            this.tile(ctx, state, 'sudden_death_block', x, y);
            ctx.restore();
          } else this.tile(ctx, state, 'sudden_death_block', x, y);
        }
      }
    }
  }

  private drawFloorSpecial(ctx: Ctx2D, state: GameState, x: number, y: number): void {
    const floor = state.floors[y * COLS + x];
    const p = toStage(x, y);
    if (floor === 'plain') {
      // Sprinkle decor on a few interior floor tiles.
      const hash = (x * 73856093) ^ (y * 19349663);
      if (state.tiles[y * COLS + x] === 'floor' && Math.abs(hash) % 17 === 0) {
        if (state.arena === 'courtyard') this.tile(ctx, state, 'special_tile_1', x, y);
        else if (state.arena === 'frost') this.tile(ctx, state, 'special_tile_2', x, y);
      }
      return;
    }
    if (floor === 'ice') {
      this.tile(ctx, state, 'special_tile_1', x, y);
      return;
    }
    if (floor === 'warp_a' || floor === 'warp_b') {
      this.tile(ctx, state, floor === 'warp_a' ? 'special_tile_1' : 'special_tile_2', x, y);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 4 + (floor === 'warp_a' ? 0 : Math.PI));
      ctx.fillStyle = rgba(floor === 'warp_a' ? '#5eead4' : '#f0abfc', 0.15 + pulse * 0.25);
      ctx.beginPath();
      ctx.arc(p.x + 16, p.y + 16, 10 + pulse * 5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const dir = conveyorDir(floor);
    if (!dir) return;
    const sheet = this.bank.get({ kind: 'tiles', theme: state.arena }).canvas;
    const { sx, sy } = cellOrigin('tiles', 'special_tile_1');
    const offset = (this.time * 1.6 * TILE_SIZE) % TILE_SIZE;
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, p.y, TILE_SIZE, TILE_SIZE);
    ctx.clip();
    ctx.translate(p.x + 16, p.y + 16);
    ctx.rotate(DIR_ANGLE[dir]);
    for (const k of [-1, 0]) {
      ctx.drawImage(sheet, sx, sy, CELL, CELL, -16 + offset + k * TILE_SIZE, -16, TILE_SIZE, TILE_SIZE);
    }
    ctx.restore();
  }

  private drawCrumbles(ctx: Ctx2D, state: GameState): void {
    for (const c of state.crumbles) {
      const k = 1 - c.timer / CRUMBLE_SEC;
      const p = toStage(c.x + 0.5, c.y + 0.5);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k * 1.3);
      ctx.translate(p.x, p.y);
      ctx.scale(1 - k * 0.3, 1 - k * 0.3);
      const sheet = this.bank.get({ kind: 'tiles', theme: state.arena }).canvas;
      const { sx, sy } = cellOrigin('tiles', 'soft_block');
      ctx.drawImage(sheet, sx, sy, CELL, CELL, -16, -16, TILE_SIZE, TILE_SIZE);
      ctx.restore();
      const frame = (['crumble_1', 'crumble_2', 'crumble_3'] as const)[Math.min(2, Math.floor(k * 3))];
      this.entity(ctx, frame, p.x, p.y, 36);
    }
  }

  private drawPickups(ctx: Ctx2D, state: GameState): void {
    for (const pick of state.pickups) {
      const p = toStage(pick.x + 0.5, pick.y + 0.5);
      const pop = Math.min(1, pick.age / 0.2);
      const bob = Math.sin((this.time + pick.id) * 4) * 1.5;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 11, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (pick.type === 'skull_curse') {
        ctx.fillStyle = rgba('#a855f7', 0.25 + 0.15 * Math.sin(this.time * 6));
        ctx.beginPath();
        ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
        ctx.fill();
      }
      this.powerupIcon(ctx, pick.type, p.x, p.y - 1 + bob, 27 * (0.5 + pop * 0.5));
    }
  }

  private drawCoins(ctx: Ctx2D, state: GameState): void {
    for (const coin of state.coins) {
      if (coin.grace > 0 && Math.floor(this.time * 16) % 2 === 0) continue;
      const p = toStage(coin.x, coin.y);
      const size = coin.kind === 'bag' ? 26 : coin.kind === 'gold' ? 22 : 19;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 8, size * 0.35, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      const spin = Math.abs(Math.cos(this.time * 3 + coin.id));
      ctx.save();
      ctx.translate(p.x, p.y);
      if (coin.kind !== 'bag') ctx.scale(0.35 + spin * 0.65, 1);
      this.coin(ctx, coin.kind, 0, 0, size);
      ctx.restore();
    }
  }

  private drawParachuteShadows(ctx: Ctx2D, state: GameState): void {
    for (const para of state.parachutes) {
      const p = toStage(para.x + 0.5, para.y + 0.5);
      const k = 1 - para.timer / PARACHUTE_TELEGRAPH_SEC;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 12);
      ctx.fillStyle = `rgba(0,0,0,${0.15 + k * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 6, 6 + k * 8, 3 + k * 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba('#fde047', 0.4 + pulse * 0.5);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 6, 13, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawParachutes(ctx: Ctx2D, state: GameState): void {
    for (const para of state.parachutes) {
      const p = toStage(para.x + 0.5, para.y + 0.5);
      const k = para.timer / PARACHUTE_TELEGRAPH_SEC;
      const sway = Math.sin(this.time * 3 + para.id) * 3;
      this.entity(ctx, 'drop_parachute', p.x + sway * k, p.y - 6 - k * 110, 34);
    }
  }

  // --- Bombs and flames ----------------------------------------------------------------------------

  private bombPos(bomb: Bomb, alpha: number): { x: number; y: number } {
    const dx = bomb.x - bomb.prevX;
    const dy = bomb.y - bomb.prevY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) return toStage(bomb.x, bomb.y);
    return toStage(bomb.prevX + dx * alpha, bomb.prevY + dy * alpha);
  }

  private bombFrame(bomb: Bomb): BombFrame {
    const prefix =
      bomb.kind === 'pierce' ? 'bomb_pierce' : bomb.kind === 'remote' ? 'bomb_remote' : 'bomb_std';
    let rate = 6;
    if (Number.isFinite(bomb.fuse)) {
      const left = bomb.fuse / Math.max(0.1, bomb.fuseTotal);
      rate = left < 0.3 ? 16 : left < 0.6 ? 10 : 6;
    } else rate = 3;
    const n = Math.floor(bomb.age * rate) % 3;
    return `${prefix}_${n + 1}` as BombFrame;
  }

  private drawBomb(ctx: Ctx2D, state: GameState, bomb: Bomb, x: number, y: number, z: number): void {
    const owner = state.bombers.find((b) => b.id === bomb.ownerId);
    // Shadow on the floor.
    ctx.fillStyle = `rgba(0,0,0,${z > 0 ? 0.22 : 0})`;
    if (z > 0) {
      ctx.beginPath();
      ctx.ellipse(x, y + 10, 11 - Math.min(5, z * 3), 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (owner && z <= 0) {
      ctx.strokeStyle = rgba(CHARACTERS[owner.characterId].color, 0.85);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y + 10, 11, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const urgent = Number.isFinite(bomb.fuse) && bomb.fuse < 0.5 && Math.floor(this.time * 20) % 2 === 0;
    this.entity(ctx, this.bombFrame(bomb), x, y - z * TILE_SIZE - 3, BOMB_DRAW);
    if (urgent) {
      ctx.fillStyle = 'rgba(255,80,40,0.35)';
      ctx.beginPath();
      ctx.arc(x, y - z * TILE_SIZE + 1, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBombs(ctx: Ctx2D, state: GameState, alpha: number): void {
    const bombs = state.bombs.filter((b) => b.motion?.type !== 'carried').sort((a, b) => a.y - b.y);
    for (const bomb of bombs) {
      const p = this.bombPos(bomb, alpha);
      this.drawBomb(ctx, state, bomb, p.x, p.y, bomb.z);
    }
  }

  private drawFlames(ctx: Ctx2D, state: GameState): void {
    for (const f of state.flames) {
      const sheet = this.bank.flameSheet(f.characterId);
      const k = 1 - f.timer / Math.max(0.01, f.duration);
      const n = Math.floor(this.time * 18 + f.x + f.y) % 3;
      const frame = `flame_${f.part}_${n + 1}` as FlameFrame;
      const p = toStage(f.x + 0.5, f.y + 0.5);
      const { sx, sy } = cellOrigin('flames_fx', frame);
      const thin = k > 0.75 ? 1 - (k - 0.75) * 2.4 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0.2, thin);
      ctx.translate(p.x, p.y);
      if (f.dir) ctx.rotate(DIR_ANGLE[f.dir]);
      ctx.scale(1, Math.max(0.3, thin));
      ctx.drawImage(sheet, sx, sy, CELL, CELL, -17, -17, 34, 34);
      ctx.restore();
    }
  }

  // --- Bombers --------------------------------------------------------------------------------------

  private bomberFrame(b: Bomber, state: GameState): { frame: CharacterFrame; mirror: boolean } {
    const view = b.facing === 'left' ? 'right' : b.facing;
    const mirror = b.facing === 'left';
    const ended = state.phase === 'round_end' || state.phase === 'match_end';
    const resumed = state.phase === 'paused' ? state.resumePhase : state.phase;
    const winner =
      (ended || resumed === 'round_end' || resumed === 'match_end') &&
      (state.lastRound?.winnerId === b.id || state.matchWinnerId === b.id);
    if (!b.alive) return { frame: 'ko_faint', mirror: false };
    if (winner) return { frame: 'victory', mirror: false };
    if (b.stunTimer > 0) return { frame: 'stun_hurt', mirror: false };
    if (b.carryingBombId !== null) return { frame: 'carry_walk', mirror };
    if (b.actionTimer > 0) return { frame: `action_${view}` as CharacterFrame, mirror };
    if (b.moving) {
      const step = Math.floor(this.time * 8) % 4;
      const walk = step === 0 ? 'walk_1' : step === 2 ? 'walk_2' : 'idle';
      if (walk === 'idle') return { frame: `idle_${view}` as CharacterFrame, mirror };
      return { frame: `walk_${view}_${walk.slice(-1)}` as CharacterFrame, mirror };
    }
    return { frame: `idle_${view}` as CharacterFrame, mirror };
  }

  private drawBombers(ctx: Ctx2D, state: GameState, alpha: number): void {
    const order = [...state.bombers].sort((a, b) => a.y - b.y);
    for (const b of order) {
      const koShown = !b.alive && b.koTimer < 1.2;
      if (!b.alive && !koShown) continue;
      const dx = b.x - b.prevX;
      const dy = b.y - b.prevY;
      const wrapped = Math.abs(dx) > 2 || Math.abs(dy) > 2;
      const pos = wrapped ? toStage(b.x, b.y) : toStage(b.prevX + dx * alpha, b.prevY + dy * alpha);
      const color = CHARACTERS[b.characterId].color;
      const footY = pos.y + 12;

      if (b.isHuman && b.alive) {
        ctx.strokeStyle = rgba('#fb923c', 0.9);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(pos.x, footY - 1, 12, 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (b.vestTimer > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
        ctx.fillStyle = rgba('#fde047', 0.18 + pulse * 0.2);
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y, 20, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (b.curse) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
        ctx.fillStyle = rgba('#7e22ce', 0.25 + pulse * 0.2);
        ctx.beginPath();
        ctx.ellipse(pos.x, footY - 2, 17, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const blink = b.alive && b.invulnTimer > 0 && b.vestTimer <= 0 && Math.floor(this.time * 14) % 2 === 0;
      const { frame, mirror } = this.bomberFrame(b, state);
      const sheet = this.bank.get({ kind: 'character', id: b.characterId }).canvas;
      const { sx, sy } = cellOrigin('character', frame);
      const boss = b.characterId === 'kafladidristemarmaris';
      const s = (BOMBER_DRAW / CELL) * (boss ? BOSS_DRAW_SCALE : 1);
      const shimmer = b.alive && b.bossTelegraph > 0;
      if (shimmer) {
        // Warp telegraph: a swirling purple aura that tightens as he is about to vanish.
        const k = 1 - b.bossTelegraph / BOSS_WARP_TELEGRAPH_SEC;
        for (let i = 0; i < 6; i++) {
          const a = this.time * 9 + (i * Math.PI * 2) / 6;
          const r = 22 - k * 10;
          this.star(
            ctx,
            pos.x + Math.cos(a) * r,
            pos.y - 8 + Math.sin(a) * r * 0.6,
            3,
            i % 2 ? '#c084fc' : '#f0abfc',
          );
        }
      }
      ctx.save();
      if (blink) ctx.globalAlpha = 0.35;
      if (shimmer) ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(this.time * 24));
      if (!b.alive) {
        ctx.globalAlpha = Math.max(0, 1 - b.koTimer / 1.2);
        if (b.koTimer < 0.25 && Math.floor(this.time * 20) % 2 === 0) ctx.globalAlpha = 0.3;
      }
      ctx.translate(pos.x, footY);
      if (mirror) ctx.scale(-1, 1);
      ctx.drawImage(sheet, sx, sy, CELL, CELL, -FOOT_X * s, -FOOT_Y * s, CELL * s, CELL * s);
      ctx.restore();

      const headY = footY - (boss ? 58 : 40);
      if (b.vestTimer > 0) this.entity(ctx, 'shield_bubble', pos.x, pos.y - 6, 44);
      if (b.carryingBombId !== null) {
        const bomb = state.bombs.find((x) => x.id === b.carryingBombId);
        if (bomb) this.drawBomb(ctx, state, bomb, pos.x, headY + 4, 0.0001);
      }
      if (b.alive && b.stunTimer > 0) {
        for (let i = 0; i < 3; i++) {
          const a = this.time * 6 + (i * Math.PI * 2) / 3;
          this.star(ctx, pos.x + Math.cos(a) * 10, headY + 2 + Math.sin(a) * 3, 3, '#fde047');
        }
      }
      if (b.alive && b.curse) {
        const flick = Math.floor(this.time * 6) % 2 === 0 ? 1 : 0.7;
        ctx.save();
        ctx.globalAlpha = flick;
        this.entity(ctx, 'skull_floating', pos.x + 11, headY - 2 + Math.sin(this.time * 5) * 1.5, 16);
        ctx.restore();
      }
      const intro =
        state.phase === 'round_intro' || (state.phase === 'paused' && state.resumePhase === 'round_intro');
      if (b.isHuman && b.alive && intro) {
        this.entity(ctx, 'p1_arrow', pos.x, headY - 10 + Math.sin(this.time * 8) * 2, 18);
      }
      if (b.alive && !b.isHuman && intro) {
        ctx.font = `800 7px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = color;
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.strokeText('COM', pos.x, headY - 6);
        ctx.fillText('COM', pos.x, headY - 6);
      }
    }
  }

  private star(ctx: Ctx2D, x: number, y: number, r: number, color: string): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

  // --- FX -------------------------------------------------------------------------------------------

  private drawFx(ctx: Ctx2D): void {
    const fxSheet = this.bank.get({ kind: 'flames_fx' }).canvas;
    for (const f of this.fx) {
      const k = f.t / f.life;
      const p = toStage(f.x, f.y);
      ctx.save();
      switch (f.kind) {
        case 'puff':
          ctx.globalAlpha = 1 - k;
          this.fxFrame(ctx, fxSheet, k < 0.5 ? 'puff_1' : 'puff_2', p.x, p.y - k * 6, 26 + k * 14);
          break;
        case 'spark':
          ctx.globalAlpha = 1 - k;
          this.fxFrame(ctx, fxSheet, 'spark_burst', p.x, p.y, 20 + k * 20);
          break;
        case 'ring':
          ctx.strokeStyle = rgba(f.color ?? '#ffffff', 1 - k);
          ctx.lineWidth = 3 * (1 - k) + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6 + k * 18, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'warp':
          ctx.strokeStyle = rgba('#f0abfc', 1 - k);
          ctx.lineWidth = 2;
          for (let i = 0; i < 2; i++) {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y + 4 - k * 16 - i * 6, 12 - i * 3, 4, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        case 'text': {
          ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
          ctx.font = `900 ${f.text === 'K.O.' ? 12 : 10}px ${DISPLAY}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#000000';
          const y = p.y - 18 - k * 14;
          ctx.strokeText(f.text ?? '', p.x, y);
          ctx.fillStyle = f.color ?? '#ffffff';
          ctx.fillText(f.text ?? '', p.x, y);
          break;
        }
        default:
          break;
      }
      ctx.restore();
    }
  }

  // --- Panels ---------------------------------------------------------------------------------------

  private drawPanels(ctx: Ctx2D, state: GameState, hud: HudSnapshot): void {
    for (const side of [0, STAGE_WIDTH - BOARD_OFFSET_X]) {
      const g = ctx.createLinearGradient(side, 0, side + BOARD_OFFSET_X, 0);
      g.addColorStop(0, '#1c1917');
      g.addColorStop(1, '#292524');
      ctx.fillStyle = g;
      ctx.fillRect(side, 0, BOARD_OFFSET_X, STAGE_HEIGHT);
    }
    ctx.fillStyle = '#0c0a09';
    ctx.fillRect(BOARD_OFFSET_X, 0, STAGE_WIDTH - BOARD_OFFSET_X * 2, BOARD_OFFSET_Y);
    ctx.fillRect(
      BOARD_OFFSET_X,
      STAGE_HEIGHT - BOARD_OFFSET_Y,
      STAGE_WIDTH - BOARD_OFFSET_X * 2,
      BOARD_OFFSET_Y,
    );

    for (const id of ['p1', 'cpu1', 'cpu2', 'cpu3'] as BomberId[]) {
      const rect = CARD_RECTS[id];
      const hb = hud.bombers.find((b) => b.id === id);
      const bomber = state.bombers.find((b) => b.id === id);
      ctx.save();
      roundRectPath(ctx, rect.x + 3, rect.y, rect.w - 6, rect.h, 6);
      if (!hb || !bomber) {
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const color = CHARACTERS[hb.characterId].color;
      ctx.fillStyle = mix(color, '#0c0a09', 0.78);
      ctx.fill();
      ctx.strokeStyle = rgba(color, 0.7);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      this.drawCard(ctx, rect, hud, hb, color);
    }
  }

  private drawCard(
    ctx: Ctx2D,
    rect: { x: number; y: number; w: number; h: number },
    hud: HudSnapshot,
    hb: HudSnapshot['bombers'][number],
    color: string,
  ): void {
    const cx = rect.x + rect.w / 2;
    let y = rect.y + 4;
    // Tag.
    ctx.fillStyle = color;
    roundRectPath(ctx, rect.x + 7, y, rect.w - 14, 11, 3);
    ctx.fill();
    ctx.font = `800 8px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0c0a09';
    ctx.fillText(hb.isHuman ? '1P' : `COM${hb.id.slice(-1)}`, cx, y + 6);
    y += 14;

    // Portrait.
    const sheet = this.bank.get({ kind: 'character', id: hb.characterId }).canvas;
    const size = 34;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.fillStyle = mix(color, '#ffffff', 0.15);
    ctx.fill();
    ctx.clip();
    if (!hb.alive) ctx.globalAlpha = 0.4;
    ctx.drawImage(
      sheet,
      PORTRAIT_CROP.sx,
      PORTRAIT_CROP.sy,
      PORTRAIT_CROP.size,
      PORTRAIT_CROP.size,
      cx - size / 2,
      y,
      size,
      size,
    );
    ctx.restore();
    if (!hb.alive) {
      ctx.font = `900 ${hb.respawnIn > 0 ? 14 : 10}px ${DISPLAY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#000';
      ctx.fillStyle = hb.respawnIn > 0 ? '#fde047' : '#f87171';
      const label = hb.respawnIn > 0 ? String(hb.respawnIn) : 'K.O.';
      ctx.strokeText(label, cx, y + size / 2);
      ctx.fillText(label, cx, y + size / 2);
    }
    y += size + 6;

    // Score.
    if (hud.mode === 'battle') {
      for (let i = 0; i < hud.trophiesToWin; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const tx = hud.trophiesToWin === 1 ? cx : cx - 8 + col * 16;
        this.trophy(ctx, tx, y + 6 + row * 15, i < hb.trophies);
      }
      y += Math.ceil(hud.trophiesToWin / 2) * 15 + 4;
      if (hb.maxHp > 1) {
        for (let i = 0; i < hb.maxHp; i++)
          this.heart(ctx, cx + (i - (hb.maxHp - 1) / 2) * 13, y + 5, i < hb.hp);
        y += 14;
      }
    } else {
      this.coin(ctx, 'gold', cx, y + 6, 13);
      ctx.font = `900 11px ${DISPLAY}`;
      ctx.fillStyle = '#fde047';
      ctx.fillText(String(hb.coins), cx, y + 21);
      y += 30;
    }

    // Stats.
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(rect.x + 8, y);
    ctx.lineTo(rect.x + rect.w - 8, y);
    ctx.stroke();
    y += 5;
    const statRow = (icon: () => void, value: string) => {
      icon();
      ctx.font = `800 10px ${DISPLAY}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fafaf9';
      ctx.fillText(value, cx + 1, y + 7);
      ctx.textAlign = 'center';
      y += 16;
    };
    const bombIcon: BombFrame =
      hb.bombKind === 'pierce' ? 'bomb_pierce_1' : hb.bombKind === 'remote' ? 'bomb_remote_1' : 'bomb_std_1';
    statRow(
      () => this.entity(ctx, bombIcon, cx - 9, y + 6, 20),
      `${Math.max(0, hb.bombs - hb.activeBombs)}/${hb.bombs}`,
    );
    statRow(() => this.powerupIcon(ctx, 'fire_up', cx - 9, y + 7, 14), String(hb.range));
    statRow(() => this.powerupIcon(ctx, 'speed_up', cx - 9, y + 7, 14), hb.speed.toFixed(1));

    const powers = hb.powers.filter((p) => p !== 'invincible_vest');
    powers.forEach((p, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      this.powerupIcon(ctx, p, cx - 8 + col * 16, y + 7 + row * 16, 14);
    });
    y += Math.ceil(powers.length / 2) * 16 + 2;
    const bottom = rect.y + rect.h - 22;
    if (hb.curse) {
      drawCurseBadge(ctx, cx - 8, bottom + 9, 16);
      ctx.font = `800 9px ${DISPLAY}`;
      ctx.fillStyle = '#e9d5ff';
      ctx.fillText(`${Math.ceil(hb.curseSeconds)}s`, cx + 10, bottom + 10);
    } else if (hb.vestSeconds > 0) {
      this.powerupIcon(ctx, 'invincible_vest', cx - 8, bottom + 9, 16);
      ctx.font = `800 9px ${DISPLAY}`;
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`${Math.ceil(hb.vestSeconds)}s`, cx + 10, bottom + 10);
    }
  }

  private heart(ctx: Ctx2D, x: number, y: number, full: boolean): void {
    ctx.fillStyle = full ? '#fb7185' : 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.moveTo(x, y + 5);
    ctx.bezierCurveTo(x - 7, y, x - 5, y - 5, x, y - 2);
    ctx.bezierCurveTo(x + 5, y - 5, x + 7, y, x, y + 5);
    ctx.fill();
  }

  private trophy(ctx: Ctx2D, x: number, y: number, won: boolean): void {
    ctx.fillStyle = won ? '#facc15' : 'rgba(255,255,255,0.15)';
    ctx.strokeStyle = won ? '#713f12' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 6);
    ctx.lineTo(x + 5, y - 6);
    ctx.quadraticCurveTo(x + 5, y + 1, x, y + 2);
    ctx.quadraticCurveTo(x - 5, y + 1, x - 5, y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(x - 1, y + 2, 2, 3);
    ctx.fillRect(x - 4, y + 5, 8, 2);
  }

  private drawTimer(ctx: Ctx2D, hud: HudSnapshot): void {
    const r = TIMER_RECT;
    const urgent = hud.hurryUp || hud.tiebreak;
    const flash = urgent && Math.floor(this.time * 3) % 2 === 0;
    ctx.fillStyle = hud.fever ? '#a16207' : flash ? '#991b1b' : '#1c1917';
    roundRectPath(ctx, r.x, r.y - 6, r.w, r.h + 6, 8);
    ctx.fill();
    ctx.strokeStyle = hud.fever ? '#fde047' : urgent ? '#f87171' : '#fb923c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `900 15px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = hud.fever ? '#fef9c3' : '#fafaf9';
    ctx.fillText(formatClock(hud.timeRemaining), r.x + r.w / 2, r.y + r.h / 2 + 1);
  }

  private drawCallouts(ctx: Ctx2D): void {
    const c = this.callouts[this.callouts.length - 1];
    if (!c) return;
    const k = c.t / c.life;
    const intro = Math.min(1, c.t / 0.18);
    const scale = this.reducedMotion ? 1 : 0.6 + 0.4 * intro + (intro >= 1 ? 0 : 0.15);
    const alpha = k > 0.85 ? (1 - k) / 0.15 : 1;
    const cx = BOARD_OFFSET_X + (STAGE_WIDTH - BOARD_OFFSET_X * 2) / 2;
    const cy = STAGE_HEIGHT / 2 - 10;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(BOARD_OFFSET_X, cy - 30, STAGE_WIDTH - BOARD_OFFSET_X * 2, c.sub ? 70 : 56);
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.font = `900 44px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0c0a09';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);
    if (c.sub && c.t > 0.5) {
      ctx.font = `900 20px ${DISPLAY}`;
      ctx.lineWidth = 5;
      ctx.strokeText(c.sub, 0, 30);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(c.sub, 0, 30);
    }
    ctx.restore();
  }
}
