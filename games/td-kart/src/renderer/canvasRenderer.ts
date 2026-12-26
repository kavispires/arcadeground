/**
 * Draws one race frame into the 384x288 canvas: sky -> Mode 7 floor -> depth-sorted billboards -> FX.
 * Reads engine state only; interpolates between fixed steps with `alpha`.
 */
import {
  HORIZON_Y,
  MAX_DRAW_DEPTH,
  PAO_BLAST_RADIUS,
  PAO_FLIGHT_Z,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from '../engine/constants';
import { hazardPosition } from '../engine/items';
import { BOSS_ID } from '../engine/racers';
import { humanKart, trackOf } from '../engine/simulation';
import { lanePoint, type Track } from '../engine/tracks';
import type { GameEvent, KartState, Projectile, RaceState } from '../engine/types';
import { BillboardQueue } from './billboards';
import { aimCamera, type Camera, makeCamera, type Projected, project, wrapAngle } from './camera';
import { rgba32 } from './color';
import { Mode7Floor } from './mode7';
import type { Ctx2D } from './proceduralFallback';
import {
  directionFrame,
  frameCell,
  ITEM_FRAMES,
  KART_CELL_WORLD,
  type KartFrame,
  OBJECT_CELL_WORLD,
  type ObjectFrame,
  OFFICIAL_CELL,
  PROP_FRAME,
  RESCUE_LINE_START,
  RESCUE_OFFICIAL_WIDTH_PCT,
} from './sheets';
import { drawSky, skyLayers } from './sky';
import { getSpriteBank, type SpriteBank } from './spriteBank';
import { floorTexture } from './trackTexture';

type Particle = {
  x: number;
  y: number;
  z: number;
  vz: number;
  life: number;
  max: number;
  frame: ObjectFrame;
  size: number;
};

const MAX_PARTICLES = 96;
/** Kafladidristemarmaris's kart is drawn 25% bigger (on top of the boss's own 1.35× in the Showdown); the hitbox is unchanged. */
const KAFLA_SPRITE_SCALE = 1.25;

export type RenderOptions = { reducedMotion: boolean };

export class RaceRenderer {
  private readonly floor = new Mode7Floor();
  private readonly cam: Camera = makeCamera();
  private readonly queue = new BillboardQueue();
  private readonly tmp: Projected = { sx: 0, sy: 0, scale: 0, depth: 0 };
  private readonly bank: SpriteBank = getSpriteBank();
  private camAngle: number | null = null;
  private time = 0;
  private shake = 0;
  private particles: Particle[] = [];
  private itemFlash = new Map<string, number>();
  private fogColor = 0;
  private trackId = '';

  /** Feed the frame's drained engine events (sparks, bursts, shake). */
  onEvents(state: RaceState, events: readonly GameEvent[], opts: RenderOptions): void {
    const human = humanKart(state);
    for (const e of events) {
      switch (e.type) {
        case 'hit':
        case 'spin': {
          const k = state.karts.find((q) => q.id === e.kartId);
          if (k) this.spawn(k.x, k.y, 6, 'hit_burst', 0.35, 14);
          if (human && e.kartId === human.id && !opts.reducedMotion) this.shake = 0.3;
          break;
        }
        case 'wall':
          if (human && e.kartId === human.id && !opts.reducedMotion) this.shake = Math.max(this.shake, 0.12);
          break;
        case 'mini_turbo':
        case 'boost': {
          const k = state.karts.find((q) => q.id === e.kartId);
          if (k) this.spawn(k.x, k.y, 2, 'drift_spark', 0.3, 10);
          break;
        }
        case 'land': {
          const k = state.karts.find((q) => q.id === e.kartId);
          if (k) this.spawn(k.x, k.y, 0, 'dust_puff', 0.4, 12);
          break;
        }
        case 'item_use':
          this.itemFlash.set(e.kartId, 0.3);
          break;
        case 'shell_break':
          this.spawn(e.x, e.y, 3, 'hit_burst', 0.3, 10);
          break;
        case 'pao_blast': {
          this.spawn(e.x, e.y, 4, 'pao_blast', 0.6, PAO_BLAST_RADIUS * 1.6);
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2 + 0.6;
            this.spawn(e.x + Math.cos(a) * 12, e.y + Math.sin(a) * 12, 2, 'dust_puff', 0.7, 16);
          }
          if (human && e.hits.includes(human.id) && !opts.reducedMotion) this.shake = 0.55;
          break;
        }
      }
    }
  }

  private spawn(x: number, y: number, z: number, frame: ObjectFrame, life: number, size: number): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push({ x, y, z, vz: 14, life, max: life, frame, size });
  }

  render(ctx: Ctx2D, state: RaceState, alpha: number, dt: number, opts: RenderOptions): void {
    const track = trackOf(state);
    const def = track.def;
    if (this.trackId !== def.id) {
      this.trackId = def.id;
      this.camAngle = null;
      this.particles.length = 0;
      this.fogColor = rgba32(def.palette.skyBottom);
    }
    this.time += dt;
    const human = humanKart(state) ?? state.karts[0];
    const hx = lerp(human.prevX, human.x, alpha);
    const hy = lerp(human.prevY, human.y, alpha);
    const ha = human.prevAngle + wrapAngle(human.angle - human.prevAngle) * alpha;
    if (this.camAngle === null) this.camAngle = ha;
    else this.camAngle += wrapAngle(ha - this.camAngle) * Math.min(1, dt * 9);
    const cam = aimCamera(this.cam, hx, hy, this.camAngle);

    let ox = 0;
    let oy = 0;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const amp = this.shake * 10;
      ox = Math.round((Math.random() - 0.5) * amp);
      oy = Math.round((Math.random() - 0.5) * amp);
    }

    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(ox, oy);
    drawSky(ctx, skyLayers(def), cam.angle);
    const shift = opts.reducedMotion ? 0 : Math.floor(this.time * 6);
    ctx.putImageData(this.floor.render(cam, floorTexture(def.id), this.fogColor, shift), ox, HORIZON_Y + oy);

    this.queue.begin();
    this.queueProps(track);
    this.queuePickups(state);
    this.queueHazards(state, track);
    this.queueWaves(state, track);
    for (const p of state.projectiles) this.queueProjectile(state, p);
    for (const k of state.karts) this.queueKart(state, k, alpha, k === human);
    this.queueParticles(dt);
    this.queue.draw(ctx);
    ctx.restore();

    for (const [id, t] of this.itemFlash) {
      if (t - dt <= 0) this.itemFlash.delete(id);
      else this.itemFlash.set(id, t - dt);
    }
    if (human.rescueTimer > 0) this.drawRescueLine(ctx, human);
  }

  private objects() {
    return this.bank.get({ kind: 'objects' }).canvas;
  }

  private queueObject(frame: ObjectFrame, x: number, y: number, z: number, world = OBJECT_CELL_WORLD) {
    if (!project(this.cam, x, y, z, this.tmp) || this.tmp.depth > MAX_DRAW_DEPTH) return null;
    const { col, row } = frameCell('objects', frame);
    return this.queue.cell(
      this.objects(),
      col,
      row,
      this.tmp.sx,
      this.tmp.sy,
      world * this.tmp.scale,
      this.tmp.depth,
    );
  }

  private queueProps(track: Track): void {
    for (const p of track.scenery) this.queueObject(PROP_FRAME[p.kind], p.x, p.y, 0, OBJECT_CELL_WORLD * 1.6);
    for (const p of track.obstacles)
      this.queueObject(PROP_FRAME[p.kind], p.x, p.y, 0, OBJECT_CELL_WORLD * 1.3);
  }

  private queuePickups(state: RaceState): void {
    const flip = Math.floor(this.time * 4) % 2 === 0;
    for (const b of state.boxes) {
      if (b.respawn > 0) continue;
      const bob = 3 + Math.sin(this.time * 3 + b.x) * 1.5;
      this.queueObject(flip ? 'item_box_1' : 'item_box_2', b.x, b.y, bob);
    }
    const spin = Math.floor(this.time * 6) % 2 === 0;
    for (const c of state.coins) {
      if (c.taken) continue;
      this.queueObject(spin ? 'coin_spin_1' : 'coin_spin_2', c.x, c.y, 1, OBJECT_CELL_WORLD * 0.7);
    }
  }

  private queueHazards(state: RaceState, track: Track): void {
    for (const h of track.hazards) {
      const p = hazardPosition(h, state.time);
      const bounce = h.kind === 'soccer_ball' ? Math.abs(Math.sin(state.time * 5)) * 8 : 6;
      this.queueShadow(p.x, p.y, h.radius * 0.9);
      if (h.kind === 'soccer_ball') {
        this.queueObject('soccer_ball', p.x, p.y, bounce, h.radius * 2.4);
      } else {
        if (!project(this.cam, p.x, p.y, bounce, this.tmp)) continue;
        const t = this.time;
        this.queue.custom(
          this.tmp.sx,
          this.tmp.sy,
          h.radius * 2 * this.tmp.scale,
          this.tmp.depth,
          (ctx, b) => {
            const r = b.size / 2;
            const g = ctx.createRadialGradient(b.sx, b.sy - r, r * 0.1, b.sx, b.sy - r, r);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.5, `hsl(${(t * 200) % 360} 90% 65%)`);
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(b.sx, b.sy - r, r, 0, Math.PI * 2);
            ctx.fill();
          },
        );
      }
    }
  }

  private queueWaves(state: RaceState, track: Track): void {
    const L = track.length;
    for (const w of state.waves) {
      const warn = w.telegraph > 0;
      if (warn && Math.floor(this.time * 8) % 2 === 0) continue;
      const span = (((w.s1 - w.s0) % L) + L) % L;
      for (let d = 0; d <= span; d += 14) {
        for (let lat = w.latMin + 0.1; lat <= w.latMax - 0.05; lat += 0.2) {
          const pt = lanePoint(track, w.s0 + d, lat);
          if (warn) {
            this.queueDecal(pt.x, pt.y, 5, 'rgba(250,204,21,0.55)');
          } else if (w.element === 'fire') {
            this.queueObject('boost_flame', pt.x, pt.y, 0, 12);
          } else if (w.element === 'lightning') {
            this.queueObject('drift_spark', pt.x, pt.y, 2 + Math.random() * 4, 12);
          } else {
            this.queueIce(pt.x, pt.y);
          }
        }
      }
    }
  }

  private queueIce(x: number, y: number): void {
    if (!project(this.cam, x, y, 0, this.tmp)) return;
    this.queue.custom(this.tmp.sx, this.tmp.sy, 9 * this.tmp.scale, this.tmp.depth, (ctx, b) => {
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = Math.max(1, b.size / 16);
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy - b.size);
      ctx.lineTo(b.sx + b.size * 0.3, b.sy);
      ctx.lineTo(b.sx - b.size * 0.3, b.sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  }

  /** A flat ellipse painted on the floor (shadows, slicks, warnings). */
  private queueDecal(x: number, y: number, radius: number, color: string, depthBias = 0.5): void {
    if (!project(this.cam, x, y, 0, this.tmp) || this.tmp.depth > MAX_DRAW_DEPTH) return;
    const rx = radius * this.tmp.scale;
    const squash = Math.max(0.12, this.cam.height / this.tmp.depth);
    const b = this.queue.custom(this.tmp.sx, this.tmp.sy, rx, this.tmp.depth + depthBias, (ctx, bb) => {
      ctx.fillStyle = bb.tag;
      ctx.beginPath();
      ctx.ellipse(bb.sx, bb.sy, bb.size, Math.max(1, bb.size * bb.a), 0, 0, Math.PI * 2);
      ctx.fill();
    });
    if (b) {
      b.tag = color;
      b.a = squash;
    }
  }

  private queueShadow(x: number, y: number, radius: number): void {
    this.queueDecal(x, y, radius, 'rgba(0,0,0,0.35)', 0.6);
  }

  private queueProjectile(state: RaceState, p: Projectile): void {
    const items = this.bank.get({ kind: 'items' }).canvas;
    switch (p.kind) {
      case 'pao_de_queijo': {
        // Cruises high over the road, hovers ahead of the leader, then drops onto them.
        let z = PAO_FLIGHT_Z;
        const target = p.locked ? state.karts.find((k) => k.id === p.targetId) : undefined;
        if (target) z = Math.min(PAO_FLIGHT_Z, 4 + Math.hypot(target.x - p.x, target.y - p.y) * 0.5);
        z += Math.sin(p.age * 9) * 1.5;
        this.queueShadow(p.x, p.y, 7);
        this.queueObject(
          Math.floor(p.age * 10) % 2 === 0 ? 'flying_pao_1' : 'flying_pao_2',
          p.x,
          p.y,
          z,
          OBJECT_CELL_WORLD * 1.3,
        );
        return;
      }
      case 'slick':
        this.queueDecal(p.x, p.y, 12, 'rgba(17,17,17,0.85)', 1);
        this.queueDecal(p.x + 2, p.y - 2, 5, 'rgba(124,58,237,0.5)', 0.9);
        return;
      case 'd20_shell': {
        this.queueShadow(p.x, p.y, 5);
        if (!project(this.cam, p.x, p.y, 3, this.tmp)) return;
        const spin = p.age * 8;
        this.queue.custom(this.tmp.sx, this.tmp.sy, 12 * this.tmp.scale, this.tmp.depth, (ctx, b) => {
          paintD20(ctx, b.sx, b.sy - b.size / 2, b.size / 2, spin);
        });
        return;
      }
      default: {
        this.queueShadow(p.x, p.y, 5);
        if (!project(this.cam, p.x, p.y, p.kind === 'banana' ? 0 : 1, this.tmp)) return;
        const idx = ITEM_FRAMES.indexOf(p.kind);
        const b = this.queue.cell(
          items,
          idx % 4,
          Math.floor(idx / 4),
          this.tmp.sx,
          this.tmp.sy,
          11 * this.tmp.scale,
          this.tmp.depth,
        );
        if (b && p.kind !== 'banana') b.flip = Math.floor(p.age * 10) % 2 === 0;
      }
    }
  }

  private queueKart(state: RaceState, k: KartState, alpha: number, isPlayer: boolean): void {
    const x = lerp(k.prevX, k.x, alpha);
    const y = lerp(k.prevY, k.y, alpha);
    const angle = k.prevAngle + wrapAngle(k.angle - k.prevAngle) * alpha;
    let z = k.z;
    const rojao = k.rojaoTimer > 0;
    if (rojao) z += 4 + Math.sin(this.time * 30) * 0.6;
    if (k.rescueTimer > 0) z += Math.sin(Math.min(1, (1.3 - k.rescueTimer) / 0.5) * Math.PI * 0.5) * 30;
    const sizeMul =
      (k.shrinkTimer > 0 ? 0.6 : 1) *
      (k.isBoss ? 1.35 : 1) *
      (k.racerId === BOSS_ID ? KAFLA_SPRITE_SCALE : 1);
    if (k.rescueTimer <= 0 || z < 6) this.queueShadow(x, y, 6 * sizeMul);
    if (!project(this.cam, x, y, z, this.tmp) || this.tmp.depth > MAX_DRAW_DEPTH) return;
    const { sx, sy, depth, scale } = this.tmp;
    const sheet = this.bank.get({ kind: 'racer', id: k.racerId }).canvas;

    let frame: KartFrame;
    let flip = false;
    const toKart = Math.atan2(y - this.cam.y, x - this.cam.x);
    let rel = wrapAngle(angle - toKart);
    if (k.spinTimer > 0) rel += (1 - k.spinTimer) * Math.PI * 4;
    const dir = directionFrame(rel);
    frame = dir.frame;
    flip = dir.flip;
    if (state.phase === 'finished' || (k.finished && isPlayer)) {
      frame = Math.floor(this.time * 3) % 2 === 0 ? 'victory_1' : 'victory_2';
      flip = false;
    } else if (frame === 'rear_0' && k.spinTimer <= 0) {
      if (this.itemFlash.has(k.id)) frame = 'use_item';
      else if (k.z > 1.5) frame = 'hop_air';
      else if (k.driftDir !== 0) {
        frame = 'rear_drift_hard';
        flip = k.driftDir < 0;
      } else if (k.boostTimer > 0) frame = 'boost_lean';
      else if (Math.abs(k.steerVisual) > 0.35) {
        frame = 'rear_right_1';
        flip = k.steerVisual < 0;
      }
    }
    const { col, row } = frameCell('racer', frame);
    const size = KART_CELL_WORLD * sizeMul * scale;

    if (rojao) {
      const { col: rc, row: rr } = frameCell('objects', 'rojao_rocket');
      // Strapped under the kart: drawn just in front so its tail and flame show below the chassis.
      this.queue.cell(this.objects(), rc, rr, sx, sy + 3 * scale, size * 0.9, depth - 0.1);
    } else if (k.boostTimer > 0 || k.starTimer > 0) {
      const bx = x - Math.cos(angle) * 7;
      const by = y - Math.sin(angle) * 7;
      if (project(this.cam, bx, by, z + 1, this.tmp)) {
        const { col: fc, row: fr } = frameCell('objects', 'boost_flame');
        const fb = this.queue.cell(this.objects(), fc, fr, this.tmp.sx, this.tmp.sy, 9 * scale, depth + 0.4);
        if (fb) fb.rotation = Math.PI;
      }
    }
    const b = this.queue.cell(sheet, col, row, sx, sy, size, depth, flip);
    if (!b) return;
    if (k.invulnTimer > 0 && k.starTimer <= 0 && Math.floor(this.time * 14) % 2 === 0) b.alpha = 0.45;
    if (k.starTimer > 0) {
      const t = this.time;
      this.queue.custom(sx, sy, size, depth - 0.2, (ctx, bb) => {
        ctx.globalAlpha = 0.85;
        for (let i = 0; i < 5; i++) {
          const a = t * 6 + (i * Math.PI * 2) / 5;
          ctx.fillStyle = `hsl(${(t * 400 + i * 70) % 360} 95% 65%)`;
          ctx.fillRect(
            bb.sx + Math.cos(a) * bb.size * 0.4,
            bb.sy - bb.size * 0.4 + Math.sin(a) * bb.size * 0.3,
            2,
            2,
          );
        }
      });
    }
    if (k.driftDir !== 0 && k.z <= 0.5 && k.driftTimer > 0.25) {
      const charged = k.driftSparked;
      const t = this.time;
      this.queue.custom(sx, sy, size, depth - 0.1, (ctx, bb) => {
        ctx.fillStyle = charged ? (Math.floor(t * 20) % 2 ? '#fb923c' : '#fde047') : '#bae6fd';
        const w = bb.size * 0.32;
        for (let i = 0; i < 3; i++) {
          const jx = (Math.random() - 0.5) * 3;
          ctx.fillRect(bb.sx - w + jx, bb.sy - 1 - i * 2, 2, 2);
          ctx.fillRect(bb.sx + w + jx, bb.sy - 1 - i * 2, 2, 2);
        }
      });
    }
    if (k.isRival || k.isBoss) {
      this.queue.custom(sx, sy, size, depth - 0.05, (ctx, bb) => {
        const cx = bb.sx;
        const cy = bb.sy - bb.size * 0.98;
        const w = Math.max(4, bb.size * 0.14);
        ctx.fillStyle = k.isBoss ? '#a855f7' : '#facc15';
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - w, cy);
        ctx.lineTo(cx - w, cy - w * 0.9);
        ctx.lineTo(cx - w * 0.4, cy - w * 0.4);
        ctx.lineTo(cx, cy - w);
        ctx.lineTo(cx + w * 0.4, cy - w * 0.4);
        ctx.lineTo(cx + w, cy - w * 0.9);
        ctx.lineTo(cx + w, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    }
  }

  private queueParticles(dt: number): void {
    const list = this.particles;
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.z += p.vz * dt;
      list[w++] = p;
      const b = this.queueObject(p.frame, p.x, p.y, p.z, p.size * (1.2 - (p.life / p.max) * 0.4));
      if (b) {
        b.alpha = Math.min(1, (p.life / p.max) * 1.5);
        b.depth -= 1;
      }
    }
    list.length = w;
  }

  /** The fishing line from the rescue dog's hook (Officials in `ui/Hud.tsx` puts it mid-stage) to the kart. */
  private drawRescueLine(ctx: Ctx2D, k: KartState): void {
    if (!project(this.cam, k.x, k.y, k.z + 24, this.tmp)) return;
    const scale = (VIEW_WIDTH * RESCUE_OFFICIAL_WIDTH_PCT) / 100 / OFFICIAL_CELL;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(VIEW_WIDTH / 2, RESCUE_LINE_START.y * scale);
    ctx.lineTo(this.tmp.sx, Math.min(VIEW_HEIGHT, this.tmp.sy));
    ctx.stroke();
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** The boss's rolling twenty-sided die. */
export function paintD20(ctx: Ctx2D, cx: number, cy: number, r: number, spin: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(spin);
  ctx.fillStyle = '#0d9488';
  ctx.strokeStyle = '#042f2e';
  ctx.lineWidth = Math.max(1, r / 6);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5eead4';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.6);
  ctx.lineTo(r * 0.55, r * 0.35);
  ctx.lineTo(-r * 0.55, r * 0.35);
  ctx.closePath();
  ctx.fill();
  if (r > 5) {
    ctx.fillStyle = '#042f2e';
    ctx.font = `bold ${Math.round(r * 0.55)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('20', 0, r * 0.05);
  }
  ctx.restore();
}
