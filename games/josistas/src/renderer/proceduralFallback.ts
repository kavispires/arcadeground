/**
 * Procedural stand-in art: seated chibi Josistas (front-facing, arms on the table) and the league
 * balls & FX, painted into the same 4 × 2 / 4 × 4 layouts the drop-in sheets use.
 */
import type { SeatOccupant, SeatPose } from '../engine/types';
import { ballColor, LOOKS, type Look } from './looks';
import { BALL_FX_FRAMES, type BallFxFrame, CELL, SEAT_POSES } from './sheets';

export type Ctx2D = CanvasRenderingContext2D;

const RAINBOW = ['#ef4444', '#f97316', '#eab308', '#10b981', '#2563eb', '#a855f7'];

function circle(ctx: Ctx2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function limb(ctx: Ctx2D, x1: number, y1: number, x2: number, y2: number, color: string, skin: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  circle(ctx, x2, y2, 6, skin);
}

const HANDS: Record<SeatPose, [number, number, number, number]> = {
  bob_1: [36, 116, 92, 116],
  bob_2: [38, 112, 90, 112],
  pass_right: [70, 112, 108, 104],
  pass_left: [20, 104, 58, 112],
  lift: [54, 28, 74, 28],
  hands_up: [26, 24, 102, 24],
  oops: [44, 54, 84, 54],
  cheer: [30, 14, 98, 14],
};

function hairBack(ctx: Ctx2D, look: Look, cx: number, cy: number): void {
  const c = look.hairColor;
  switch (look.hair) {
    case 'long':
    case 'layered':
      ctx.fillStyle = c;
      ctx.fillRect(cx - 25, cy - 6, 50, 46);
      break;
    case 'bob':
      ctx.fillStyle = c;
      ctx.fillRect(cx - 25, cy - 6, 50, 28);
      break;
    case 'mane':
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        circle(ctx, cx + Math.cos(a) * 26, cy - 4 + Math.sin(a) * 22, 13, c);
      }
      if (look.streak) circle(ctx, cx - 14, cy - 24, 8, look.streak);
      break;
    case 'ringlets':
      for (let i = 0; i < 9; i++) circle(ctx, cx - 26 + i * 6.5, cy + 10 + (i % 2) * 5, 8, c);
      break;
    default:
      break;
  }
}

function hairFront(ctx: Ctx2D, look: Look, cx: number, cy: number): void {
  const c = look.hairColor;
  ctx.fillStyle = c;
  switch (look.hair) {
    case 'bob':
    case 'long':
    case 'layered':
      ctx.beginPath();
      ctx.ellipse(cx, cy - 12, 24, 14, 0, Math.PI, 0);
      ctx.fill();
      if (look.bangs || look.hair === 'layered')
        ctx.fillRect(cx - 20, cy - 14, look.hair === 'layered' ? 26 : 40, 8);
      break;
    case 'short':
      ctx.beginPath();
      ctx.ellipse(cx, cy - 12, 23, 13, 0, Math.PI, 0);
      ctx.fill();
      break;
    case 'curls':
    case 'ringlets':
      for (let i = 0; i < 7; i++) circle(ctx, cx - 18 + i * 6, cy - 18 - (i % 2) * 3, 7, c);
      break;
    case 'asym':
      for (let i = 0; i < 6; i++)
        circle(ctx, cx - 12 + i * 7, cy - 18 - (i % 2) * 4, 8, i === 3 ? (look.streak ?? c) : c);
      circle(ctx, cx + 14, cy - 22, 5, '#fde047');
      break;
    case 'mane':
      for (let i = 0; i < 6; i++)
        circle(ctx, cx - 16 + i * 6.5, cy - 18, 7, i < 2 && look.streak ? look.streak : c);
      break;
    case 'none':
      break;
  }
  if (look.hat) {
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy - 16);
    ctx.lineTo(cx + 32, cy - 22);
    ctx.lineTo(cx + 2, cy - 64);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3b1d0e';
    ctx.fillRect(cx - 18, cy - 28, 36, 7);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - 4, cy - 28, 8, 7);
  }
}

function face(ctx: Ctx2D, look: Look, pose: SeatPose, cx: number, cy: number): void {
  if (look.mannequin) {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0.2, Math.PI - 0.2);
    ctx.stroke();
    return;
  }
  const ink = '#1f2937';
  circle(ctx, cx - 8, cy, 2.6, ink);
  circle(ctx, cx + 8, cy, 2.6, ink);
  if (look.glasses) {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    for (const dx of [-8, 8]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (look.scowl) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy - 9);
    ctx.lineTo(cx - 4, cy - 6);
    ctx.moveTo(cx + 13, cy - 9);
    ctx.lineTo(cx + 4, cy - 6);
    ctx.stroke();
  }
  if (look.blush) {
    ellipse(ctx, cx - 14, cy + 7, 4, 2.5, 'rgba(244,114,182,0.6)');
    ellipse(ctx, cx + 14, cy + 7, 4, 2.5, 'rgba(244,114,182,0.6)');
  }
  if (look.beard) {
    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 13, 15, 9, 0, 0, Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle = look.beard ? '#fca5a5' : ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (pose === 'oops') {
    circle(ctx, cx, cy + 11, 4, ink);
  } else if (look.scowl) {
    ctx.moveTo(cx - 6, cy + 12);
    ctx.lineTo(cx + 6, cy + 11);
    ctx.stroke();
  } else if (pose === 'cheer' || pose === 'hands_up') {
    ctx.fillStyle = '#7f1d1d';
    ctx.arc(cx, cy + 9, 6, 0, Math.PI);
    ctx.fill();
  } else {
    ctx.arc(cx, cy + 7, 6, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
}

/** Paints one seated pose into the cell whose top-left is (ox, oy). */
export function paintSeated(ctx: Ctx2D, id: SeatOccupant, pose: SeatPose, ox: number, oy: number): void {
  const look = LOOKS[id];
  ctx.save();
  ctx.translate(ox, oy);
  const bob = pose === 'bob_2' ? 2 : 0;
  const cx = 64;
  const headY = 46 + bob;
  hairBack(ctx, look, cx, headY);
  // Torso with the LNEJ jersey number badge.
  ctx.fillStyle = look.shirt;
  ctx.beginPath();
  ctx.roundRect(36, 70 + bob, 56, 56, 14);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(36, 118, 56, 4);
  circle(ctx, cx, 96 + bob, 9, '#ffffff');
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(look.mannequin ? '00' : String(look.number), cx, 96.5 + bob);
  circle(ctx, cx, headY, 22, look.skin);
  face(ctx, look, pose, cx, headY + 2);
  hairFront(ctx, look, cx, headY);
  const [lx, ly, rx, ry] = HANDS[pose];
  limb(ctx, 42, 80 + bob, lx, ly, look.shirt === '#e2e8f0' ? '#cbd5e1' : look.skin, look.skin);
  limb(ctx, 86, 80 + bob, rx, ry, look.shirt === '#e2e8f0' ? '#cbd5e1' : look.skin, look.skin);
  if (look.mug && pose !== 'lift') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(100, 106, 14, 16);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(100, 106, 14, 3);
  }
  ctx.restore();
}

export function paintCharacterSheet(ctx: Ctx2D, id: SeatOccupant): void {
  SEAT_POSES.forEach((pose, i) => {
    paintSeated(ctx, id, pose, (i % 4) * CELL, Math.floor(i / 4) * CELL);
  });
}

function paintBall(ctx: Ctx2D, cx: number, cy: number, color: string | 'rainbow'): void {
  const r = 40;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (color === 'rainbow') {
    RAINBOW.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(cx - r, cy - r + (i * 2 * r) / RAINBOW.length, 2 * r, (2 * r) / RAINBOW.length + 1);
    });
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  }
  // LNEJ stripe and a soft highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(cx - r, cy - 6, 2 * r, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.arc(cx + 12, cy + 14, r, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, cx - 14, cy - 16, 9, 'rgba(255,255,255,0.55)');
  ctx.restore();
  ctx.strokeStyle = 'rgba(15,23,42,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

function star(
  ctx: Ctx2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  points: number,
  fill: string,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

export function paintBallFx(ctx: Ctx2D, frame: BallFxFrame, ox: number, oy: number): void {
  const cx = ox + 64;
  const cy = oy + 64;
  switch (frame) {
    case 'ball_kafla_rainbow':
      paintBall(ctx, cx, cy, 'rainbow');
      break;
    case 'ball_rookie':
      paintBall(ctx, cx, cy, ballColor('rookie'));
      break;
    case 'shadow_circle':
      ellipse(ctx, cx, cy, 44, 20, 'rgba(0,0,0,0.45)');
      break;
    case 'chalk_puff':
      for (const [dx, dy, r] of [
        [-20, 6, 18],
        [0, -6, 22],
        [22, 4, 17],
        [4, 16, 15],
      ])
        circle(ctx, cx + dx, cy + dy, r, 'rgba(248,250,252,0.85)');
      break;
    case 'impact_spark':
      star(ctx, cx, cy, 52, 16, 8, '#fde047');
      star(ctx, cx, cy, 28, 10, 8, '#ffffff');
      break;
    case 'ref_flag':
      ctx.fillStyle = '#78350f';
      ctx.fillRect(cx - 30, cy - 46, 6, 96);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 24, cy - 46, 56, 38);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - 24, cy - 27, 56, 6);
      break;
    case 'whistle_star':
      star(ctx, cx + 22, cy - 26, 20, 8, 5, '#fde047');
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(cx - 40, cy - 8, 52, 30, 14);
      ctx.fill();
      ctx.fillRect(cx + 6, cy - 8, 30, 14);
      circle(ctx, cx - 18, cy + 7, 6, '#475569');
      break;
    default: {
      const id = frame.slice(5) as SeatOccupant;
      paintBall(ctx, cx, cy, ballColor(id));
    }
  }
}

export function paintBallFxSheet(ctx: Ctx2D): void {
  BALL_FX_FRAMES.forEach((frame, i) => {
    paintBallFx(ctx, frame, (i % 4) * CELL, Math.floor(i / 4) * CELL);
  });
}
