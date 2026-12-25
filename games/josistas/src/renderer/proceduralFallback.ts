/**
 * Procedural stand-in art: seated chibi Josistas (front, side profile and back views, arms on the table) and
 * the league balls & FX, painted into the same layouts the drop-in sheets use.
 */
import type { SeatOccupant, SeatPose } from '../engine/types';
import { ballColor, LOOKS, type Look } from './looks';
import {
  BACK_POSES,
  BALL_FX_FRAMES,
  type BallFxFrame,
  CELL,
  CHAR_CELL,
  frameCell,
  PORTRAIT_INDEX,
  SEAT_POSES,
} from './sheets';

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

const INK = '#1e1b2e';
const PANTS = '#334155';
const SHOE = '#111827';
const STOOL = '#7c4a24';

/** Mixes a #rrggbb colour toward black (amount < 0) or white (amount > 0). */
function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const target = amount < 0 ? 0 : 255;
  const t = Math.abs(amount);
  const mix = (c: number) => Math.round(c + (target - c) * t);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function outlined(ctx: Ctx2D, fill: string, width = 4): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.stroke();
}

function line(ctx: Ctx2D, points: readonly number[], color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

/** Shoulder → elbow → hand, with an ink outline: sleeve in the shirt colour, forearm and hand in skin. */
function arm(
  ctx: Ctx2D,
  look: Look,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  hx: number,
  hy: number,
): void {
  const skin = look.mannequin ? '#cbd5e1' : look.skin;
  line(ctx, [sx, sy, ex, ey, hx, hy], INK, 24);
  line(ctx, [sx, sy, ex, ey, hx, hy], skin, 16);
  line(ctx, [sx, sy, sx + (ex - sx) * 0.7, sy + (ey - sy) * 0.7], look.shirt, 18);
  ctx.beginPath();
  ctx.arc(hx, hy, 12, 0, Math.PI * 2);
  outlined(ctx, skin, 3);
}

function mug(ctx: Ctx2D, x: number, y: number, handleLeft: boolean): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(handleLeft ? x : x + 26, y + 14, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x, y, 26, 30, 4);
  outlined(ctx, '#ffffff', 3);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(x + 2, y + 6, 22, 5);
}

/** Pointy hat (Drica), brim at (x, y), `height` tall, tip shifted by `lean`. */
function hat(ctx: Ctx2D, x: number, y: number, width: number, height: number, lean: number): void {
  ctx.beginPath();
  ctx.moveTo(x - width / 2, y);
  ctx.lineTo(x + width / 2, y - 4);
  ctx.lineTo(x + lean, y - height);
  ctx.closePath();
  outlined(ctx, '#7c2d12', 3);
  ctx.beginPath();
  ctx.ellipse(x, y - 2, width / 2 + 14, 9, -0.04, 0, Math.PI * 2);
  outlined(ctx, '#3b1d0e', 3);
  ctx.fillStyle = '#3b1d0e';
  ctx.fillRect(x - width / 2 + 10, y - 22, width - 20, 14);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(x - 8, y - 22, 16, 14);
}

function mouth(ctx: Ctx2D, look: Look, pose: SeatPose, x: number, y: number, r: number): void {
  const ink = look.beard ? '#fca5a5' : INK;
  if (pose === 'oops') {
    circle(ctx, x, y + 2, r * 0.6, INK);
  } else if (look.scowl) {
    line(ctx, [x - r, y + 2, x + r, y], ink, 4);
  } else if (pose === 'cheer' || pose === 'hands_up') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(x, y - 2, r, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#f87171';
    ctx.beginPath();
    ctx.arc(x, y + r * 0.45, r * 0.5, Math.PI, 0);
    ctx.fill();
  } else {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y - r * 0.6, r, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
}

function eye(ctx: Ctx2D, x: number, y: number): void {
  ellipse(ctx, x, y, 5.5, 8, INK);
  circle(ctx, x + 2, y - 3, 2.2, '#ffffff');
}

// ---- Front view (rows 1–2): facing the viewer, arms on the table in front ----

/** Hands [left x, y, right x, y] per pose, in 256-px cell coordinates. */
const FRONT_HANDS: Record<SeatPose, [number, number, number, number]> = {
  bob_1: [72, 228, 184, 228],
  bob_2: [76, 222, 180, 222],
  pass_right: [142, 222, 218, 206],
  pass_left: [38, 206, 114, 222],
  lift: [104, 40, 152, 40],
  hands_up: [48, 40, 208, 40],
  oops: [86, 112, 170, 112],
  cheer: [56, 22, 200, 22],
};

function frontHairBack(ctx: Ctx2D, look: Look, cx: number, cy: number): void {
  const c = look.hairColor;
  switch (look.hair) {
    case 'long':
    case 'layered':
      ctx.beginPath();
      ctx.roundRect(cx - 52, cy - 16, 104, 104, [0, 0, 26, 26]);
      outlined(ctx, c, 3);
      break;
    case 'bob':
      ctx.beginPath();
      ctx.roundRect(cx - 52, cy - 16, 104, 62, [0, 0, 22, 22]);
      outlined(ctx, c, 3);
      break;
    case 'mane':
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        circle(ctx, cx + Math.cos(a) * 52, cy - 8 + Math.sin(a) * 44, 26, c);
      }
      if (look.streak) circle(ctx, cx - 28, cy - 50, 16, look.streak);
      break;
    case 'ringlets':
      for (let i = 0; i < 9; i++) circle(ctx, cx - 52 + i * 13, cy + 22 + (i % 2) * 10, 16, c);
      break;
    default:
      break;
  }
}

function frontHairTop(ctx: Ctx2D, look: Look, cx: number, cy: number): void {
  const c = look.hairColor;
  switch (look.hair) {
    case 'bob':
    case 'long':
    case 'layered':
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 16, 48, 32, 0, Math.PI, 0);
      ctx.fill();
      if (look.bangs) ctx.fillRect(cx - 40, cy - 30, 80, 18);
      if (look.hair === 'layered') {
        ctx.beginPath();
        ctx.moveTo(cx - 44, cy - 24);
        ctx.lineTo(cx + 12, cy - 30);
        ctx.lineTo(cx - 30, cy + 2);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'short':
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 22, 46, 26, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(cx - 46, cy - 24, 92, 6);
      break;
    case 'curls':
    case 'ringlets':
      for (let i = 0; i < 7; i++) circle(ctx, cx - 36 + i * 12, cy - 36 - (i % 2) * 6, 14, c);
      break;
    case 'asym':
      for (let i = 0; i < 6; i++)
        circle(ctx, cx - 24 + i * 14, cy - 36 - (i % 2) * 8, 16, i === 3 ? (look.streak ?? c) : c);
      circle(ctx, cx + 30, cy - 44, 9, '#fde047');
      break;
    case 'mane':
      for (let i = 0; i < 6; i++)
        circle(ctx, cx - 32 + i * 13, cy - 36, 14, i < 2 && look.streak ? look.streak : c);
      break;
    case 'none':
      break;
  }
  if (look.hat) hat(ctx, cx, cy - 28, 112, 58, 6);
}

function frontFace(ctx: Ctx2D, look: Look, pose: SeatPose, cx: number, cy: number): void {
  if (look.mannequin) {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0.25, Math.PI - 0.25);
    ctx.stroke();
    return;
  }
  const ey = cy + 4;
  if (look.blush) {
    ellipse(ctx, cx - 28, ey + 16, 9, 5, 'rgba(244,114,182,0.6)');
    ellipse(ctx, cx + 28, ey + 16, 9, 5, 'rgba(244,114,182,0.6)');
  }
  if (pose === 'oops') {
    line(ctx, [cx - 24, ey - 4, cx - 12, ey, cx - 24, ey + 4], INK, 4);
    line(ctx, [cx + 24, ey - 4, cx + 12, ey, cx + 24, ey + 4], INK, 4);
  } else {
    eye(ctx, cx - 17, ey);
    eye(ctx, cx + 17, ey);
  }
  if (look.glasses) {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    for (const dx of [-17, 17]) {
      ctx.beginPath();
      ctx.arc(cx + dx, ey, 13, 0, Math.PI * 2);
      ctx.stroke();
    }
    line(ctx, [cx - 4, ey - 2, cx + 4, ey - 2], '#78350f', 4);
  }
  if (look.scowl) {
    line(ctx, [cx - 28, ey - 20, cx - 9, ey - 12], INK, 5);
    line(ctx, [cx + 28, ey - 20, cx + 9, ey - 12], INK, 5);
  }
  if (look.beard) {
    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 22, 34, 22, 0, 0, Math.PI);
    ctx.fill();
  }
  mouth(ctx, look, pose, cx, cy + 26, 11);
}

function paintFront(ctx: Ctx2D, look: Look, pose: SeatPose): void {
  const bob = pose === 'bob_2' ? 4 : 0;
  const cx = 128;
  const headY = 96 + bob;
  frontHairBack(ctx, look, cx, headY);
  // Torso with the LNEJ hem and jersey number.
  ctx.beginPath();
  ctx.roundRect(76, 148 + bob, 104, 102 - bob, [30, 30, 10, 10]);
  outlined(ctx, look.shirt);
  ctx.fillStyle = shade(look.shirt, -0.18);
  ctx.fillRect(78, 222, 100, 14);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(78, 236, 100, 8);
  ctx.beginPath();
  ctx.arc(cx, 194 + bob, 17, 0, Math.PI * 2);
  outlined(ctx, '#ffffff', 3);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(look.mannequin ? '00' : String(look.number), cx, 195 + bob);
  // Neck, ears and head.
  ctx.fillStyle = shade(look.skin, -0.15);
  ctx.fillRect(cx - 13, headY + 34, 26, 22);
  for (const dx of [-44, 44]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx, headY + 6, 9, 12, 0, 0, Math.PI * 2);
    outlined(ctx, look.skin, 3);
  }
  ctx.beginPath();
  ctx.arc(cx, headY, 44, 0, Math.PI * 2);
  outlined(ctx, look.skin);
  frontFace(ctx, look, pose, cx, headY + 4);
  frontHairTop(ctx, look, cx, headY);
  const [lx, ly, rx, ry] = FRONT_HANDS[pose];
  const sy = 166 + bob;
  arm(ctx, look, 90, sy, Math.min(90, lx) - 10, (sy + ly) / 2, lx, ly);
  arm(ctx, look, 166, sy, Math.max(166, rx) + 10, (sy + ry) / 2, rx, ry);
  if (look.mug && pose !== 'lift') mug(ctx, 204, 206, false);
}

// ---- Portrait (row 6, cell 3): a front-facing head-and-shoulders bust for the menus ----

function paintPortrait(ctx: Ctx2D, look: Look): void {
  const cx = 128;
  const headY = 104;
  const s = 1.3;
  // Long hair falls behind the shoulders.
  ctx.save();
  ctx.translate(cx, headY);
  ctx.scale(s, s);
  frontHairBack(ctx, look, 0, 0);
  ctx.restore();
  // Shoulders and the LNEJ jersey, cut by the bottom of the cell.
  ctx.beginPath();
  ctx.roundRect(28, 176, 200, 100, [60, 60, 0, 0]);
  outlined(ctx, look.shirt, 5);
  ctx.fillStyle = shade(look.shirt, -0.18);
  ctx.beginPath();
  ctx.moveTo(cx - 30, 176);
  ctx.lineTo(cx, 206);
  ctx.lineTo(cx + 30, 176);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(cx - 34, 174, 68, 6);
  ctx.beginPath();
  ctx.arc(70, 226, 20, 0, Math.PI * 2);
  outlined(ctx, '#ffffff', 3);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(look.mannequin ? '00' : String(look.number), 70, 227);
  // Neck, ears, head, face and hair, scaled up from the seated front view.
  ctx.save();
  ctx.translate(cx, headY);
  ctx.scale(s, s);
  ctx.fillStyle = shade(look.skin, -0.15);
  ctx.fillRect(-13, 34, 26, 26);
  for (const dx of [-44, 44]) {
    ctx.beginPath();
    ctx.ellipse(dx, 6, 9, 12, 0, 0, Math.PI * 2);
    outlined(ctx, look.skin, 3);
  }
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  outlined(ctx, look.skin);
  frontFace(ctx, look, 'bob_1', 0, 4);
  frontHairTop(ctx, look, 0, 0);
  ctx.restore();
  if (look.mug) mug(ctx, 188, 200, false);
}

// ---- Side view (rows 3–4): profile facing right, seated on a stool, arms reaching onto the table ----

/** Near / far arm [elbow x, y, hand x, y] per pose, in 256-px cell coordinates (facing right). */
const SIDE_ARMS: Record<
  SeatPose,
  { near: [number, number, number, number]; far: [number, number, number, number] }
> = {
  bob_1: { near: [150, 186, 212, 186], far: [158, 178, 224, 176] },
  bob_2: { near: [150, 190, 212, 188], far: [158, 182, 224, 178] },
  pass_right: { near: [168, 182, 240, 186], far: [150, 182, 190, 170] },
  pass_left: { near: [144, 190, 184, 188], far: [174, 172, 242, 170] },
  lift: { near: [154, 166, 188, 112], far: [162, 160, 198, 104] },
  hands_up: { near: [148, 112, 168, 44], far: [156, 106, 182, 38] },
  oops: { near: [150, 176, 150, 118], far: [158, 170, 160, 100] },
  cheer: { near: [156, 118, 192, 62], far: [86, 116, 62, 60] },
};

function sideHairBack(ctx: Ctx2D, look: Look, hx: number, hy: number): void {
  const c = look.hairColor;
  switch (look.hair) {
    case 'long':
    case 'layered':
      ctx.beginPath();
      ctx.roundRect(hx - 50, hy - 24, 56, 112, [24, 0, 26, 18]);
      outlined(ctx, c, 3);
      break;
    case 'bob':
      ctx.beginPath();
      ctx.roundRect(hx - 50, hy - 24, 62, 66, [24, 0, 22, 20]);
      outlined(ctx, c, 3);
      break;
    case 'mane':
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.5 + i * 0.16);
        circle(ctx, hx - 8 + Math.cos(a) * 46, hy - 6 + Math.sin(a) * 42, 26, c);
      }
      break;
    case 'ringlets':
      for (let i = 0; i < 4; i++) {
        circle(ctx, hx - 40, hy + 4 + i * 16, 13, c);
        circle(ctx, hx - 22, hy + 14 + i * 16, 12, c);
      }
      break;
    case 'short':
      ellipse(ctx, hx - 30, hy, 20, 30, c);
      break;
    case 'curls':
    case 'asym':
      for (let i = 0; i < 4; i++) circle(ctx, hx - 36, hy - 24 + i * 16, 14, c);
      break;
    default:
      break;
  }
}

function sideHairTop(ctx: Ctx2D, look: Look, hx: number, hy: number): void {
  const c = look.hairColor;
  ctx.fillStyle = c;
  switch (look.hair) {
    case 'bob':
    case 'long':
    case 'layered':
    case 'short':
      ctx.beginPath();
      ctx.ellipse(hx - 4, hy - 14, 48, 36, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(hx - 26, hy - 4, 26, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      if (look.bangs || look.hair === 'layered') {
        ctx.beginPath();
        ctx.moveTo(hx + 10, hy - 40);
        ctx.quadraticCurveTo(hx + 50, hy - 30, hx + 42, hy - 6);
        ctx.quadraticCurveTo(hx + 28, hy - 20, hx + 4, hy - 20);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'curls':
    case 'ringlets':
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (1.02 + i * 0.15);
        circle(ctx, hx + Math.cos(a) * 42, hy - 6 + Math.sin(a) * 40, 14, c);
      }
      break;
    case 'asym':
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (1.02 + i * 0.15);
        circle(ctx, hx + Math.cos(a) * 42, hy - 6 + Math.sin(a) * 40, 16, i === 3 ? (look.streak ?? c) : c);
      }
      circle(ctx, hx - 20, hy - 46, 9, '#fde047');
      break;
    case 'mane':
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1.15 + i * 0.16);
        circle(
          ctx,
          hx + Math.cos(a) * 42,
          hy - 8 + Math.sin(a) * 38,
          15,
          i >= 3 && look.streak ? look.streak : c,
        );
      }
      break;
    case 'none':
      break;
  }
  if (look.hat) hat(ctx, hx - 4, hy - 32, 104, 52, -26);
}

function sideFace(ctx: Ctx2D, look: Look, pose: SeatPose, hx: number, hy: number): void {
  if (look.mannequin) {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(hx + 30, hy + 14, 12, 0.5, Math.PI * 0.8);
    ctx.stroke();
    return;
  }
  const ex = hx + 26;
  const ey = hy - 2;
  if (look.blush) ellipse(ctx, hx + 22, hy + 18, 9, 5, 'rgba(244,114,182,0.6)');
  if (pose === 'oops') line(ctx, [ex + 6, ey - 5, ex - 4, ey, ex + 6, ey + 5], INK, 4);
  else eye(ctx, ex, ey);
  if (look.glasses) {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ex + 2, ey, 13, 0, Math.PI * 2);
    ctx.stroke();
    line(ctx, [ex - 11, ey - 2, hx - 10, ey + 2], '#78350f', 4);
  }
  if (look.scowl) line(ctx, [ex - 12, ey - 20, ex + 12, ey - 11], INK, 5);
  if (look.beard) {
    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.moveTo(hx - 8, hy + 8);
    ctx.quadraticCurveTo(hx - 4, hy + 44, hx + 28, hy + 46);
    ctx.quadraticCurveTo(hx + 52, hy + 42, hx + 52, hy + 22);
    ctx.lineTo(hx + 30, hy + 20);
    ctx.quadraticCurveTo(hx + 8, hy + 22, hx - 8, hy + 8);
    ctx.fill();
  }
  mouth(ctx, look, pose, hx + 38, hy + 26, 8);
}

function paintSide(ctx: Ctx2D, look: Look, pose: SeatPose): void {
  const bob = pose === 'bob_2' ? 4 : 0;
  const hx = 104;
  const hy = 88 + bob;
  const arms = SIDE_ARMS[pose];
  const skin = look.mannequin ? '#cbd5e1' : look.skin;
  // Stool, then the legs: thigh forward, shin down to the shoes on the baseline.
  ctx.fillStyle = shade(STOOL, -0.25);
  ctx.fillRect(58, 222, 9, 26);
  ctx.fillRect(122, 222, 9, 26);
  ctx.beginPath();
  ctx.roundRect(48, 212, 94, 12, 4);
  outlined(ctx, STOOL, 3);
  ctx.beginPath();
  ctx.roundRect(156, 196, 28, 44, 10);
  outlined(ctx, skin, 3);
  ctx.beginPath();
  ctx.ellipse(180, 240, 24, 9, 0, 0, Math.PI * 2);
  outlined(ctx, SHOE, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(160, 244, 40, 3);
  ctx.beginPath();
  ctx.roundRect(72, 182, 116, 34, 17);
  outlined(ctx, PANTS);
  // Far arm behind the body (shaded), then hair, torso, head.
  const [fex, fey, fhx, fhy] = arms.far;
  const farLook = { ...look, shirt: shade(look.shirt, -0.25), skin: shade(skin, -0.18) };
  arm(ctx, farLook, 118, 146 + bob, fex, fey, fhx, fhy);
  sideHairBack(ctx, look, hx, hy);
  ctx.beginPath();
  ctx.roundRect(64, 134 + bob, 78, 82 - bob, [26, 32, 12, 12]);
  outlined(ctx, look.shirt);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(66, 200, 74, 8);
  // No jersey number in profile: East mirrors this frame and the digits would read backwards.
  ctx.fillStyle = shade(skin, -0.15);
  ctx.fillRect(hx - 6, hy + 30, 26, 22);
  // Head silhouette in one outline: skull, chin and nose.
  const parts = (): void => {
    ctx.beginPath();
    ctx.arc(hx, hy, 44, 0, Math.PI * 2);
    ctx.moveTo(hx + 52, hy + 22);
    ctx.ellipse(hx + 24, hy + 22, 28, 22, 0, 0, Math.PI * 2);
    ctx.moveTo(hx + 56, hy + 6);
    ctx.arc(hx + 47, hy + 6, 9, 0, Math.PI * 2);
  };
  parts();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.stroke();
  parts();
  ctx.fillStyle = skin;
  ctx.fill();
  sideFace(ctx, look, pose, hx, hy);
  sideHairTop(ctx, look, hx, hy);
  if (!look.mannequin) {
    ctx.beginPath();
    ctx.ellipse(hx - 6, hy + 8, 9, 13, 0, 0, Math.PI * 2);
    outlined(ctx, skin, 3);
    ctx.strokeStyle = shade(skin, -0.3);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(hx - 5, hy + 8, 5, -1.2, 1.4);
    ctx.stroke();
  }
  if (look.mug && pose !== 'lift') mug(ctx, 222, 158, true);
  const [nex, ney, nhx, nhy] = arms.near;
  arm(ctx, look, 106, 150 + bob, nex, ney, nhx, nhy);
}

// ---- Back view (rows 5–6): seen from behind (South), facing into the table, arms reaching forward ----

/**
 * Arms [elbow x, y, hand x, y] per back-view pose, screen-left then screen-right, in 256-px cell coordinates.
 * From behind the character's own right is screen right, so `pass_right` sweeps both hands to the right.
 */
type BackArm = [number, number, number, number];
const BACK_ARMS: Partial<Record<SeatPose, [BackArm, BackArm]>> = {
  bob_1: [
    [40, 118, 78, 54],
    [216, 118, 178, 54],
  ],
  bob_2: [
    [42, 124, 82, 60],
    [214, 124, 174, 60],
  ],
  pass_right: [
    [72, 112, 124, 40],
    [228, 122, 220, 56],
  ],
  pass_left: [
    [28, 122, 36, 56],
    [184, 112, 132, 40],
  ],
  lift: [
    [58, 100, 106, 16],
    [198, 100, 150, 16],
  ],
  hands_up: [
    [36, 96, 40, 16],
    [220, 96, 216, 16],
  ],
};

/** Hair seen from behind, covering the back of the head (and hanging down for long styles). */
function backHair(ctx: Ctx2D, look: Look, cx: number, cy: number): void {
  const c = look.hairColor;
  switch (look.hair) {
    case 'long':
    case 'layered':
      ctx.beginPath();
      ctx.roundRect(cx - 50, cy - 30, 100, 116, [44, 44, 22, 22]);
      outlined(ctx, c, 3);
      if (look.hair === 'layered') line(ctx, [cx - 30, cy + 40, cx - 24, cy + 80], shade(c, 0.2), 4);
      line(ctx, [cx, cy - 20, cx, cy + 82], shade(c, 0.15), 3);
      break;
    case 'bob':
      ctx.beginPath();
      ctx.roundRect(cx - 50, cy - 40, 100, 86, [46, 46, 20, 20]);
      outlined(ctx, c, 3);
      line(ctx, [cx - 40, cy + 40, cx + 40, cy + 40], shade(c, 0.15), 3);
      break;
    case 'short':
      ctx.beginPath();
      ctx.arc(cx, cy, 44, Math.PI * 0.88, Math.PI * 2.12);
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
      break;
    case 'mane':
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        circle(ctx, cx + Math.cos(a) * 46, cy - 2 + Math.sin(a) * 44, 24, c);
      }
      circle(ctx, cx, cy, 42, c);
      if (look.streak) circle(ctx, cx + 28, cy - 46, 16, look.streak);
      break;
    case 'curls':
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * (0.85 + (i / 11) * 1.3);
        circle(ctx, cx + Math.cos(a) * 38, cy + Math.sin(a) * 36, 15, c);
      }
      circle(ctx, cx, cy - 6, 34, c);
      break;
    case 'ringlets':
      circle(ctx, cx, cy - 4, 44, c);
      for (let i = 0; i < 7; i++) circle(ctx, cx - 42 + i * 14, cy + 34 + (i % 2) * 10, 14, c);
      break;
    case 'asym':
      circle(ctx, cx, cy - 4, 42, c);
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1 + i / 6);
        circle(ctx, cx + Math.cos(a) * 40, cy - 4 + Math.sin(a) * 38, 15, i === 2 ? (look.streak ?? c) : c);
      }
      circle(ctx, cx - 30, cy - 44, 9, '#fde047');
      break;
    case 'none':
      break;
  }
  // A shine across the crown, so dark hair still reads as hair from behind.
  if (look.hair !== 'none') {
    ctx.strokeStyle = shade(c, 0.35);
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 30, Math.PI * 1.15, Math.PI * 1.45);
    ctx.stroke();
  }
  if (look.hat) hat(ctx, cx, cy - 28, 112, 58, -6);
}

function paintBack(ctx: Ctx2D, look: Look, pose: SeatPose): void {
  const arms = BACK_ARMS[pose];
  if (!arms) return;
  const bob = pose === 'bob_2' ? 4 : 0;
  const cx = 128;
  const headY = 104 + bob;
  const skin = look.mannequin ? '#cbd5e1' : look.skin;
  // Stool seat peeking out under the body.
  ctx.beginPath();
  ctx.roundRect(70, 236, 116, 12, 4);
  outlined(ctx, STOOL, 3);
  // Arms first: the forearms reach forward onto the table, beyond the head and torso.
  const [[lex, ley, lhx, lhy], [rex, rey, rhx, rhy]] = arms;
  arm(ctx, look, 88, 172 + bob, lex, ley + bob, lhx, lhy);
  arm(ctx, look, 168, 172 + bob, rex, rey + bob, rhx, rhy);
  if (look.mug && pose !== 'lift') mug(ctx, 198, 30, false);
  // Torso: back of the jersey with the number and the LNEJ hem.
  ctx.beginPath();
  ctx.roundRect(74, 150 + bob, 108, 98 - bob, [34, 34, 10, 10]);
  outlined(ctx, look.shirt);
  ctx.fillStyle = shade(look.shirt, -0.18);
  ctx.fillRect(76, 214, 104, 14);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(76, 228, 104, 8);
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  const number = look.mannequin ? '00' : String(look.number);
  ctx.strokeText(number, cx, 188 + bob);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(number, cx, 188 + bob);
  // Neck, ears, back of the head and the hair over it.
  ctx.fillStyle = shade(skin, -0.15);
  ctx.fillRect(cx - 14, headY + 30, 28, 22);
  for (const dx of [-44, 44]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx, headY + 8, 9, 12, 0, 0, Math.PI * 2);
    outlined(ctx, skin, 3);
  }
  ctx.beginPath();
  ctx.arc(cx, headY, 44, 0, Math.PI * 2);
  outlined(ctx, skin);
  if (look.glasses) {
    line(ctx, [cx - 46, headY - 2, cx - 40, headY + 4], '#78350f', 4);
    line(ctx, [cx + 46, headY - 2, cx + 40, headY + 4], '#78350f', 4);
  }
  if (look.beard) {
    ctx.fillStyle = look.hairColor;
    for (const dx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * 36, headY + 26, 10, 16, dx * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  backHair(ctx, look, cx, headY);
  if (look.mannequin) line(ctx, [cx - 20, headY + 26, cx + 20, headY + 26], '#94a3b8', 4);
}

export type SeatView = 'front' | 'side' | 'back' | 'portrait';

/** Paints one seated pose (front, side or back view) into the 256-px cell whose top-left is (ox, oy). */
export function paintSeated(
  ctx: Ctx2D,
  id: SeatOccupant,
  pose: SeatPose,
  ox: number,
  oy: number,
  view: SeatView = 'front',
): void {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.beginPath();
  ctx.rect(0, 0, CHAR_CELL, CHAR_CELL);
  ctx.clip();
  const look = LOOKS[id];
  if (view === 'portrait') paintPortrait(ctx, look);
  else if (view === 'front') paintFront(ctx, look, pose);
  else if (view === 'side') paintSide(ctx, look, pose);
  else paintBack(ctx, look, pose);
  ctx.restore();
}

/**
 * Rows 1–2: front view; rows 3–4: side view facing right; rows 5–6: back view (first six poses), then the
 * menu portrait; the last cell is spare (left empty).
 */
export function paintCharacterSheet(ctx: Ctx2D, id: SeatOccupant): void {
  SEAT_POSES.forEach((pose, i) => {
    const x = (i % 4) * CHAR_CELL;
    const y = Math.floor(i / 4) * CHAR_CELL;
    paintSeated(ctx, id, pose, x, y, 'front');
    paintSeated(ctx, id, pose, x, y + 2 * CHAR_CELL, 'side');
    if (BACK_POSES.includes(pose)) paintSeated(ctx, id, pose, x, y + 4 * CHAR_CELL, 'back');
  });
  const portrait = frameCell('character', PORTRAIT_INDEX);
  paintSeated(ctx, id, 'bob_1', portrait.col * CHAR_CELL, portrait.row * CHAR_CELL, 'portrait');
}

export function paintBall(ctx: Ctx2D, cx: number, cy: number, color: string | 'rainbow'): void {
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
