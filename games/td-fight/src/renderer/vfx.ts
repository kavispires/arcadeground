import type { GameEvent } from '../engine/types';

type Ctx = CanvasRenderingContext2D;

interface Spark {
  x: number;
  y: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'burst' | 'ring' | 'puff' | 'flash';
}

interface FloatText {
  x: number;
  y: number;
  life: number;
  text: string;
  color: string;
}

/** Cosmetic effects driven by engine events; world-space coordinates, ticks at 60 Hz. */
export class Vfx {
  sparks: Spark[] = [];
  texts: FloatText[] = [];
  shake = 0;
  screenFlash = 0;

  handle(events: GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'hit': {
          const size = e.weight === 'big' ? 22 : e.weight === 'heavy' ? 16 : 11;
          this.sparks.push({ x: e.x, y: e.y, life: 12, max: 12, size, color: e.color, kind: 'burst' });
          this.shake = Math.max(this.shake, e.weight === 'big' ? 5 : e.weight === 'heavy' ? 3 : 1.5);
          break;
        }
        case 'block':
          this.sparks.push({ x: e.x, y: e.y, life: 10, max: 10, size: 12, color: '#93c5fd', kind: 'ring' });
          break;
        case 'clink':
          this.sparks.push({ x: e.x, y: e.y, life: 10, max: 10, size: 10, color: '#e5e7eb', kind: 'burst' });
          this.texts.push({ x: e.x, y: e.y - 10, life: 30, text: 'clink', color: '#cbd5e1' });
          break;
        case 'kick_hint':
          this.texts.push({ x: e.x, y: e.y, life: 70, text: 'KICK IT!', color: '#facc15' });
          break;
        case 'parry':
          this.sparks.push({ x: e.x, y: e.y, life: 18, max: 18, size: 30, color: '#fde047', kind: 'ring' });
          this.texts.push({ x: e.x, y: e.y - 30, life: 40, text: 'PARRY!', color: '#fde047' });
          break;
        case 'armor':
          this.sparks.push({ x: e.x, y: e.y, life: 12, max: 12, size: 20, color: '#fb923c', kind: 'ring' });
          break;
        case 'teleport':
          this.sparks.push({ x: e.x, y: e.y, life: 16, max: 16, size: 24, color: '#a855f7', kind: 'puff' });
          break;
        case 'heal':
          this.sparks.push({
            x: e.x,
            y: e.y + 40,
            life: 20,
            max: 20,
            size: 26,
            color: '#86efac',
            kind: 'ring',
          });
          if (e.amount > 0)
            this.texts.push({ x: e.x, y: e.y, life: 45, text: `+${e.amount}`, color: '#86efac' });
          break;
        case 'reflect':
          this.sparks.push({ x: e.x, y: e.y, life: 14, max: 14, size: 22, color: '#e9d5ff', kind: 'ring' });
          this.texts.push({ x: e.x, y: e.y - 20, life: 30, text: 'REFLECT!', color: '#e9d5ff' });
          break;
        case 'glare':
          this.sparks.push({ x: e.x, y: e.y, life: 10, max: 10, size: 40, color: '#ffffff', kind: 'flash' });
          break;
        case 'projectile_clash':
          this.sparks.push({ x: e.x, y: e.y, life: 16, max: 16, size: 26, color: '#ffffff', kind: 'burst' });
          this.shake = Math.max(this.shake, 3);
          break;
        case 'throw':
          this.shake = Math.max(this.shake, 4);
          break;
        case 'knockdown':
          this.shake = Math.max(this.shake, 2.5);
          break;
        case 'ko':
          this.shake = Math.max(this.shake, 6);
          this.screenFlash = 8;
          break;
        case 'boss_slam':
          this.shake = Math.max(this.shake, 6);
          break;
        case 'combo_finish':
          this.screenFlash = Math.max(this.screenFlash, 4);
          break;
        default:
          break;
      }
    }
  }

  tick(): void {
    for (const s of this.sparks) s.life -= 1;
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const t of this.texts) {
      t.life -= 1;
      t.y -= 0.5;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    this.shake = this.shake > 0.2 ? this.shake * 0.85 : 0;
    if (this.screenFlash > 0) this.screenFlash -= 1;
  }

  shakeOffset(frame: number): [number, number] {
    if (this.shake <= 0) return [0, 0];
    return [Math.sin(frame * 2.3) * this.shake, Math.cos(frame * 3.1) * this.shake * 0.6];
  }

  /** Draws in world space (the caller has translated by the camera). */
  draw(ctx: Ctx): void {
    for (const s of this.sparks) {
      const t = 1 - s.life / s.max;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.translate(s.x, s.y);
      if (s.kind === 'burst') {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + s.size;
          const r = s.size * (0.4 + t);
          ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, s.size * 0.35 * (1 - t), 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === 'ring') {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(0, 0, s.size * (0.4 + t * 0.8), 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.kind === 'puff') {
        ctx.fillStyle = s.color;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * s.size * t, Math.sin(a) * s.size * t * 0.7, 6 * (1 - t) + 1, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s.size);
        g.addColorStop(0, s.color);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const t of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.life / 15);
      ctx.font =
        t.text === 'clink'
          ? 'italic bold 9px "Avenir Next", sans-serif'
          : '900 15px "Avenir Next Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1a1022';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}
