/**
 * Procedural art for every sheet. Draws into 128-px cells with plain 2D-context calls only (no Path2D,
 * filters or roundRect) so the same code also runs under @napi-rs/canvas for templates and the poster.
 */
import type { ArenaTheme, CoinKind, PowerUpType } from '../engine/types';
import type { ChibiLook } from './looks';
import {
  type BombFrame,
  CELL,
  type CharacterFrame,
  type FlameFrame,
  FOOT_X,
  FOOT_Y,
  type TileFrame,
} from './sheets';

export type Ctx2D = CanvasRenderingContext2D;

export function roundRectPath(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function circle(ctx: Ctx2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function ellipse(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}

/** Mix two #rrggbb colours (t = 0 → a, 1 → b). */
export function mix(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full =
    h.length === 3
      ? h
          .split('')
          .map((c) => c + c)
          .join('')
      : h;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

const darken = (c: string, t: number) => mix(c, '#000000', t);
const lighten = (c: string, t: number) => mix(c, '#ffffff', t);
const INK = '#1c1917';

// ---------------------------------------------------------------------------------------------
// Chibi bombers
// ---------------------------------------------------------------------------------------------

type View = 'down' | 'up' | 'right';

interface Pose {
  view: View;
  /** -1, 0 or 1: which foot is forward. */
  step: number;
  bob: number;
  arms: 'side' | 'forward' | 'up' | 'flail';
  face: 'normal' | 'happy' | 'dizzy' | 'ko' | 'effort';
  tilt: number;
  squash: number;
}

function poseFor(frame: CharacterFrame): Pose {
  const base: Pose = { view: 'down', step: 0, bob: 0, arms: 'side', face: 'normal', tilt: 0, squash: 1 };
  const [, dirOrIdx] = frame.split('_');
  if (frame.startsWith('idle_')) return { ...base, view: dirOrIdx as View };
  if (frame.startsWith('walk_')) {
    const n = frame.endsWith('_1') ? -1 : 1;
    return { ...base, view: frame.split('_')[1] as View, step: n, bob: -2 };
  }
  if (frame.startsWith('action_'))
    return { ...base, view: dirOrIdx as View, arms: 'forward', face: 'effort' };
  switch (frame) {
    case 'carry_walk':
      return { ...base, arms: 'up', step: 1, bob: -1 };
    case 'stun_hurt':
      return { ...base, arms: 'flail', face: 'dizzy', tilt: -0.12 };
    case 'ko_faint':
      return { ...base, arms: 'flail', face: 'ko', tilt: 0.22, squash: 0.9 };
    case 'victory':
      return { ...base, arms: 'up', face: 'happy', bob: -4 };
    default:
      return base;
  }
}

const HEAD_X = 64;
const HEAD_Y = 50;
const HEAD_R = 30;

function hairBack(ctx: Ctx2D, look: ChibiLook, view: View): void {
  const { hair } = look;
  ctx.fillStyle = hair;
  switch (look.hairStyle) {
    case 'afro':
      circle(ctx, HEAD_X, HEAD_Y - 3, 37);
      ctx.fill();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        circle(ctx, HEAD_X + Math.cos(a) * 34, HEAD_Y - 3 + Math.sin(a) * 33, 9);
        ctx.fill();
      }
      break;
    case 'long_straight':
    case 'side_swept':
    case 'strands': {
      const len = view === 'up' ? 92 : 88;
      roundRectPath(ctx, HEAD_X - 33, HEAD_Y - 10, 66, len - HEAD_Y + 10, 16);
      ctx.fill();
      if (look.hairAccent) {
        ctx.fillStyle = look.hairAccent;
        roundRectPath(ctx, HEAD_X + 18, HEAD_Y + 4, 9, len - HEAD_Y - 4, 4);
        ctx.fill();
        roundRectPath(ctx, HEAD_X - 27, HEAD_Y + 10, 7, len - HEAD_Y - 10, 3);
        ctx.fill();
      }
      break;
    }
    case 'shoulder':
      roundRectPath(ctx, HEAD_X - 34, HEAD_Y - 8, 68, 34 + 8, 18);
      ctx.fill();
      break;
    case 'med_curly':
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.9 + (i / 8) * 1.2);
        circle(ctx, HEAD_X + Math.cos(a) * 30, HEAD_Y - 2 + Math.sin(a) * 30, 11);
        ctx.fill();
      }
      break;
    case 'tight_curly':
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        circle(ctx, HEAD_X + Math.cos(a) * 31, HEAD_Y - 3 + Math.sin(a) * 30, 10);
        ctx.fill();
      }
      break;
    case 'short':
      break;
  }
}

/** Hair drawn over the head, clipped to it. */
function hairFront(ctx: Ctx2D, look: ChibiLook, view: View): void {
  ctx.save();
  circle(ctx, HEAD_X, HEAD_Y, HEAD_R);
  ctx.clip();
  ctx.fillStyle = look.hair;
  if (view === 'up') {
    ctx.fillRect(HEAD_X - HEAD_R, HEAD_Y - HEAD_R, HEAD_R * 2, look.hairStyle === 'short' ? 50 : 70);
  } else if (view === 'down') {
    ctx.beginPath();
    ctx.moveTo(HEAD_X - HEAD_R - 2, HEAD_Y + 8);
    switch (look.hairStyle) {
      case 'side_swept':
        ctx.quadraticCurveTo(HEAD_X - 22, HEAD_Y - 14, HEAD_X + 4, HEAD_Y - 10);
        ctx.quadraticCurveTo(HEAD_X + 22, HEAD_Y - 2, HEAD_X + HEAD_R + 2, HEAD_Y + 6);
        break;
      case 'short':
        ctx.lineTo(HEAD_X - HEAD_R, HEAD_Y - 6);
        ctx.quadraticCurveTo(HEAD_X - 10, HEAD_Y - 18, HEAD_X + 4, HEAD_Y - 10);
        ctx.quadraticCurveTo(HEAD_X + 18, HEAD_Y - 18, HEAD_X + HEAD_R, HEAD_Y - 4);
        ctx.lineTo(HEAD_X + HEAD_R + 2, HEAD_Y + 4);
        break;
      default:
        ctx.quadraticCurveTo(HEAD_X - 24, HEAD_Y - 8, HEAD_X - 12, HEAD_Y - 12);
        ctx.quadraticCurveTo(HEAD_X, HEAD_Y - 4, HEAD_X + 6, HEAD_Y - 13);
        ctx.quadraticCurveTo(HEAD_X + 20, HEAD_Y - 6, HEAD_X + HEAD_R + 2, HEAD_Y + 8);
    }
    ctx.lineTo(HEAD_X + HEAD_R + 2, HEAD_Y - HEAD_R - 2);
    ctx.lineTo(HEAD_X - HEAD_R - 2, HEAD_Y - HEAD_R - 2);
    ctx.closePath();
    ctx.fill();
  } else {
    // Right profile: hair covers the crown and the back (left) half.
    ctx.beginPath();
    ctx.moveTo(HEAD_X - HEAD_R - 2, HEAD_Y + HEAD_R);
    ctx.lineTo(HEAD_X - 8, HEAD_Y + (look.hairStyle === 'short' ? 4 : 16));
    ctx.quadraticCurveTo(HEAD_X - 2, HEAD_Y - 10, HEAD_X + 12, HEAD_Y - 12);
    ctx.quadraticCurveTo(HEAD_X + 24, HEAD_Y - 8, HEAD_X + HEAD_R + 2, HEAD_Y - 2);
    ctx.lineTo(HEAD_X + HEAD_R + 2, HEAD_Y - HEAD_R - 2);
    ctx.lineTo(HEAD_X - HEAD_R - 2, HEAD_Y - HEAD_R - 2);
    ctx.closePath();
    ctx.fill();
  }
  // Shine.
  ctx.strokeStyle = rgba('#ffffff', 0.22);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(HEAD_X - 4, HEAD_Y - 4, HEAD_R - 8, Math.PI * 1.15, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
  if (look.hairAccent && view !== 'up') {
    ctx.strokeStyle = look.hairAccent;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(HEAD_X + 14, HEAD_Y - 24);
    ctx.quadraticCurveTo(HEAD_X + 24, HEAD_Y - 12, HEAD_X + 26, HEAD_Y + 2);
    ctx.stroke();
  }
}

function eye(ctx: Ctx2D, x: number, y: number, face: Pose['face']): void {
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.5;
  if (face === 'happy') {
    ctx.beginPath();
    ctx.arc(x, y + 3, 5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (face === 'ko') {
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 5);
    ctx.lineTo(x + 5, y + 5);
    ctx.moveTo(x + 5, y - 5);
    ctx.lineTo(x - 5, y + 5);
    ctx.stroke();
  } else if (face === 'dizzy') {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let t = 0; t < 12; t++) {
      const a = t * 0.9;
      const r = 1 + t * 0.45;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (face === 'effort') {
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 5, y);
    ctx.stroke();
  } else {
    ellipse(ctx, x, y, 4.5, 6.5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, x + 1.5, y - 2.5, 1.8);
    ctx.fill();
  }
}

function faceDown(ctx: Ctx2D, look: ChibiLook, face: Pose['face']): void {
  const ey = HEAD_Y + 8;
  ctx.fillStyle = rgba('#f472b6', 0.35);
  circle(ctx, HEAD_X - 19, ey + 9, 5);
  ctx.fill();
  circle(ctx, HEAD_X + 19, ey + 9, 5);
  ctx.fill();
  eye(ctx, HEAD_X - 11, ey, face);
  eye(ctx, HEAD_X + 11, ey, face);
  if (look.expression === 'mad' && face === 'normal') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(HEAD_X - 17, ey - 12);
    ctx.lineTo(HEAD_X - 6, ey - 8);
    ctx.moveTo(HEAD_X + 17, ey - 12);
    ctx.lineTo(HEAD_X + 6, ey - 8);
    ctx.stroke();
  }
  if (look.glasses) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, HEAD_X - 20, ey - 7, 17, 14, 4);
    ctx.stroke();
    roundRectPath(ctx, HEAD_X + 3, ey - 7, 17, 14, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(HEAD_X - 3, ey - 2);
    ctx.lineTo(HEAD_X + 3, ey - 2);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#7f1d1d';
  ctx.lineWidth = 2.5;
  const my = ey + 13;
  if (face === 'happy' || face === 'ko' || (look.expression === 'smile' && face === 'normal')) {
    ctx.beginPath();
    ctx.moveTo(HEAD_X - 7, my - 1);
    ctx.quadraticCurveTo(HEAD_X, my + 9, HEAD_X + 7, my - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (face === 'dizzy' || face === 'effort') {
    ellipse(ctx, HEAD_X, my + 1, 4, 3);
    ctx.fill();
  } else if (look.expression === 'mad') {
    ctx.beginPath();
    ctx.moveTo(HEAD_X - 5, my + 2);
    ctx.quadraticCurveTo(HEAD_X, my - 2, HEAD_X + 5, my + 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(HEAD_X, my - 2, 4.5, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
}

function faceRight(ctx: Ctx2D, look: ChibiLook, face: Pose['face']): void {
  const ey = HEAD_Y + 8;
  ctx.fillStyle = rgba('#f472b6', 0.35);
  circle(ctx, HEAD_X + 12, ey + 9, 5);
  ctx.fill();
  eye(ctx, HEAD_X + 18, ey, face);
  if (look.glasses) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, HEAD_X + 11, ey - 7, 15, 14, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(HEAD_X + 11, ey - 2);
    ctx.lineTo(HEAD_X - 6, ey - 4);
    ctx.stroke();
  }
  if (look.expression === 'mad' && face === 'normal') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(HEAD_X + 12, ey - 12);
    ctx.lineTo(HEAD_X + 24, ey - 8);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (face === 'happy' || (look.expression === 'smile' && face === 'normal')) {
    ctx.arc(HEAD_X + 22, ey + 11, 4.5, Math.PI * 0.1, Math.PI * 0.9);
  } else {
    ctx.moveTo(HEAD_X + 19, ey + 13);
    ctx.lineTo(HEAD_X + 25, ey + 12);
  }
  ctx.stroke();
}

function limb(ctx: Ctx2D, x: number, y: number, look: ChibiLook): void {
  ctx.fillStyle = look.outfit;
  ctx.strokeStyle = darken(look.outfit, 0.45);
  ctx.lineWidth = 2;
  circle(ctx, x, y, 7.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  circle(ctx, x, y + 3, 5.5);
  ctx.fill();
  ctx.strokeStyle = '#a8a29e';
  ctx.stroke();
}

function foot(ctx: Ctx2D, x: number, y: number, look: ChibiLook, w = 10): void {
  ctx.fillStyle = look.trim;
  ctx.strokeStyle = darken(look.trim, 0.5);
  ctx.lineWidth = 2;
  ellipse(ctx, x, y, w, 6.5);
  ctx.fill();
  ctx.stroke();
}

/** Draws one character frame into the cell whose top-left corner is (ox, oy). */
export function drawChibiFrame(ctx: Ctx2D, look: ChibiLook, frame: CharacterFrame, ox = 0, oy = 0): void {
  const pose = poseFor(frame);
  const { view } = pose;
  ctx.save();
  ctx.translate(ox, oy);
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ellipse(ctx, FOOT_X, FOOT_Y - 2, 26, 7);
  ctx.fill();

  ctx.translate(FOOT_X, FOOT_Y);
  ctx.rotate(pose.tilt);
  ctx.scale(1, pose.squash);
  ctx.translate(-FOOT_X, -FOOT_Y + pose.bob);

  const outfitDark = darken(look.outfit, 0.45);
  // Feet.
  if (view === 'right') {
    foot(ctx, 56 - pose.step * 6, FOOT_Y - 6, look, 11);
    foot(ctx, 70 + pose.step * 6, FOOT_Y - 6, look, 11);
  } else {
    foot(ctx, 54, FOOT_Y - 6 + pose.step * 3, look);
    foot(ctx, 74, FOOT_Y - 6 - pose.step * 3, look);
  }

  // Arms behind the body (raised / back arm).
  const armSwing = pose.step * 4;
  if (pose.arms === 'up') {
    limb(ctx, 42, 70, look);
    limb(ctx, 86, 70, look);
  } else if (view === 'right' && pose.arms !== 'forward') {
    limb(ctx, 56 - armSwing, 90, look);
  }

  // Body.
  ctx.fillStyle = look.outfit;
  ctx.strokeStyle = outfitDark;
  ctx.lineWidth = 2.5;
  const bw = view === 'right' ? 32 : 38;
  roundRectPath(ctx, 64 - bw / 2, 76, bw, 32, 13);
  ctx.fill();
  if (look.fusion?.length) {
    ctx.save();
    ctx.clip();
    const band = bw / look.fusion.length;
    look.fusion.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(64 - bw / 2 + i * band, 76, band + 0.5, 32);
    });
    ctx.restore();
    roundRectPath(ctx, 64 - bw / 2, 76, bw, 32, 13);
  }
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.25);
  roundRectPath(ctx, 64 - bw / 2 + 5, 80, 8, 14, 4);
  ctx.fill();
  // Belt.
  ctx.fillStyle = look.trim;
  ctx.fillRect(64 - bw / 2 + 1, 96, bw - 2, 6);
  if (view !== 'up') {
    ctx.fillStyle = '#fde047';
    roundRectPath(ctx, view === 'right' ? 70 : 59, 95, 10, 8, 2);
    ctx.fill();
  }

  // Front arms.
  if (pose.arms === 'side') {
    if (view === 'right') limb(ctx, 70 + armSwing, 90, look);
    else {
      limb(ctx, 42, 90 - armSwing / 2, look);
      limb(ctx, 86, 90 + armSwing / 2, look);
    }
  } else if (pose.arms === 'forward') {
    if (view === 'down') {
      limb(ctx, 50, 98, look);
      limb(ctx, 78, 98, look);
    } else if (view === 'up') {
      limb(ctx, 46, 78, look);
      limb(ctx, 82, 78, look);
    } else {
      limb(ctx, 84, 88, look);
      limb(ctx, 80, 94, look);
    }
  } else if (pose.arms === 'flail') {
    limb(ctx, 38, 80, look);
    limb(ctx, 90, 84, look);
  }

  // Head.
  hairBack(ctx, look, view);
  ctx.fillStyle = look.skin;
  ctx.strokeStyle = darken(look.skin, 0.4);
  ctx.lineWidth = 2.5;
  circle(ctx, HEAD_X, HEAD_Y, HEAD_R);
  ctx.fill();
  ctx.stroke();
  if (view === 'right') {
    // Ear on the back side.
    ctx.fillStyle = look.skin;
    circle(ctx, HEAD_X - 4, HEAD_Y + 8, 6);
    ctx.fill();
    ctx.stroke();
  }
  hairFront(ctx, look, view);
  if (view === 'down') faceDown(ctx, look, pose.face);
  else if (view === 'right') faceRight(ctx, look, pose.face);

  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Bombs and entity sheet
// ---------------------------------------------------------------------------------------------

function spark(ctx: Ctx2D, x: number, y: number, r: number): void {
  ctx.fillStyle = rgba('#fde047', 0.55);
  circle(ctx, x, y, r * 1.6);
  ctx.fill();
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + r;
    const r1 = i % 2 === 0 ? r * 1.9 : r * 1.3;
    ctx.moveTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
  ctx.stroke();
  ctx.fillStyle = '#fffbeb';
  circle(ctx, x, y, r * 0.55);
  ctx.fill();
}

function bombBody(
  ctx: Ctx2D,
  body: string,
  swell: number,
  kind: 'std' | 'pierce' | 'remote',
  lit: number,
): void {
  const cx = 64;
  const cy = 74;
  const r = 34 * swell;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, cx, 112, 30 * swell, 7);
  ctx.fill();
  if (kind === 'pierce') {
    ctx.fillStyle = '#fca5a5';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - 0.22) * r * 0.9, cy + Math.sin(a - 0.22) * r * 0.9);
      ctx.lineTo(cx + Math.cos(a) * (r + 11), cy + Math.sin(a) * (r + 11));
      ctx.lineTo(cx + Math.cos(a + 0.22) * r * 0.9, cy + Math.sin(a + 0.22) * r * 0.9);
      ctx.closePath();
      ctx.fill();
    }
  }
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, lighten(body, 0.35));
  g.addColorStop(0.5, body);
  g.addColorStop(1, darken(body, 0.55));
  ctx.fillStyle = g;
  circle(ctx, cx, cy, r);
  ctx.fill();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ellipse(ctx, cx - r * 0.38, cy - r * 0.42, r * 0.22, r * 0.13, -0.6);
  ctx.fill();
  // Cap.
  ctx.fillStyle = kind === 'remote' ? '#94a3b8' : '#71717a';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, cx - 10, cy - r - 8, 20, 14, 3);
  ctx.fill();
  ctx.stroke();
  if (kind === 'remote') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy - r - 8);
    ctx.lineTo(cx + 14, cy - r - 26);
    ctx.stroke();
    ctx.fillStyle = lit > 0 ? '#ef4444' : '#7f1d1d';
    circle(ctx, cx + 14, cy - r - 28, 6);
    ctx.fill();
    if (lit > 0) {
      ctx.fillStyle = rgba('#f87171', 0.45);
      circle(ctx, cx + 14, cy - r - 28, 12);
      ctx.fill();
    }
    // Antenna badge on the body.
    ctx.strokeStyle = rgba('#e2e8f0', 0.85);
    ctx.lineWidth = 3;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy + 8, i * 7, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
    }
    ctx.fillStyle = '#e2e8f0';
    circle(ctx, cx, cy + 8, 3);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r - 8);
    ctx.quadraticCurveTo(cx + 6, cy - r - 22, cx + 18, cy - r - 20);
    ctx.stroke();
    spark(ctx, cx + 20, cy - r - 21, 4 + lit * 3);
  }
}

function crumble(ctx: Ctx2D, step: number): void {
  const spread = step * 9;
  const alpha = 1 - step * 0.28;
  const chunks = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, 0],
  ];
  for (const [dx, dy] of chunks) {
    const size = dx === 0 ? 30 : 36 - step * 6;
    ctx.fillStyle = rgba('#a8692f', alpha);
    ctx.strokeStyle = rgba('#3f2a14', alpha);
    ctx.lineWidth = 3;
    const x = 64 + dx * (22 + spread) - size / 2;
    const y = 64 + dy * (22 + spread) - size / 2 + step * 4;
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.rotate(dx * step * 0.25 + dy * 0.1);
    roundRectPath(ctx, -size / 2, -size / 2, size, size, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = rgba('#e7e5e4', 0.45 * alpha);
  for (let i = 0; i < 6; i++) {
    circle(ctx, 30 + i * 14, 92 + ((i * 7) % 12) - step * 6, 6 + step * 3);
    ctx.fill();
  }
}

export function drawSkull(ctx: Ctx2D, cx: number, cy: number, s: number, bone = '#f5f3ff'): void {
  ctx.fillStyle = bone;
  ctx.strokeStyle = '#2e1065';
  ctx.lineWidth = s * 0.1;
  circle(ctx, cx, cy - s * 0.1, s * 0.55);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, cx - s * 0.32, cy + s * 0.2, s * 0.64, s * 0.36, s * 0.08);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2e1065';
  ellipse(ctx, cx - s * 0.22, cy - s * 0.05, s * 0.14, s * 0.17);
  ctx.fill();
  ellipse(ctx, cx + s * 0.22, cy - s * 0.05, s * 0.14, s * 0.17);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.1);
  ctx.lineTo(cx - s * 0.07, cy + s * 0.22);
  ctx.lineTo(cx + s * 0.07, cy + s * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = s * 0.06;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(cx + i * s * 0.14, cy + s * 0.32);
    ctx.lineTo(cx + i * s * 0.14, cy + s * 0.54);
  }
  ctx.stroke();
}

export function drawParachute(ctx: Ctx2D, cx: number, cy: number, s: number, kind: CoinKind = 'gold'): void {
  const top = cy - s * 0.45;
  const stripes = ['#ef4444', '#fafafa'];
  for (let i = 0; i < 5; i++) {
    const a0 = Math.PI + (i / 5) * Math.PI;
    const a1 = Math.PI + ((i + 1) / 5) * Math.PI;
    ctx.fillStyle = stripes[i % 2];
    ctx.beginPath();
    ctx.moveTo(cx, top + s * 0.18);
    ctx.arc(cx, top + s * 0.18, s * 0.46, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.arc(cx, top + s * 0.18, s * 0.46, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = '#57534e';
  ctx.lineWidth = s * 0.02;
  ctx.beginPath();
  for (const dx of [-0.44, -0.15, 0.15, 0.44]) {
    ctx.moveTo(cx + s * dx, top + s * 0.2);
    ctx.lineTo(cx, cy + s * 0.18);
  }
  ctx.stroke();
  drawCoin(ctx, cx, cy + s * 0.28, s * 0.2, kind);
}

function drawEntity(ctx: Ctx2D, frame: BombFrame): void {
  const n = Number(frame.slice(-1));
  if (frame.startsWith('bomb_std')) bombBody(ctx, '#3f3f46', [1, 1.06, 0.96][n - 1], 'std', n - 1);
  else if (frame.startsWith('bomb_pierce')) bombBody(ctx, '#9f1239', [1, 1.06, 0.96][n - 1], 'pierce', n - 1);
  else if (frame.startsWith('bomb_remote'))
    bombBody(ctx, '#1e3a8a', [1, 1.04, 1][n - 1], 'remote', n === 2 ? 1 : 0);
  else if (frame.startsWith('crumble')) crumble(ctx, n - 1);
  else if (frame === 'shield_bubble') {
    const g = ctx.createRadialGradient(64, 64, 30, 64, 64, 58);
    g.addColorStop(0, 'rgba(125,211,252,0.05)');
    g.addColorStop(0.8, 'rgba(125,211,252,0.35)');
    g.addColorStop(1, 'rgba(224,242,254,0.85)');
    ctx.fillStyle = g;
    circle(ctx, 64, 64, 58);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 48, Math.PI * 1.1, Math.PI * 1.45);
    ctx.stroke();
  } else if (frame === 'skull_floating') {
    ctx.fillStyle = 'rgba(126,34,206,0.35)';
    circle(ctx, 64, 64, 46);
    ctx.fill();
    drawSkull(ctx, 64, 60, 64, '#ede9fe');
  } else if (frame === 'p1_arrow') {
    ctx.fillStyle = '#fb923c';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(40, 30);
    ctx.lineTo(88, 30);
    ctx.lineTo(88, 62);
    ctx.lineTo(108, 62);
    ctx.lineTo(64, 108);
    ctx.lineTo(20, 62);
    ctx.lineTo(40, 62);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  } else if (frame === 'drop_parachute') drawParachute(ctx, 64, 60, 110);
}

// ---------------------------------------------------------------------------------------------
// Flames, coins, FX
// ---------------------------------------------------------------------------------------------

export function drawCoin(ctx: Ctx2D, cx: number, cy: number, r: number, kind: CoinKind): void {
  if (kind === 'bag') {
    ctx.fillStyle = '#a16207';
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.35, cy - r * 0.55);
    ctx.quadraticCurveTo(cx - r * 1.1, cy + r * 0.1, cx - r * 0.8, cy + r * 0.8);
    ctx.lineTo(cx + r * 0.8, cy + r * 0.8);
    ctx.quadraticCurveTo(cx + r * 1.1, cy + r * 0.1, cx + r * 0.35, cy - r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ca8a04';
    ellipse(ctx, cx, cy - r * 0.72, r * 0.5, r * 0.22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    circle(ctx, cx, cy + r * 0.2, r * 0.38);
    ctx.fill();
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = r * 0.1;
    ctx.stroke();
    return;
  }
  const colors: Record<Exclude<CoinKind, 'bag'>, [string, string, string]> = {
    bronze: ['#f0a868', '#b45309', '#78350f'],
    silver: ['#f1f5f9', '#94a3b8', '#334155'],
    gold: ['#fef08a', '#eab308', '#713f12'],
  };
  const [hi, mid, edge] = colors[kind];
  ctx.fillStyle = edge;
  circle(ctx, cx, cy + r * 0.12, r);
  ctx.fill();
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, hi);
  g.addColorStop(1, mid);
  ctx.fillStyle = g;
  circle(ctx, cx, cy, r);
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = r * 0.1;
  ctx.stroke();
  // Star.
  ctx.fillStyle = hi;
  ctx.strokeStyle = edge;
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 === 0 ? r * 0.55 : r * 0.24;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Flame shape for one part (pointing right for mid/tip), in a 128 cell. */
function flamePart(ctx: Ctx2D, part: 'center' | 'mid' | 'tip', n: number, color: string): void {
  const pulse = [1, 1.08, 0.9][n - 1];
  const layers: [string, number][] = [
    [color, 1],
    [lighten(color, 0.45), 0.7],
    ['#fffbeb', 0.38],
  ];
  for (const [fill, k] of layers) {
    ctx.fillStyle = fill;
    const half = 30 * pulse * k;
    if (part === 'center') {
      circle(ctx, 64, 64, 50 * pulse * k);
      ctx.fill();
      roundRectPath(ctx, 0, 64 - half, 128, half * 2, half);
      ctx.fill();
      roundRectPath(ctx, 64 - half, 0, half * 2, 128, half);
      ctx.fill();
    } else if (part === 'mid') {
      ctx.fillRect(-1, 64 - half, 130, half * 2);
      // Wavy edges.
      for (let i = 0; i < 4; i++) {
        circle(ctx, 16 + i * 32, 64 - half + 2, half * 0.35);
        ctx.fill();
        circle(ctx, 32 + i * 32 - 16, 64 + half - 2, half * 0.35);
        ctx.fill();
      }
    } else {
      const len = 100 * pulse * (0.75 + k * 0.25);
      ctx.beginPath();
      ctx.moveTo(-1, 64 - half);
      ctx.lineTo(len - half, 64 - half);
      ctx.quadraticCurveTo(len + half * 0.6, 64, len - half, 64 + half);
      ctx.lineTo(-1, 64 + half);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function drawFlameFxFrame(ctx: Ctx2D, frame: FlameFrame, color = '#f97316'): void {
  const n = Number(frame.slice(-1));
  if (frame.startsWith('flame_center')) flamePart(ctx, 'center', n, color);
  else if (frame.startsWith('flame_mid')) flamePart(ctx, 'mid', n, color);
  else if (frame.startsWith('flame_tip')) flamePart(ctx, 'tip', n, color);
  else if (frame.startsWith('coin_')) drawCoin(ctx, 64, 62, 40, frame.slice(5) as CoinKind);
  else if (frame.startsWith('puff')) {
    ctx.fillStyle = n === 1 ? 'rgba(245,245,244,0.95)' : 'rgba(214,211,209,0.6)';
    const r = n === 1 ? 22 : 30;
    for (const [dx, dy] of [
      [0, 0],
      [-24, 8],
      [24, 6],
      [-10, -18],
      [14, -16],
      [0, 22],
    ]) {
      circle(ctx, 64 + dx * (n === 1 ? 1 : 1.4), 64 + dy * (n === 1 ? 1 : 1.4), r);
      ctx.fill();
    }
  } else if (frame === 'spark_burst') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r0 = i % 2 === 0 ? 22 : 30;
      const r1 = i % 2 === 0 ? 58 : 46;
      ctx.moveTo(64 + Math.cos(a) * r0, 64 + Math.sin(a) * r0);
      ctx.lineTo(64 + Math.cos(a) * r1, 64 + Math.sin(a) * r1);
    }
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    circle(ctx, 64, 64, 16);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------------------------
// Power-up badges
// ---------------------------------------------------------------------------------------------

export const POWERUP_COLORS: Record<PowerUpType, string> = {
  bomb_up: '#2563eb',
  fire_up: '#ea580c',
  full_fire: '#dc2626',
  speed_up: '#16a34a',
  slow_down: '#991b1b',
  bomb_kick: '#0d9488',
  power_glove: '#db2777',
  boxing_glove: '#ca8a04',
  remote_control: '#475569',
  pierce_bomb: '#be123c',
  line_bomb: '#4f46e5',
  bomb_pass: '#7c3aed',
  wall_pass: '#92400e',
  heart_armor: '#e11d48',
  invincible_vest: '#d97706',
  skull_curse: '#3b0764',
};

function miniBomb(ctx: Ctx2D, x: number, y: number, r: number, body = '#18181b'): void {
  ctx.fillStyle = body;
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ellipse(ctx, x - r * 0.35, y - r * 0.4, r * 0.25, r * 0.15, -0.6);
  ctx.fill();
  ctx.fillStyle = '#71717a';
  ctx.fillRect(x - r * 0.28, y - r * 1.2, r * 0.56, r * 0.35);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.2);
  ctx.quadraticCurveTo(x + r * 0.2, y - r * 1.6, x + r * 0.6, y - r * 1.55);
  ctx.stroke();
}

function flameGlyph(ctx: Ctx2D, x: number, y: number, s: number, outer = '#fde047', inner = '#ffffff'): void {
  const draw = (k: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x, y - s * k);
    ctx.bezierCurveTo(
      x + s * 0.55 * k,
      y - s * 0.35 * k,
      x + s * 0.6 * k,
      y + s * 0.5 * k,
      x,
      y + s * 0.55 * k,
    );
    ctx.bezierCurveTo(
      x - s * 0.6 * k,
      y + s * 0.5 * k,
      x - s * 0.55 * k,
      y - s * 0.2 * k,
      x - s * 0.2 * k,
      y - s * 0.45 * k,
    );
    ctx.quadraticCurveTo(x - s * 0.05 * k, y - s * 0.2 * k, x, y - s * k);
    ctx.fill();
  };
  draw(1, outer);
  draw(0.55, inner);
}

function plusSign(ctx: Ctx2D, x: number, y: number, s: number): void {
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.18, y - s * 0.55);
  ctx.lineTo(x + s * 0.18, y - s * 0.55);
  ctx.lineTo(x + s * 0.18, y - s * 0.18);
  ctx.lineTo(x + s * 0.55, y - s * 0.18);
  ctx.lineTo(x + s * 0.55, y + s * 0.18);
  ctx.lineTo(x + s * 0.18, y + s * 0.18);
  ctx.lineTo(x + s * 0.18, y + s * 0.55);
  ctx.lineTo(x - s * 0.18, y + s * 0.55);
  ctx.lineTo(x - s * 0.18, y + s * 0.18);
  ctx.lineTo(x - s * 0.55, y + s * 0.18);
  ctx.lineTo(x - s * 0.55, y - s * 0.18);
  ctx.lineTo(x - s * 0.18, y - s * 0.18);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
}

function chevrons(ctx: Ctx2D, x: number, y: number, s: number, dir: 1 | -1, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const ox = x + (i - 0.5) * s * 0.5 * dir;
    ctx.beginPath();
    ctx.moveTo(ox - s * 0.2 * dir, y - s * 0.35);
    ctx.lineTo(ox + s * 0.15 * dir, y);
    ctx.lineTo(ox - s * 0.2 * dir, y + s * 0.35);
    ctx.stroke();
  }
}

function glove(ctx: Ctx2D, x: number, y: number, s: number, fill: string, boxing: boolean): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = darken(fill, 0.55);
  ctx.lineWidth = s * 0.06;
  if (boxing) {
    ellipse(ctx, x + s * 0.05, y - s * 0.08, s * 0.42, s * 0.36);
    ctx.fill();
    ctx.stroke();
    ellipse(ctx, x - s * 0.32, y + s * 0.05, s * 0.16, s * 0.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    roundRectPath(ctx, x - s * 0.22, y + s * 0.22, s * 0.48, s * 0.24, s * 0.06);
    ctx.fill();
    ctx.stroke();
    return;
  }
  roundRectPath(ctx, x - s * 0.32, y - s * 0.1, s * 0.62, s * 0.52, s * 0.14);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    roundRectPath(ctx, x - s * 0.32 + i * s * 0.16, y - s * 0.46, s * 0.14, s * 0.42, s * 0.07);
    ctx.fill();
    ctx.stroke();
  }
  roundRectPath(ctx, x + s * 0.24, y - s * 0.02, s * 0.24, s * 0.14, s * 0.07);
  ctx.fill();
  ctx.stroke();
}

function heart(ctx: Ctx2D, x: number, y: number, s: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.45);
  ctx.bezierCurveTo(x - s * 0.7, y, x - s * 0.45, y - s * 0.55, x, y - s * 0.22);
  ctx.bezierCurveTo(x + s * 0.45, y - s * 0.55, x + s * 0.7, y, x, y + s * 0.45);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = s * 0.07;
  ctx.stroke();
}

function brick(ctx: Ctx2D, x: number, y: number, s: number): void {
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = s * 0.05;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const off = row % 2 === 0 ? 0 : -s * 0.15;
      const bx = x - s * 0.45 + col * s * 0.3 + off;
      if (bx < x - s * 0.5 || bx + s * 0.3 > x + s * 0.55) continue;
      roundRectPath(ctx, bx, y - s * 0.45 + row * s * 0.3, s * 0.28, s * 0.26, s * 0.03);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function ghostArrow(ctx: Ctx2D, x: number, y: number, s: number): void {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = s * 0.04;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.55, y - s * 0.1);
  ctx.lineTo(x + s * 0.2, y - s * 0.1);
  ctx.lineTo(x + s * 0.2, y - s * 0.28);
  ctx.lineTo(x + s * 0.55, y);
  ctx.lineTo(x + s * 0.2, y + s * 0.28);
  ctx.lineTo(x + s * 0.2, y + s * 0.1);
  ctx.lineTo(x - s * 0.55, y + s * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** A power-up badge in a 128 cell. */
export function drawPowerupIcon(ctx: Ctx2D, type: PowerUpType): void {
  const color = POWERUP_COLORS[type];
  const skull = type === 'skull_curse';
  // Badge.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRectPath(ctx, 14, 18, 104, 104, 22);
  ctx.fill();
  const g = ctx.createLinearGradient(0, 10, 0, 118);
  g.addColorStop(0, lighten(color, skull ? 0.2 : 0.35));
  g.addColorStop(1, darken(color, 0.25));
  ctx.fillStyle = g;
  roundRectPath(ctx, 10, 10, 108, 108, 22);
  ctx.fill();
  ctx.strokeStyle = skull ? '#c084fc' : type === 'slow_down' ? '#fecaca' : '#ffffff';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRectPath(ctx, 18, 16, 92, 34, 14);
  ctx.fill();

  const cx = 64;
  const cy = 66;
  switch (type) {
    case 'bomb_up':
      miniBomb(ctx, cx - 6, cy + 6, 28);
      plusSign(ctx, cx + 26, cy - 22, 30);
      break;
    case 'fire_up':
      flameGlyph(ctx, cx - 4, cy + 4, 46);
      plusSign(ctx, cx + 28, cy - 22, 28);
      break;
    case 'full_fire':
      flameGlyph(ctx, cx, cy + 6, 50, '#fde047', '#fff7ed');
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 26);
      ctx.lineTo(cx - 24, cy - 44);
      ctx.lineTo(cx - 12, cy - 34);
      ctx.lineTo(cx, cy - 48);
      ctx.lineTo(cx + 12, cy - 34);
      ctx.lineTo(cx + 24, cy - 44);
      ctx.lineTo(cx + 24, cy - 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'speed_up':
      // Roller skate.
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 30, cy - 30);
      ctx.lineTo(cx - 6, cy - 30);
      ctx.lineTo(cx - 4, cy - 2);
      ctx.lineTo(cx + 26, cy + 4);
      ctx.quadraticCurveTo(cx + 34, cy + 8, cx + 30, cy + 18);
      ctx.lineTo(cx - 32, cy + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      for (const wx of [-22, 0, 22]) {
        circle(ctx, cx + wx, cy + 28, 8);
        ctx.fill();
        ctx.stroke();
      }
      chevrons(ctx, cx - 40, cy - 6, 22, 1, 'rgba(255,255,255,0.8)');
      break;
    case 'slow_down':
      // Snail shell + down chevrons.
      ctx.fillStyle = '#fecaca';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 4;
      ellipse(ctx, cx - 2, cy + 22, 36, 10);
      ctx.fill();
      ctx.stroke();
      circle(ctx, cx - 6, cy - 2, 24);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (let t = 0; t < 30; t++) {
        const a = t * 0.38;
        const r = 2 + t * 0.62;
        const px = cx - 6 + Math.cos(a) * r;
        const py = cy - 2 + Math.sin(a) * r;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 28, cy + 16);
      ctx.lineTo(cx + 34, cy - 10);
      ctx.stroke();
      circle(ctx, cx + 34, cy - 12, 4);
      ctx.fill();
      break;
    case 'bomb_kick':
      miniBomb(ctx, cx + 22, cy + 12, 20);
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#134e4a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 40, cy - 36);
      ctx.lineTo(cx - 20, cy - 36);
      ctx.lineTo(cx - 16, cy + 2);
      ctx.quadraticCurveTo(cx + 4, cy + 2, cx + 2, cy + 22);
      ctx.lineTo(cx - 40, cy + 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy - 22);
      ctx.lineTo(cx + 14, cy - 30);
      ctx.moveTo(cx + 8, cy - 10);
      ctx.lineTo(cx + 22, cy - 14);
      ctx.stroke();
      break;
    case 'power_glove':
      glove(ctx, cx, cy + 10, 70, '#fdf2f8', false);
      miniBomb(ctx, cx + 4, cy - 34, 13);
      break;
    case 'boxing_glove':
      glove(ctx, cx, cy, 80, '#ef4444', true);
      break;
    case 'remote_control':
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      roundRectPath(ctx, cx - 20, cy - 22, 40, 54, 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 10, cy - 22);
      ctx.lineTo(cx + 18, cy - 44);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      circle(ctx, cx + 18, cy - 46, 6);
      ctx.fill();
      circle(ctx, cx, cy - 4, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx - 12, cy + 14, 8, 8);
      ctx.fillRect(cx + 4, cy + 14, 8, 8);
      break;
    case 'pierce_bomb':
      miniBomb(ctx, cx, cy + 6, 28, '#4c0519');
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 44, cy + 22);
      ctx.lineTo(cx + 34, cy - 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 46, cy - 15);
      ctx.lineTo(cx + 26, cy - 22);
      ctx.lineTo(cx + 34, cy + 2);
      ctx.closePath();
      ctx.fill();
      break;
    case 'line_bomb':
      for (let i = 0; i < 3; i++) miniBomb(ctx, cx - 30 + i * 30, cy + 10 - i * 2, 15);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(cx - 44, cy + 34);
      ctx.lineTo(cx + 44, cy + 34);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    case 'bomb_pass':
      ctx.globalAlpha = 0.55;
      miniBomb(ctx, cx + 4, cy + 6, 28);
      ctx.globalAlpha = 1;
      ghostArrow(ctx, cx, cy + 6, 70);
      break;
    case 'wall_pass':
      ctx.globalAlpha = 0.7;
      brick(ctx, cx + 4, cy + 4, 80);
      ctx.globalAlpha = 1;
      ghostArrow(ctx, cx, cy + 4, 74);
      break;
    case 'heart_armor':
      heart(ctx, cx, cy + 2, 76, '#fb7185');
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ellipse(ctx, cx - 16, cy - 10, 8, 5, -0.6);
      ctx.fill();
      break;
    case 'invincible_vest':
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 36);
      ctx.lineTo(cx + 32, cy - 24);
      ctx.quadraticCurveTo(cx + 30, cy + 20, cx, cy + 38);
      ctx.quadraticCurveTo(cx - 30, cy + 20, cx - 32, cy - 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? 18 : 8;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'skull_curse':
      drawSkull(ctx, cx, cy, 64, '#e9d5ff');
      break;
  }
}

/** Round purple skull badge for an active curse (HUD), diameter s centred at (cx, cy). */
export function drawCurseBadge(ctx: Ctx2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.fillStyle = '#581c87';
  circle(ctx, cx, cy, s / 2);
  ctx.fill();
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = s * 0.07;
  ctx.stroke();
  drawSkull(ctx, cx, cy, s * 0.6, '#f3e8ff');
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Arena tiles
// ---------------------------------------------------------------------------------------------

interface ThemePalette {
  floorA: string;
  floorB: string;
  hard: string;
  soft: string;
  border: string;
  accent: string;
}

export const THEME_PALETTES: Record<ArenaTheme, ThemePalette> = {
  courtyard: {
    floorA: '#4ade80',
    floorB: '#3fc673',
    hard: '#a8a29e',
    soft: '#c2703d',
    border: '#57534e',
    accent: '#facc15',
  },
  factory: {
    floorA: '#6b7280',
    floorB: '#636a77',
    hard: '#94a3b8',
    soft: '#b45309',
    border: '#334155',
    accent: '#facc15',
  },
  frost: {
    floorA: '#e0f2fe',
    floorB: '#d3ebfb',
    hard: '#7dd3fc',
    soft: '#f8fafc',
    border: '#0c4a6e',
    accent: '#38bdf8',
  },
  temple: {
    floorA: '#e9c98b',
    floorB: '#e0bd7c',
    hard: '#b8894b',
    soft: '#c2410c',
    border: '#7c4a1e',
    accent: '#2dd4bf',
  },
};

function bevelBlock(ctx: Ctx2D, base: string, inset = 8): void {
  ctx.fillStyle = darken(base, 0.45);
  ctx.fillRect(0, 0, CELL, CELL);
  ctx.fillStyle = base;
  roundRectPath(ctx, 3, 3, CELL - 6, CELL - 12, 10);
  ctx.fill();
  ctx.fillStyle = lighten(base, 0.3);
  roundRectPath(ctx, inset, inset, CELL - inset * 2, 14, 6);
  ctx.fill();
  ctx.fillStyle = darken(base, 0.2);
  ctx.fillRect(3, CELL - 22, CELL - 6, 10);
}

function speckles(ctx: Ctx2D, color: string, n: number, seed: number, size = 4): void {
  ctx.fillStyle = color;
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 9301 + 49297) % 233280;
    const x = (s / 233280) * CELL;
    s = (s * 9301 + 49297) % 233280;
    const y = (s / 233280) * CELL;
    ctx.fillRect(x, y, size, size);
  }
}

function floor(ctx: Ctx2D, theme: ArenaTheme, alt: boolean): void {
  const p = THEME_PALETTES[theme];
  const base = alt ? p.floorB : p.floorA;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, CELL, CELL);
  switch (theme) {
    case 'courtyard':
      ctx.strokeStyle = darken(base, 0.18);
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (const [x, y] of [
        [24, 30],
        [80, 22],
        [52, 78],
        [100, 96],
        [20, 104],
      ]) {
        ctx.beginPath();
        ctx.moveTo(x, y + 8);
        ctx.lineTo(x - 4, y);
        ctx.moveTo(x, y + 8);
        ctx.lineTo(x + 4, y - 1);
        ctx.stroke();
      }
      break;
    case 'factory':
      ctx.strokeStyle = darken(base, 0.25);
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, CELL - 4, CELL - 4);
      ctx.fillStyle = lighten(base, 0.15);
      for (let y = 16; y < CELL; y += 32) {
        for (let x = 16 + ((y / 32) % 2) * 16; x < CELL; x += 32) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-6, -2, 12, 4);
          ctx.restore();
        }
      }
      ctx.fillStyle = darken(base, 0.35);
      for (const [x, y] of [
        [10, 10],
        [118, 10],
        [10, 118],
        [118, 118],
      ]) {
        circle(ctx, x, y, 4);
        ctx.fill();
      }
      break;
    case 'frost':
      speckles(ctx, '#ffffff', 24, alt ? 7 : 3, 5);
      speckles(ctx, '#bae6fd', 10, alt ? 11 : 5, 4);
      break;
    case 'temple':
      ctx.strokeStyle = darken(base, 0.18);
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, CELL - 4, CELL - 4);
      ctx.beginPath();
      ctx.moveTo(2, 64);
      ctx.lineTo(126, 64);
      ctx.moveTo(alt ? 40 : 88, 2);
      ctx.lineTo(alt ? 40 : 88, 64);
      ctx.moveTo(alt ? 88 : 40, 64);
      ctx.lineTo(alt ? 88 : 40, 126);
      ctx.stroke();
      break;
  }
}

function hardWall(ctx: Ctx2D, theme: ArenaTheme): void {
  const p = THEME_PALETTES[theme];
  bevelBlock(ctx, p.hard);
  if (theme === 'factory') {
    ctx.fillStyle = darken(p.hard, 0.35);
    for (const [x, y] of [
      [20, 20],
      [108, 20],
      [20, 92],
      [108, 92],
    ]) {
      circle(ctx, x, y, 6);
      ctx.fill();
    }
  } else if (theme === 'frost') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(30, 90);
    ctx.lineTo(56, 40);
    ctx.moveTo(60, 96);
    ctx.lineTo(90, 36);
    ctx.stroke();
  } else if (theme === 'temple') {
    ctx.strokeStyle = darken(p.hard, 0.4);
    ctx.lineWidth = 5;
    ctx.strokeRect(30, 30, 68, 56);
    ctx.beginPath();
    ctx.arc(64, 58, 12, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = darken(p.hard, 0.3);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(20, 60);
    ctx.lineTo(108, 60);
    ctx.moveTo(64, 26);
    ctx.lineTo(64, 60);
    ctx.moveTo(40, 60);
    ctx.lineTo(40, 100);
    ctx.moveTo(88, 60);
    ctx.lineTo(88, 100);
    ctx.stroke();
  }
}

function softBlock(ctx: Ctx2D, theme: ArenaTheme): void {
  const p = THEME_PALETTES[theme];
  ctx.fillStyle = darken(p.soft, 0.5);
  ctx.fillRect(0, 0, CELL, CELL);
  if (theme === 'factory') {
    // Wooden crate.
    ctx.fillStyle = p.soft;
    ctx.fillRect(6, 6, CELL - 12, CELL - 18);
    ctx.strokeStyle = darken(p.soft, 0.45);
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, CELL - 20, CELL - 26);
    ctx.beginPath();
    ctx.moveTo(14, 14);
    ctx.lineTo(CELL - 14, CELL - 20);
    ctx.stroke();
    return;
  }
  if (theme === 'frost') {
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(0, 0, CELL, CELL);
    ctx.fillStyle = p.soft;
    roundRectPath(ctx, 4, 4, CELL - 8, CELL - 16, 24);
    ctx.fill();
    ctx.fillStyle = '#dbeafe';
    roundRectPath(ctx, 14, 60, CELL - 28, 40, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, 40, 34, 10);
    ctx.fill();
    return;
  }
  if (theme === 'temple') {
    // Clay pot on sandstone.
    ctx.fillStyle = THEME_PALETTES.temple.floorB;
    ctx.fillRect(0, 0, CELL, CELL);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, 64, 112, 46, 10);
    ctx.fill();
    ctx.fillStyle = p.soft;
    ctx.strokeStyle = darken(p.soft, 0.5);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(40, 18);
    ctx.lineTo(88, 18);
    ctx.quadraticCurveTo(124, 64, 92, 112);
    ctx.lineTo(36, 112);
    ctx.quadraticCurveTo(4, 64, 40, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(26, 62);
    ctx.lineTo(102, 62);
    ctx.stroke();
    return;
  }
  // Courtyard bricks.
  ctx.fillStyle = p.soft;
  ctx.strokeStyle = darken(p.soft, 0.5);
  ctx.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    const h = 28;
    const y = 4 + row * h;
    const off = row % 2 === 0 ? 0 : -30;
    for (let x = off; x < CELL; x += 60) {
      roundRectPath(ctx, x + 3, y + 2, 56, h - 4, 4);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(6, 6, CELL - 12, 6);
}

function borderWall(ctx: Ctx2D, theme: ArenaTheme): void {
  const p = THEME_PALETTES[theme];
  bevelBlock(ctx, p.border, 10);
  if (theme === 'factory') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(8, 92, 112, 16);
    ctx.clip();
    for (let x = -20; x < 140; x += 24) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(x, 108);
      ctx.lineTo(x + 12, 108);
      ctx.lineTo(x + 28, 92);
      ctx.lineTo(x + 16, 92);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (theme === 'courtyard') {
    // Hedge-topped wall.
    ctx.fillStyle = '#15803d';
    for (let x = 12; x < CELL; x += 26) {
      circle(ctx, x, 24, 16);
      ctx.fill();
    }
  } else if (theme === 'frost') {
    ctx.fillStyle = '#f8fafc';
    for (let x = 10; x < CELL; x += 24) {
      circle(ctx, x, 14, 14);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30, 70);
    ctx.lineTo(64, 40);
    ctx.lineTo(98, 70);
    ctx.closePath();
    ctx.stroke();
  }
}

function suddenDeathBlock(ctx: Ctx2D): void {
  bevelBlock(ctx, '#71717a');
  ctx.save();
  roundRectPath(ctx, 16, 30, 96, 56, 8);
  ctx.clip();
  for (let x = -60; x < 160; x += 28) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(x, 86);
    ctx.lineTo(x + 14, 86);
    ctx.lineTo(x + 70, 30);
    ctx.lineTo(x + 56, 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  roundRectPath(ctx, 16, 30, 96, 56, 8);
  ctx.stroke();
  ctx.fillStyle = '#3f3f46';
  for (const [x, y] of [
    [14, 14],
    [114, 14],
    [14, 100],
    [114, 100],
  ]) {
    circle(ctx, x, y, 5);
    ctx.fill();
  }
}

function conveyor(ctx: Ctx2D): void {
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, CELL, CELL);
  ctx.fillStyle = '#374151';
  ctx.fillRect(0, 12, CELL, CELL - 24);
  ctx.fillStyle = '#4b5563';
  for (let x = 0; x < CELL; x += 16) ctx.fillRect(x, 12, 6, CELL - 24);
  // Arrows pointing right (rotated in code).
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#713f12';
  ctx.lineWidth = 3;
  for (const ax of [20, 84]) {
    ctx.beginPath();
    ctx.moveTo(ax, 40);
    ctx.lineTo(ax + 24, 64);
    ctx.lineTo(ax, 88);
    ctx.lineTo(ax + 12, 64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 4, CELL, 6);
  ctx.fillRect(0, CELL - 10, CELL, 6);
}

function warpPad(ctx: Ctx2D, color: string): void {
  floor(ctx, 'temple', false);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 56);
  g.addColorStop(0, lighten(color, 0.7));
  g.addColorStop(0.5, rgba(color, 0.85));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  circle(ctx, 64, 64, 56);
  ctx.fill();
  ctx.strokeStyle = darken(color, 0.4);
  ctx.lineWidth = 6;
  circle(ctx, 64, 64, 42);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    ctx.moveTo(64 + Math.cos(a) * 18, 64 + Math.sin(a) * 18);
    ctx.arc(64, 64, 18, a, a + 1.2);
  }
  ctx.stroke();
}

function iceTile(ctx: Ctx2D): void {
  const g = ctx.createLinearGradient(0, 0, CELL, CELL);
  g.addColorStop(0, '#a5f3fc');
  g.addColorStop(1, '#38bdf8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CELL, CELL);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(18, 50);
  ctx.lineTo(50, 18);
  ctx.moveTo(30, 98);
  ctx.lineTo(98, 30);
  ctx.moveTo(84, 112);
  ctx.lineTo(112, 84);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(14,116,144,0.4)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, CELL - 4, CELL - 4);
}

export function drawTileFrame(ctx: Ctx2D, theme: ArenaTheme, frame: TileFrame): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CELL, CELL);
  ctx.clip();
  switch (frame) {
    case 'floor_a':
      floor(ctx, theme, false);
      break;
    case 'floor_b':
      floor(ctx, theme, true);
      break;
    case 'hard_wall':
      hardWall(ctx, theme);
      break;
    case 'soft_block':
      softBlock(ctx, theme);
      break;
    case 'border_wall':
      borderWall(ctx, theme);
      break;
    case 'sudden_death_block':
      suddenDeathBlock(ctx);
      break;
    case 'special_tile_1':
      if (theme === 'factory') conveyor(ctx);
      else if (theme === 'frost') iceTile(ctx);
      else if (theme === 'temple') warpPad(ctx, '#2dd4bf');
      else {
        floor(ctx, theme, false);
        for (const [x, y, c] of [
          [36, 40, '#f472b6'],
          [86, 52, '#facc15'],
          [56, 92, '#ffffff'],
        ] as const) {
          ctx.fillStyle = c;
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            circle(ctx, x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6);
            ctx.fill();
          }
          ctx.fillStyle = '#f59e0b';
          circle(ctx, x, y, 4);
          ctx.fill();
        }
      }
      break;
    case 'special_tile_2':
      if (theme === 'temple') warpPad(ctx, '#e879f9');
      else if (theme === 'factory') {
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(0, 0, CELL, CELL);
        ctx.fillStyle = '#4b5563';
        for (let y = 8; y < CELL; y += 20) ctx.fillRect(8, y, CELL - 16, 8);
      } else if (theme === 'frost') {
        floor(ctx, theme, false);
        ctx.fillStyle = '#ffffff';
        ellipse(ctx, 64, 80, 40, 18);
        ctx.fill();
      } else {
        ctx.fillStyle = '#d6d3d1';
        ctx.fillRect(0, 0, CELL, CELL);
        ctx.strokeStyle = '#a8a29e';
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, 56, 56);
        ctx.strokeRect(68, 4, 56, 56);
        ctx.strokeRect(4, 68, 56, 56);
        ctx.strokeRect(68, 68, 56, 56);
      }
      break;
  }
  ctx.restore();
}

/** Draws the bomb/FX entity frame in a cell at (ox, oy). */
export function drawEntityFrame(ctx: Ctx2D, frame: BombFrame, ox = 0, oy = 0): void {
  ctx.save();
  ctx.translate(ox, oy);
  drawEntity(ctx, frame);
  ctx.restore();
}
