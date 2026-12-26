/**
 * The layered battle draw pipeline on the 4:3 480 x 360 logical canvas (the 480 x 270 playfield sits at the bottom): arena, zones, platforms, items, the
 * dogs' parachute ? block, boss (with rage overlays and the Franken-Clown-Car), hero, projectiles, tide,
 * particles, flash and the intro iris wipe. Purely visual state (particles, shake) lives here; the
 * simulation stays untouched.
 */
import { DOGS, dogImageUrl } from '@shared/dogs';
import { loadedImage } from '@shared/preload';
import {
  BOSS_DOWN_EXIT,
  BOSS_DOWN_STAGGER,
  BOSS_DOWN_TIME,
  type BossExitStyle,
  bossExitPose,
  bossExitStyle,
} from '../engine/bossExit';
import { CHARACTERS } from '../engine/characters';
import {
  ARENA_LEFT,
  ARENA_RIGHT,
  BOSS_SCALE,
  CELL_WORLD,
  COLLAPSE_TIME,
  FINAL_BOSS_SCALE,
  HEADROOM,
  INTRO_TIME,
  INVULN_TIME,
  SMALL_SCALE,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from '../engine/constants';
import type {
  BattleState,
  BossState,
  CharacterId,
  GameEvent,
  PlayerState,
  Projectile,
} from '../engine/types';
import { drawArena, drawBarrier, drawPlatform, drawTide, drawZone } from './arenaRenderer';
import { CLOWN_CAR_SCALE, type Ctx2D } from './proceduralFallback';
import { rageAlpha, rageColor, rageLevel } from './rageEffects';
import {
  type BossFrame,
  CELL,
  FOOT_Y,
  frameCell,
  type HeroFrame,
  type ItemFrame,
  type SheetKey,
} from './sheets';
import { getSpriteBank } from './spriteBank';

type Particle = {
  kind: 'dot' | 'star' | 'ring' | 'shard' | 'label' | 'steam';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
  /** The items-sheet cell a `label` shows (CRIT!, +500). */
  frame?: ItemFrame;
};

/** White items-sheet cells that each particle kind tints with its colour. */
const TINTED_FX: Partial<Record<Particle['kind'], ItemFrame>> = {
  dot: 'fx_spark',
  star: 'fx_star',
  shard: 'fx_shard',
  ring: 'fx_ring',
};

/** Tinted copies of white FX cells, per sheet canvas (a custom sheet loading in starts a fresh cache). */
const tintCache = new WeakMap<CanvasImageSource, Map<string, HTMLCanvasElement>>();

function tintedCell(sheet: CanvasImageSource, frame: ItemFrame, color: string): HTMLCanvasElement {
  let byKey = tintCache.get(sheet);
  if (!byKey || byKey.size > 256) {
    byKey = new Map();
    tintCache.set(sheet, byKey);
  }
  const key = `${frame}|${color}`;
  const cached = byKey.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = CELL;
  c.height = CELL;
  const t = c.getContext('2d');
  if (t) {
    const { col, row } = frameCell('items', frame);
    t.drawImage(sheet, col * CELL, row * CELL, CELL, CELL, 0, 0, CELL, CELL);
    t.globalCompositeOperation = 'multiply';
    t.fillStyle = color;
    t.fillRect(0, 0, CELL, CELL);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(sheet, col * CELL, row * CELL, CELL, CELL, 0, 0, CELL, CELL);
  }
  byKey.set(key, c);
  return c;
}

/** Hero frames where a Powered hero visibly carries their projectile. */
const HOLD_FRAMES = new Set<HeroFrame>([
  'idle_1',
  'idle_2',
  'run_1',
  'run_2',
  'run_3',
  'skid',
  'duck',
  'jump_up',
  'fall_down',
]);

const rainbow = (phase: number) => `hsl(${Math.round((((phase % 1) + 1) % 1) * 360)}, 95%, 62%)`;

const PROJ_FRAMES: Record<string, ItemFrame> = {
  bolt: 'proj_bolt',
  spark: 'proj_bolt',
  soccer: 'proj_soccer',
  golden_ball: 'proj_soccer',
  d20: 'proj_d20',
  d20_boulder: 'proj_d20',
  note: 'proj_note',
  eighth_note: 'proj_note',
  star: 'proj_star',
  splash: 'proj_splash',
  droplet: 'proj_splash',
  card: 'proj_card',
  ring: 'proj_ring',
  heart: 'proj_heart',
  mug: 'proj_mug',
  chaos: 'proj_chaos',
  steam: 'steam_puff',
  espresso: 'espresso',
  slime: 'slime',
  arrow: 'arrow',
  potion: 'potion',
  pumpkin: 'pumpkin',
  coconut: 'coconut',
  beach_ball: 'beach_ball',
  stability_ball: 'stability_ball',
  umbrella: 'umbrella',
  plushie: 'plushie',
  mimic: 'mimic',
  coin_box: 'coin_box',
  plushie_box: 'plushie_box',
  soundwave: 'soundwave',
  chorus: 'chorus',
  shockwave: 'shockwave',
};

const dogImages = new Map<string, HTMLImageElement | null>();

function dogImage(index: number): HTMLImageElement | null {
  const dog = DOGS[index % DOGS.length];
  if (!dogImages.has(dog.id)) {
    const url = dogImageUrl(dog.id);
    let img: HTMLImageElement | null = url ? (loadedImage(url) ?? null) : null;
    if (url && !img) {
      img = new Image();
      img.src = url;
    }
    dogImages.set(dog.id, img);
  }
  const img = dogImages.get(dog.id) ?? null;
  return img?.complete && img.naturalWidth > 0 ? img : null;
}

export type RenderOptions = { reducedMotion: boolean; paused: boolean };

export class BattleRenderer {
  private particles: Particle[] = [];
  private shake = 0;
  private shakeMag = 0;
  private flash = 0;
  private time = 0;
  private scratch: HTMLCanvasElement;
  private scratchCtx: CanvasRenderingContext2D | null;
  private steamAccum = 0;
  private downAccum = 0;
  private lastDownT = 0;
  private roll: { value: number; life: number } | null = null;

  constructor() {
    this.scratch = document.createElement('canvas');
    this.scratch.width = CELL;
    this.scratch.height = CELL;
    this.scratchCtx = this.scratch.getContext('2d');
  }

  reset(): void {
    this.particles = [];
    this.shake = 0;
    this.flash = 0;
    this.roll = null;
  }

  /** Turns simulation events into particles, shake and flashes. */
  onEvents(events: readonly GameEvent[], s: BattleState, reducedMotion: boolean): void {
    for (const e of events) {
      switch (e.type) {
        case 'land':
          this.burst(s.player.x, s.player.y, 3, 'rgba(255,255,255,0.7)', 40, 'dot', 0.3);
          break;
        case 'stomp':
          this.burst(e.x, e.y, 8, '#fde047', 110, 'star', 0.5);
          this.kick(2, 0.15, reducedMotion);
          break;
        case 'spin_bounce':
          this.ring(e.x, e.y, '#f8fafc');
          break;
        case 'bonk':
          this.burst(e.x, e.y, 4, '#fde047', 60, 'dot', 0.3);
          break;
        case 'boss_hit':
          this.burst(e.x, e.y, e.source === 'stomp' ? 10 : 4, CHARACTERS[s.boss.id].color, 120, 'dot', 0.45);
          break;
        case 'crit':
          this.label(e.x, e.y - 10, 'fx_crit');
          break;
        case 'clink':
          this.burst(e.x, e.y, 4, '#cbd5e1', 90, 'dot', 0.25);
          break;
        case 'phase_shift':
          this.flash = 0.18;
          this.kick(4, 0.35, reducedMotion);
          this.burst(e.x, e.y - 20, 16, '#f87171', 160, 'shard', 0.8);
          break;
        case 'slam':
          this.kick(3, 0.25, reducedMotion);
          for (let i = 0; i < 6; i++)
            this.burst(e.x + (i - 3) * 14, s.floorY, 1, 'rgba(255,255,255,0.6)', 30, 'dot', 0.4);
          break;
        case 'teleport':
          this.burst(e.fromX, e.fromY - 20, 10, '#fb923c', 90, 'star', 0.5);
          this.burst(e.x, e.y - 20, 10, '#fb923c', 90, 'star', 0.5);
          break;
        case 'player_hurt':
          this.ring(s.player.x, s.player.y - 12, '#ef4444');
          this.kick(2, 0.15, reducedMotion);
          break;
        case 'stunned':
          this.burst(s.player.x, s.player.y - 26, 4, '#fde047', 30, 'star', 0.6);
          break;
        case 'block_pop':
          this.burst(e.x, e.y, 8, '#facc15', 90, 'star', 0.5);
          break;
        case 'bonus':
          this.label(e.x, e.y, 'fx_bonus');
          break;
        case 'power_up':
          if (e.kind === 'brigadeiro') {
            this.flash = 0.12;
            for (let i = 0; i < 6; i++)
              this.burst(s.player.x, s.player.y - 14, 3, rainbow(i / 6), 120, 'star', 0.8);
          } else
            this.burst(s.player.x, s.player.y - 14, 12, CHARACTERS[s.player.heroId].color, 90, 'star', 0.6);
          break;
        case 'star_smash':
          this.burst(e.x, e.y, 6, rainbow(this.time), 90, 'star', 0.4);
          break;
        case 'star_end':
          if (e.touched) this.ring(s.player.x, s.player.y - 14, '#fde047');
          break;
        case 'boss_defeated':
          this.flash = 0.25;
          this.kick(5, 0.5, reducedMotion);
          this.burst(e.x, e.y - 20, 24, '#fde047', 180, 'star', 1);
          this.downAccum = 0;
          this.lastDownT = 0;
          break;
        case 'boss_exit': {
          const color = CHARACTERS[s.boss.id].color;
          this.flash = 0.25;
          this.kick(7, 0.45, reducedMotion);
          this.ring(e.x, e.y, '#ffffff');
          this.burst(e.x, e.y, 28, color, 220, 'shard', 1.1);
          this.burst(e.x, e.y, 18, '#fde047', 200, 'star', 1.2);
          if (e.style === 'poof') this.smoke(e.x, e.y, 10, 34);
          else if (e.style === 'blast_off') this.smoke(e.x, s.floorY - 6, 5, 22);
          break;
        }
        case 'collapse':
          this.kick(5, 1.2, reducedMotion);
          break;
        case 'dm_roll':
          this.roll = { value: e.roll, life: 1.2 };
          break;
        case 'checkpoint':
          this.ring(s.player.x, s.player.y - 12, '#22c55e');
          break;
        default:
          break;
      }
    }
  }

  private kick(mag: number, time: number, reducedMotion: boolean): void {
    if (reducedMotion) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shake = Math.max(this.shake, time);
  }

  private burst(
    x: number,
    y: number,
    n: number,
    color: string,
    speed: number,
    kind: Particle['kind'],
    life: number,
  ): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      this.particles.push({
        kind,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.3,
        life,
        max: life,
        color,
        size: kind === 'star' ? 3 : kind === 'shard' ? 4 : 1.6,
        gravity: kind === 'dot' || kind === 'shard' ? 300 : 120,
      });
    }
  }

  private ring(x: number, y: number, color: string): void {
    this.particles.push({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0.35,
      max: 0.35,
      color,
      size: 4,
      gravity: 0,
    });
  }

  private smoke(x: number, y: number, n: number, size: number): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const v = 30 + Math.random() * 40;
      this.particles.push({
        kind: 'steam',
        x: x + Math.cos(a) * 6,
        y: y + Math.sin(a) * 6,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.6 - 12,
        life: 0.9 + Math.random() * 0.4,
        max: 1.3,
        color: '#fff',
        size: size * (0.7 + Math.random() * 0.5),
        gravity: -10,
      });
    }
  }

  /** The knockout's stagger pops and the topple's floor thud, timed off the battle clock. */
  private knockoutEffects(
    s: BattleState,
    style: BossExitStyle,
    tDown: number,
    size: number,
    dt: number,
    reducedMotion: boolean,
  ): void {
    const b = s.boss;
    const prev = this.lastDownT;
    this.lastDownT = tDown;
    if (tDown < BOSS_DOWN_STAGGER) {
      this.downAccum += dt;
      while (this.downAccum >= 0.13) {
        this.downAccum -= 0.13;
        const px = b.x + (Math.random() - 0.5) * size * 0.6;
        const py = b.y - Math.random() * size * 0.7;
        this.burst(px, py, 6, Math.random() < 0.5 ? '#fde047' : '#fb923c', 110, 'dot', 0.4);
        this.burst(px, py, 2, '#ffffff', 60, 'star', 0.35);
        this.kick(2, 0.12, reducedMotion);
      }
    }
    if (style === 'topple') {
      const thud = BOSS_DOWN_STAGGER + BOSS_DOWN_EXIT * 0.4;
      if (prev < thud && tDown >= thud) {
        this.kick(6, 0.35, reducedMotion);
        this.smoke(b.x - b.facing * size * 0.35, s.floorY - 4, 8, 20);
        this.burst(b.x - b.facing * size * 0.35, s.floorY - 2, 12, '#d6d3d1', 120, 'dot', 0.6);
      }
      const sink = BOSS_DOWN_STAGGER + BOSS_DOWN_EXIT * 0.55;
      if (tDown > sink && tDown < BOSS_DOWN_STAGGER + BOSS_DOWN_EXIT && Math.random() < 0.4)
        this.burst(b.x - b.facing * size * 0.35, s.floorY - 1, 1, '#a8a29e', 60, 'dot', 0.4);
    }
  }

  /** Blast-off: the boss ends as a twinkle in the sky (classic "ding"). */
  private drawTwinkle(ctx: Ctx2D, b: BossState, tDown: number, size: number, reducedMotion: boolean): void {
    const since = tDown - (BOSS_DOWN_STAGGER + BOSS_DOWN_EXIT);
    if (since < 0 || since > 0.8) return;
    const end = bossExitPose('blast_off', BOSS_DOWN_STAGGER + BOSS_DOWN_EXIT * 0.999, b.facing);
    const x = Math.max(ARENA_LEFT + 24, Math.min(ARENA_RIGHT - 24, b.x + end.dx));
    const y = Math.max(52, b.y + end.dy - size * 0.2);
    const k = since / 0.8;
    const r = (reducedMotion ? 8 : 5 + Math.sin(k * Math.PI) * 12) * (1 - k * 0.3);
    this.drawItemFrame(ctx, 'fx_twinkle', x, y, r * 2.9, reducedMotion ? 0 : k * 3, 1 - k * k);
  }

  private label(x: number, y: number, frame: ItemFrame): void {
    this.particles.push({
      kind: 'label',
      x,
      y,
      vx: 0,
      vy: -30,
      life: 0.9,
      max: 0.9,
      color: '#fff',
      size: 32,
      gravity: 0,
      frame,
    });
  }

  private step(dt: number): void {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt);
    if (this.shake === 0) this.shakeMag = 0;
    this.flash = Math.max(0, this.flash - dt);
    if (this.roll) {
      this.roll.life -= dt;
      if (this.roll.life <= 0) this.roll = null;
    }
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  render(ctx: Ctx2D, s: BattleState, frameDt: number, opts: RenderOptions): void {
    const { reducedMotion, paused } = opts;
    if (!paused) this.step(frameDt);
    const t = this.time;
    ctx.save();
    if (this.shake > 0 && !paused) {
      ctx.translate((Math.random() - 0.5) * this.shakeMag * 2, (Math.random() - 0.5) * this.shakeMag * 2);
    }
    // World y = 0 sits HEADROOM down the 4:3 view; the extra sky above the playfield is open space.
    ctx.translate(0, HEADROOM);
    drawArena(ctx, s, t, reducedMotion);
    this.drawCollapseFloor(ctx, s);
    for (const z of s.zones)
      if (z.kind !== 'wave' && z.kind !== 'lava') drawZone(ctx, z, t, reducedMotion, s.floorY);
    for (const pl of s.platforms) drawPlatform(ctx, pl);
    if (s.axe)
      this.drawItemFrame(
        ctx,
        'glowing_axe',
        s.axe.x,
        s.axe.y - 14,
        28,
        0,
        reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(t * 6),
      );
    if (s.barrierX !== null) drawBarrier(ctx, s.barrierX, s.floorY, t, reducedMotion);
    this.drawItems(ctx, s, t);
    this.drawBlock(ctx, s, t, reducedMotion);
    this.drawBoss(ctx, s, frameDt, paused, reducedMotion);
    this.drawPlayer(ctx, s.player, s, t, paused, reducedMotion);
    for (const p of s.projectiles) this.drawProjectile(ctx, p);
    for (const z of s.zones)
      if (z.kind === 'wave' || z.kind === 'lava') drawZone(ctx, z, t, reducedMotion, s.floorY);
    drawTide(ctx, s, t, reducedMotion);
    this.drawParticles(ctx);
    if (this.roll) this.drawRoll(ctx, s.boss, this.roll.value);
    ctx.restore();
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(reducedMotion ? 0.3 : 0.8) * (this.flash / 0.25)})`;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    }
    if (s.phase === 'intro') this.drawIris(ctx, s, reducedMotion);
  }

  // --------------------------------------------------------------------------------------------
  // Sprites
  // --------------------------------------------------------------------------------------------

  private drawCell(
    ctx: Ctx2D,
    key: SheetKey,
    frame: string,
    x: number,
    feetY: number,
    size: number,
    facing: number,
    tint?: { color: string; alpha: number },
    rotate = 0,
  ): void {
    const sheet = getSpriteBank().get(key).canvas;
    const { col, row } = frameCell(key.kind, frame);
    let source: CanvasImageSource = sheet;
    let sx = col * CELL;
    let sy = row * CELL;
    if (tint && tint.alpha > 0 && this.scratchCtx) {
      const sc = this.scratchCtx;
      sc.globalCompositeOperation = 'source-over';
      sc.clearRect(0, 0, CELL, CELL);
      sc.drawImage(sheet, sx, sy, CELL, CELL, 0, 0, CELL, CELL);
      sc.globalCompositeOperation = 'source-atop';
      sc.globalAlpha = tint.alpha;
      sc.fillStyle = tint.color;
      sc.fillRect(0, 0, CELL, CELL);
      sc.globalAlpha = 1;
      sc.globalCompositeOperation = 'source-over';
      source = this.scratch;
      sx = 0;
      sy = 0;
    }
    ctx.save();
    ctx.translate(x, feetY);
    if (rotate) ctx.rotate(rotate);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(source, sx, sy, CELL, CELL, -size / 2, -(FOOT_Y / CELL) * size, size, size);
    ctx.restore();
  }

  private drawItemFrame(
    ctx: Ctx2D,
    frame: ItemFrame,
    x: number,
    y: number,
    size: number,
    angle = 0,
    alpha = 1,
  ): void {
    const sheet = getSpriteBank().get({ kind: 'items' }).canvas;
    const { col, row } = frameCell('items', frame);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.drawImage(sheet, col * CELL, row * CELL, CELL, CELL, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  private heroFrame(p: PlayerState, s: BattleState): HeroFrame {
    if (p.ko || s.phase === 'lost') return 'ko';
    if (s.phase === 'won' || s.phase === 'axe_collapse') return 'victory';
    if (
      s.phase === 'boss_down' &&
      s.phaseTimer >= BOSS_DOWN_STAGGER + BOSS_DOWN_EXIT * 0.5 &&
      p.grounded &&
      Math.abs(p.vx) < 8 &&
      p.throwTimer <= 0
    )
      return 'victory';
    if (p.stunTimer > 0 || p.invulnTimer > INVULN_TIME - 0.35) return 'hurt';
    if (p.throwTimer > 0) return 'fire_throw';
    if (!p.grounded && p.spinning) return Math.floor(p.animTime * 14) % 2 ? 'spin_2' : 'spin_1';
    if (p.ducking) return 'duck';
    if (!p.grounded) return p.vy < 0 ? 'jump_up' : 'fall_down';
    if (Math.abs(p.vx) > 40 && Math.sign(p.vx) !== p.facing) return 'skid';
    if (Math.abs(p.vx) > 8) {
      const cycle: HeroFrame[] = ['run_1', 'run_2', 'run_3', 'run_2'];
      return cycle[Math.floor(p.animTime * (6 + Math.abs(p.vx) / 14)) % 4];
    }
    return Math.floor(p.animTime * 2) % 2 ? 'idle_2' : 'idle_1';
  }

  private drawPlayer(
    ctx: Ctx2D,
    p: PlayerState,
    s: BattleState,
    t: number,
    paused: boolean,
    reducedMotion: boolean,
  ): void {
    if (p.invulnTimer > 0 && !p.ko && Math.floor(p.invulnTimer * 12) % 2 === 0) return;
    const scale = p.tier === 'small' ? SMALL_SCALE : 1;
    const size = CELL_WORLD * scale;
    const starred = p.starTimer > 0 && !p.ko;
    if (starred && !paused && Math.random() < 0.35)
      this.burst(
        p.x + (Math.random() - 0.5) * 18,
        p.y - Math.random() * size * 0.8,
        1,
        rainbow(t * 3 + Math.random()),
        14,
        'star',
        0.5,
      );
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, groundBelow(s, p.x, p.y), 7 * scale, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    const frame = this.heroFrame(p, s);
    // Star: a rainbow flicker that speeds up in the last two seconds.
    const ending = p.starTimer < 2;
    const tint = starred
      ? {
          color: rainbow(t * (ending ? 6 : 3)),
          alpha: reducedMotion ? 0.35 : ending && Math.floor(t * 12) % 2 ? 0.15 : 0.55,
        }
      : undefined;
    if (starred) this.drawStarOrbit(ctx, p, size, t, reducedMotion, 'back');
    this.drawCell(ctx, { kind: 'hero', id: p.heroId }, frame, p.x, p.y + 1, size, p.facing, tint);
    if (starred) this.drawStarOrbit(ctx, p, size, t, reducedMotion, 'front');
    if (p.tier === 'powered' && HOLD_FRAMES.has(frame)) {
      // Powered: the hero carries their projectile, ready to throw (drawn over the sheet, no extra cells).
      const duck = frame === 'duck' ? size * 0.16 : 0;
      const bob = frame === 'idle_2' || frame === 'run_2' ? 0.6 : 0;
      this.drawItemFrame(
        ctx,
        PROJ_FRAMES[CHARACTERS[p.heroId].projectile] ?? 'proj_chaos',
        p.x + p.facing * size * 0.27,
        p.y - size * 0.36 + duck + bob,
        size * 0.42,
      );
    }
    if (frame === 'spin_1' || frame === 'spin_2') {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - size * 0.35, size * 0.42, 3, 0, t * 20, t * 20 + Math.PI * 1.2);
      ctx.stroke();
    }
  }

  private bossFrame(b: BossState, s: BattleState): BossFrame {
    if (s.phase === 'boss_down' && s.phaseTimer < BOSS_DOWN_STAGGER) return 'hurt_recoil';
    // The `defeated` cell already lies down, so the topple and the poof animate the upright recoil.
    if (s.phase === 'boss_down') return bossExitStyle(b.id) === 'blast_off' ? 'defeated' : 'hurt_recoil';
    if (b.state === 'defeated' || s.phase === 'won' || s.phase === 'axe' || s.phase === 'axe_collapse')
      return 'defeated';
    if (s.phase === 'intro') return 'rage_roar';
    if (b.state === 'phase_shift') return 'rage_roar';
    if (b.shell) return 'invuln_shell';
    if (b.state === 'recoil') return 'hurt_recoil';
    if (b.hop) return b.hop.time < b.hop.duration / 2 ? 'jump_up' : 'fall_down';
    const flip = Math.floor(this.time * 5) % 2;
    switch (b.state) {
      case 'telegraph':
        return flip ? 'telegraph_2' : 'telegraph_1';
      case 'attack':
        return Math.floor(b.attackTime * 6) % 2 ? 'attack_2' : 'attack_1';
      case 'move':
        return flip ? 'move_2' : 'move_1';
      case 'opening':
        return b.moveId === 'wink_pose' ? 'special_pose' : flip ? 'idle_2' : 'idle_1';
      default:
        return Math.floor(this.time * 2 * rageLevel(b.phase, b.isFinal).bob) % 2 ? 'idle_2' : 'idle_1';
    }
  }

  private drawBoss(ctx: Ctx2D, s: BattleState, dt: number, paused: boolean, reducedMotion: boolean): void {
    const b = s.boss;
    const size = CELL_WORLD * (b.isFinal ? FINAL_BOSS_SCALE : BOSS_SCALE);
    const rage = rageLevel(b.phase, b.isFinal);
    const t = this.time;
    let x = b.x;
    let y = b.y;
    let rot = 0;
    if (rage.jitter > 0 && !reducedMotion && !paused && b.state !== 'defeated') {
      x += (Math.random() - 0.5) * rage.jitter * 2;
      y += (Math.random() - 0.5) * rage.jitter;
    }
    if (s.phase === 'axe_collapse') {
      const fall = Math.max(0, s.phaseTimer - 0.5);
      y += fall * fall * 140;
      rot = reducedMotion ? 0 : fall * 3;
      if (fall > 0) {
        this.drawItemFrame(ctx, 'proj_d20', b.x - 18, y - 30 - fall * 20, 14, fall * 5);
        this.drawItemFrame(ctx, 'proj_d20', b.x + 16, y - 24 - fall * 26, 14, -fall * 4);
        this.drawItemFrame(ctx, 'proj_mug', b.x + 4, y - 50 - fall * 30, 18, fall * 3);
      }
    }
    let scale = 1;
    let downFlash = 0;
    let clipToFloor = false;
    const knockedOut = !b.isFinal && (s.phase === 'boss_down' || s.phase === 'won');
    if (knockedOut) {
      const tDown = s.phase === 'won' ? BOSS_DOWN_TIME : s.phaseTimer;
      const style = bossExitStyle(b.id);
      const pose = bossExitPose(style, tDown, b.facing, reducedMotion);
      if (!paused && s.phase === 'boss_down') this.knockoutEffects(s, style, tDown, size, dt, reducedMotion);
      if (style === 'blast_off') this.drawTwinkle(ctx, b, tDown, size, reducedMotion);
      if (pose.alpha <= 0) return;
      scale = pose.scale;
      rot = pose.rot;
      downFlash = pose.flash;
      clipToFloor = pose.clipToFloor;
      x += pose.dx;
      y += pose.dy;
      if (style !== 'topple' && rot) {
        // Spin around the body's middle rather than the feet.
        const h = size * scale * 0.4;
        x -= Math.sin(rot) * h;
        y += -h + Math.cos(rot) * h;
      }
    }
    const drawSize = size * scale;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    if (s.phase !== 'axe_collapse' && (!knockedOut || (scale > 0.9 && Math.abs(y - b.y) < 20))) {
      ctx.beginPath();
      ctx.ellipse(b.x, groundBelow(s, b.x, b.y), b.width * 0.55, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.inClownCar) this.drawClownCar(ctx, x, y, t, reducedMotion, 'back');
    const frame = this.bossFrame(b, s);
    const key: SheetKey = { kind: 'boss', id: b.id };
    if (rage.outline && b.state !== 'defeated' && (reducedMotion || Math.floor(t * 12) % 3 !== 0)) {
      const outline = { color: '#f97316', alpha: 1 };
      for (const [ox, oy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ])
        this.drawCell(ctx, key, frame, x + ox, y + oy, size, b.facing, outline, rot);
    }
    const flashing = b.hitFlash > 0 && Math.floor(b.hitFlash * 30) % 2 === 0;
    const invuln =
      b.invulnTimer > 0 && b.state !== 'defeated' && !reducedMotion && Math.floor(t * 16) % 2 === 0;
    const tint =
      downFlash > 0
        ? { color: '#ffffff', alpha: reducedMotion ? downFlash * 0.5 : downFlash }
        : flashing
          ? { color: '#ffffff', alpha: 0.85 }
          : { color: rageColor(rage, t), alpha: rageAlpha(rage, t, reducedMotion) };
    ctx.save();
    if (clipToFloor) {
      ctx.beginPath();
      ctx.rect(ARENA_LEFT - 200, -200, ARENA_RIGHT - ARENA_LEFT + 400, s.floorY + 200);
      ctx.clip();
    }
    if (invuln) ctx.globalAlpha = 0.65;
    this.drawCell(ctx, key, frame, x, y, drawSize, b.facing, tint, rot);
    ctx.restore();
    if (b.inClownCar) this.drawClownCar(ctx, x, y, t, reducedMotion, 'front');
    // Anger vein and ear steam.
    const headX = x + b.facing * size * 0.12;
    const headY = y - size * 0.62;
    if (
      b.state !== 'defeated' &&
      (rage.vein === 'always' || (rage.vein === 'windup' && b.state === 'telegraph'))
    )
      this.drawItemFrame(ctx, 'anger_vein', headX + b.facing * size * 0.12, headY - size * 0.1, size * 0.28);
    if (!paused && rage.steam > 0 && b.state !== 'defeated') {
      this.steamAccum += dt * rage.steam;
      while (this.steamAccum >= 1) {
        this.steamAccum -= 1;
        this.particles.push({
          kind: 'steam',
          x: headX - b.facing * size * 0.15,
          y: headY,
          vx: -b.facing * 12,
          vy: -26,
          life: 0.8,
          max: 0.8,
          color: '#fff',
          size: size * 0.22,
          gravity: 0,
        });
      }
    }
  }

  private drawProjectile(ctx: Ctx2D, p: Projectile): void {
    if (p.dead) return;
    const frame = PROJ_FRAMES[p.kind] ?? 'proj_chaos';
    const d = p.radius * 2;
    if (p.owner === 'player') {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.crit || p.kind === 'golden_ball') {
      ctx.fillStyle = 'rgba(250,204,21,0.45)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Arrows point along their flight; sound waves face the way they travel.
    const angle = p.kind === 'arrow' ? Math.atan2(p.vy, p.vx) : p.angle;
    const flip = p.kind === 'soundwave' && p.vx < 0;
    ctx.save();
    if (flip) {
      ctx.translate(p.x * 2, 0);
      ctx.scale(-1, 1);
    }
    this.drawItemFrame(ctx, frame, p.x, p.y, d * 2.4, angle, p.kind === 'steam' ? 0.85 : 1);
    ctx.restore();
    if (p.kind === 'golden_ball') {
      ctx.fillStyle = 'rgba(250,204,21,0.45)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Four sparkles circling an invincible (Brigadeiro) hero; the far half is drawn behind the sprite. */
  private drawStarOrbit(
    ctx: Ctx2D,
    p: PlayerState,
    size: number,
    t: number,
    reducedMotion: boolean,
    half: 'back' | 'front',
  ): void {
    const cy = p.y - size * 0.42;
    const spin = reducedMotion ? t * 1.5 : t * 6;
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      const front = Math.sin(a) > 0;
      if (front !== (half === 'front')) continue;
      const twinkle = reducedMotion ? 1 : 0.75 + Math.sin(t * 10 + i) * 0.25;
      this.drawItemFrame(
        ctx,
        'sparkle',
        p.x + Math.cos(a) * size * 0.42,
        cy + Math.sin(a) * size * 0.12,
        (front ? 13 : 10) * twinkle,
        reducedMotion ? 0 : t * 3,
        front ? 1 : 0.6,
      );
    }
  }

  /** Phase 4's flying Franken-Clown-Car: the cape behind the boss, the car (two thruster-flame frames) in front. */
  private drawClownCar(
    ctx: Ctx2D,
    x: number,
    y: number,
    t: number,
    reducedMotion: boolean,
    layer: 'back' | 'front',
  ): void {
    const bob = reducedMotion ? 0 : Math.sin(t * 4) * 1.5;
    const frame =
      layer === 'back'
        ? 'clown_car_cape'
        : reducedMotion || Math.floor(t * 20) % 2
          ? 'clown_car_1'
          : 'clown_car_2';
    // The car's centre sits 2 px left and 1 px above its old anchor (y - 6 + 7).
    this.drawItemFrame(ctx, frame, x - 2, y + 1 + bob, CELL / CLOWN_CAR_SCALE);
  }

  private drawItems(ctx: Ctx2D, s: BattleState, t: number): void {
    for (const item of s.items) {
      const bob = item.grounded ? Math.sin(t * 5 + item.id) * 1 : 0;
      if (item.kind === 'brigadeiro')
        this.drawItemFrame(ctx, 'brigadeiro', item.x, item.y - 10 + bob * 2, 24, Math.sin(t * 4) * 0.15);
      else if (item.kind === 'coin') {
        // A spinning coin: squash the sprite horizontally.
        ctx.save();
        ctx.translate(item.x, item.y - 5 + bob);
        ctx.scale(0.35 + Math.abs(Math.sin(t * 6)) * 0.65, 1);
        this.drawItemFrame(ctx, 'coin', 0, 0, 16);
        ctx.restore();
      } else this.drawItemFrame(ctx, item.kind, item.x, item.y - 8 + bob, 22);
    }
  }

  private drawBlock(ctx: Ctx2D, s: BattleState, t: number, reducedMotion: boolean): void {
    const q = s.block;
    if (!q) return;
    if (q.state === 'drop') {
      // Parachute and dog above the block.
      const sway = reducedMotion ? 0 : Math.sin(t * 3) * 2;
      const cx = q.x + sway;
      const top = q.y - 52;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, top, 18, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx, top);
        ctx.arc(
          cx,
          top,
          18,
          Math.PI + (i * 2 + 0.5) * (Math.PI / 6),
          Math.PI + (i * 2 + 1.5) * (Math.PI / 6),
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(cx - 17, top);
      ctx.lineTo(q.x - 6, q.y - 26);
      ctx.moveTo(cx + 17, top);
      ctx.lineTo(q.x + 6, q.y - 26);
      ctx.stroke();
      const img = dogImage(q.dog);
      if (img) ctx.drawImage(img, q.x - 11, q.y - 34, 22, 22);
      else {
        ctx.fillStyle = DOGS[q.dog % DOGS.length].coat;
        ctx.beginPath();
        ctx.arc(q.x, q.y - 22, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.fillRect(q.x - 3, q.y - 24, 1.5, 1.5);
        ctx.fillRect(q.x + 2, q.y - 24, 1.5, 1.5);
      }
    }
    const frame: ItemFrame = Math.floor(t * 3) % 2 ? 'q_block_2' : 'q_block_1';
    this.drawItemFrame(ctx, frame, q.x, q.y, 24);
  }

  private drawCollapseFloor(ctx: Ctx2D, s: BattleState): void {
    if (s.phase !== 'axe_collapse') return;
    // Bridge tiles drop one after another from the axe back toward the left.
    const k = s.phaseTimer / COLLAPSE_TIME;
    ctx.fillStyle = '#020617';
    for (let x = ARENA_LEFT; x < ARENA_RIGHT; x += 16) {
      const order = (ARENA_RIGHT - x) / (ARENA_RIGHT - ARENA_LEFT);
      const local = Math.max(0, k * 1.6 - order);
      if (local <= 0) continue;
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(x, s.floorY, 16, 12);
      ctx.fillStyle = '#6b7280';
      ctx.fillRect(x + 1, s.floorY + local * local * 200, 14, 8);
    }
  }

  private drawParticles(ctx: Ctx2D): void {
    const sheet = getSpriteBank().get({ kind: 'items' }).canvas;
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'steam') {
        this.drawItemFrame(ctx, 'steam_puff', p.x, p.y, p.size * (1.4 - a * 0.4), 0, a * 0.8);
        continue;
      }
      if (p.kind === 'label') {
        if (p.frame) this.drawItemFrame(ctx, p.frame, p.x, p.y, p.size, 0, a);
        continue;
      }
      const frame = TINTED_FX[p.kind];
      if (!frame) continue;
      // Cell art: spark glow r 30, star r 40, shard 84 long, ring r 48 (of a 128 px cell).
      const size =
        p.kind === 'dot'
          ? p.size * 4
          : p.kind === 'star'
            ? p.size * 3.2
            : p.kind === 'shard'
              ? p.size * 1.6
              : (p.size + (1 - a) * 18) * 2.67;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      if (p.kind === 'shard') ctx.rotate(p.life * 12);
      ctx.drawImage(tintedCell(sheet, frame, p.color), -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private drawRoll(ctx: Ctx2D, b: BossState, value: number): void {
    const x = b.x;
    const y = b.y - b.height - 34;
    this.drawItemFrame(ctx, 'proj_d20', x, y, 40);
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111';
    ctx.strokeText(String(value), x, y + 4);
    ctx.fillStyle = '#fff';
    ctx.fillText(String(value), x, y + 4);
  }

  private drawIris(ctx: Ctx2D, s: BattleState, reducedMotion: boolean): void {
    const k = Math.min(1, s.phaseTimer / (INTRO_TIME * 0.6));
    if (k >= 1) return;
    if (reducedMotion) {
      ctx.fillStyle = `rgba(0,0,0,${1 - k})`;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      return;
    }
    const r = k * Math.hypot(VIEW_WIDTH, VIEW_HEIGHT) * 0.6;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.arc(s.player.x, s.player.y - 14 + HEADROOM, Math.max(0.1, r), 0, Math.PI * 2, true);
    ctx.fill('evenodd');
  }
}

/** Ground height under (x, y): the floor or a platform top just below. */
function groundBelow(s: BattleState, x: number, y: number): number {
  let best = s.floorY;
  for (const pl of s.platforms) {
    if (Math.abs(x - pl.x) <= pl.w / 2 && pl.y >= y - 1 && pl.y < best) best = pl.y;
  }
  return best;
}

export function heroColor(id: CharacterId): string {
  return CHARACTERS[id].color;
}
