import type { FighterAppearance } from '../engine/types';

/** The subset of the Canvas 2D API used for drawing, satisfied by browsers and `@napi-rs/canvas`. */
export interface Ctx2D {
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  rotate(angle: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, start: number, end: number, ccw?: boolean): void;
  ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    rot: number,
    start: number,
    end: number,
    ccw?: boolean,
  ): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  setLineDash(segments: number[]): void;
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  font: string;
  textAlign: string;
  textBaseline: string;
  globalAlpha: number;
}

export const CELL = 128;
export const FOOT_X = 64;
export const FOOT_Y = 114;
export const JUMP_FOOT_Y = 96;

/** Absolute limb angles in degrees: 0 points straight down, positive rotates toward facing (+x). */
interface Pose {
  lean: number;
  head?: number;
  frontArm: [number, number];
  backArm: [number, number];
  frontLeg: [number, number];
  backLeg: [number, number];
  shiftX?: number;
  /** Lowest point lands here (defaults to the foot line). */
  floor?: number;
  lying?: boolean;
}

const GUARD_FRONT: [number, number] = [38, 165];
const GUARD_BACK: [number, number] = [22, 152];

export const POSES: Pose[] = [
  // 0 Idle A
  { lean: 8, frontArm: GUARD_FRONT, backArm: GUARD_BACK, frontLeg: [22, 4], backLeg: [-18, -8] },
  // 1 Idle B
  { lean: 10, frontArm: [34, 160], backArm: [18, 148], frontLeg: [30, -2], backLeg: [-14, -18] },
  // 2 Walk A
  { lean: 9, frontArm: GUARD_FRONT, backArm: GUARD_BACK, frontLeg: [30, 12], backLeg: [-16, -26] },
  // 3 Walk B
  { lean: 9, frontArm: [34, 158], backArm: [26, 156], frontLeg: [-10, -28], backLeg: [24, 8] },
  // 4 Run
  { lean: 30, frontArm: [-40, 50], backArm: [60, 150], frontLeg: [72, 0], backLeg: [-38, -70] },
  // 5 Crouch
  { lean: 28, head: 18, frontArm: [60, 165], backArm: [40, 160], frontLeg: [96, -22], backLeg: [70, -40] },
  // 6 Jump (tucked)
  {
    lean: 12,
    frontArm: [70, 170],
    backArm: [-20, 60],
    frontLeg: [108, -6],
    backLeg: [78, -42],
    floor: JUMP_FOOT_Y,
  },
  // 7 Block (arms crossed)
  { lean: -4, frontArm: [62, 172], backArm: [50, 178], frontLeg: [20, 2], backLeg: [-20, -10] },
  // 8 Low Punch (mid jab)
  { lean: 14, frontArm: [88, 92], backArm: GUARD_BACK, frontLeg: [24, 4], backLeg: [-22, -10], shiftX: -2 },
  // 9 High Punch (straight)
  { lean: 22, frontArm: [100, 100], backArm: [-34, 70], frontLeg: [30, 6], backLeg: [-30, -14], shiftX: -6 },
  // 10 Uppercut
  { lean: -8, head: -18, frontArm: [168, 182], backArm: [-24, 30], frontLeg: [26, -4], backLeg: [-24, -8] },
  // 11 Low Kick / Sweep
  { lean: -14, frontArm: [40, 150], backArm: [-30, 40], frontLeg: [76, 86], backLeg: [-6, -6], shiftX: -14 },
  // 12 High Kick
  {
    lean: -28,
    frontArm: [60, 120],
    backArm: [-50, 10],
    frontLeg: [112, 118],
    backLeg: [-6, -4],
    shiftX: -14,
  },
  // 13 Special (power thrust)
  { lean: 16, frontArm: [86, 90], backArm: [76, 86], frontLeg: [34, 6], backLeg: [-32, -16], shiftX: -6 },
  // 14 Hitstun
  {
    lean: -26,
    head: -30,
    frontArm: [-34, -70],
    backArm: [40, 20],
    frontLeg: [16, 6],
    backLeg: [-22, -14],
    shiftX: 4,
  },
  // 15 KO (flat on the back)
  {
    lean: -90,
    head: -95,
    frontArm: [-110, -130],
    backArm: [-70, -100],
    frontLeg: [86, 94],
    backLeg: [96, 90],
    lying: true,
  },
];

interface Joints {
  hip: [number, number];
  neck: [number, number];
  head: [number, number];
  shoulder: [number, number];
  frontElbow: [number, number];
  frontHand: [number, number];
  backElbow: [number, number];
  backHand: [number, number];
  frontKnee: [number, number];
  frontFoot: [number, number];
  backKnee: [number, number];
  backFoot: [number, number];
}

const RAD = Math.PI / 180;

function step(from: [number, number], angle: number, length: number): [number, number] {
  return [from[0] + Math.sin(angle * RAD) * length, from[1] + Math.cos(angle * RAD) * length];
}

export interface BodyScale {
  torso: number;
  upperArm: number;
  foreArm: number;
  thigh: number;
  shin: number;
  thickness: number;
}

function bodyScale(build: FighterAppearance['build']): BodyScale {
  if (build === 'broad')
    return { torso: 31, upperArm: 17, foreArm: 16, thigh: 22, shin: 22, thickness: 1.25 };
  if (build === 'slim') return { torso: 30, upperArm: 17, foreArm: 16, thigh: 23, shin: 22, thickness: 0.85 };
  return { torso: 30, upperArm: 17, foreArm: 16, thigh: 22, shin: 22, thickness: 1 };
}

/** Forward kinematics, then shifted so the lowest point sits on the floor line centered at x = 64. */
export function solvePose(pose: Pose, scale: BodyScale): Joints {
  const hip: [number, number] = [0, 0];
  const up = (len: number, angle: number): [number, number] => [
    Math.sin(angle * RAD) * len,
    -Math.cos(angle * RAD) * len,
  ];
  const torsoVec = up(scale.torso, pose.lean);
  const neck: [number, number] = [hip[0] + torsoVec[0], hip[1] + torsoVec[1]];
  const shoulder: [number, number] = [neck[0] - torsoVec[0] * 0.1, neck[1] - torsoVec[1] * 0.1];
  const headVec = up(12, pose.head ?? pose.lean);
  const head: [number, number] = [neck[0] + headVec[0], neck[1] + headVec[1]];
  const frontElbow = step(shoulder, pose.frontArm[0], scale.upperArm);
  const frontHand = step(frontElbow, pose.frontArm[1], scale.foreArm);
  const backElbow = step(shoulder, pose.backArm[0], scale.upperArm);
  const backHand = step(backElbow, pose.backArm[1], scale.foreArm);
  const frontKnee = step(hip, pose.frontLeg[0], scale.thigh);
  const frontFoot = step(frontKnee, pose.frontLeg[1], scale.shin);
  const backKnee = step(hip, pose.backLeg[0], scale.thigh);
  const backFoot = step(backKnee, pose.backLeg[1], scale.shin);

  const joints: Joints = {
    hip,
    neck,
    head,
    shoulder,
    frontElbow,
    frontHand,
    backElbow,
    backHand,
    frontKnee,
    frontFoot,
    backKnee,
    backFoot,
  };
  const all = Object.values(joints);
  const lowest = pose.lying ? Math.max(...all.map((p) => p[1])) + 5 : Math.max(frontFoot[1], backFoot[1]) + 2;
  const floor = pose.floor ?? FOOT_Y;
  const feetCenter = pose.lying ? hip[0] : (frontFoot[0] + backFoot[0]) / 2;
  const dx = FOOT_X - feetCenter + (pose.shiftX ?? 0);
  const dy = floor - lowest;
  for (const p of all) {
    p[0] += dx;
    p[1] += dy;
  }
  return joints;
}

export interface MannequinStyle {
  appearance: FighterAppearance;
  /** Neutral gray, color-coded limbs with no hair or face (for the downloadable template). */
  template?: boolean;
  /** Optional crouch-block shield tint. */
  shield?: boolean;
}

const OUTLINE = '#120d1c';

function limb(ctx: Ctx2D, a: [number, number], b: [number, number], width: number, color: string) {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = width + 3;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

function dot(ctx: Ctx2D, p: [number, number], r: number, color: string, outline = true) {
  ctx.beginPath();
  ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }
}

export function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (c: number) =>
    Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount))
      .toString(16)
      .padStart(2, '0');
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

function drawHairBack(ctx: Ctx2D, look: FighterAppearance, head: [number, number], tilt: number) {
  const [hx, hy] = head;
  ctx.fillStyle = look.hair;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  switch (look.hairStyle) {
    case 'afro': {
      for (const [x, y, r] of [
        [-3, -5, 14],
        [-11, -1, 9],
        [5, -11, 9],
        [-6, -14, 9],
        [-13, -9, 8],
        [6, -4, 8],
      ]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const [x, y, r] of [
        [-3, -5, 14],
        [-11, -1, 9],
        [5, -11, 9],
        [-6, -14, 9],
        [-13, -9, 8],
        [6, -4, 8],
      ]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'long_straight':
    case 'long_wavy':
    case 'strands': {
      ctx.beginPath();
      ctx.moveTo(-10, -6);
      ctx.quadraticCurveTo(-15, 14, -13, 28);
      ctx.lineTo(-2, 26);
      ctx.quadraticCurveTo(-3, 10, 2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (look.hairStyle === 'strands' && look.hairAccent) {
        ctx.strokeStyle = look.hairAccent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, -2);
        ctx.quadraticCurveTo(-12, 12, -10, 25);
        ctx.moveTo(-5, 0);
        ctx.quadraticCurveTo(-7, 12, -5, 24);
        ctx.stroke();
      }
      break;
    }
    case 'shoulder': {
      ctx.beginPath();
      ctx.moveTo(-10, -6);
      ctx.quadraticCurveTo(-14, 8, -11, 16);
      ctx.lineTo(-1, 14);
      ctx.quadraticCurveTo(-2, 6, 2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'med_curly':
    case 'tight_curly': {
      const big = look.hairStyle === 'tight_curly';
      const curls: [number, number, number][] = big
        ? [
            [-9, -2, 6],
            [-11, 6, 6],
            [-8, 13, 5],
            [-4, -9, 6],
          ]
        : [
            [-9, -3, 5],
            [-10, 4, 5],
          ];
      for (const [x, y, r] of curls) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

function drawHairFront(ctx: Ctx2D, look: FighterAppearance, head: [number, number], tilt: number) {
  const [hx, hy] = head;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  ctx.fillStyle = look.hair;
  switch (look.hairStyle) {
    case 'afro':
      break;
    case 'med_curly':
    case 'tight_curly': {
      const r = look.hairStyle === 'tight_curly' ? 5 : 4.5;
      for (const [x, y] of [
        [-6, -8],
        [0, -10],
        [6, -8],
        [-9, -3],
      ]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default: {
      // Cap with a fringe swept toward the face.
      ctx.beginPath();
      ctx.arc(0, -1, 10.5, Math.PI * 0.98, Math.PI * 2.02);
      ctx.quadraticCurveTo(8, -3, 3, -5);
      ctx.quadraticCurveTo(-2, -3, -10, 0);
      ctx.closePath();
      ctx.fill();
      if (look.hairStyle === 'strands' && look.hairAccent) {
        ctx.strokeStyle = look.hairAccent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4, -10);
        ctx.quadraticCurveTo(2, -8, 6, -4);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawFace(ctx: Ctx2D, look: FighterAppearance, head: [number, number], tilt: number) {
  ctx.save();
  ctx.translate(head[0], head[1]);
  ctx.rotate(tilt);
  // Eye.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(5, -1, 2.6, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(6, -1, 1.3, 0, Math.PI * 2);
  ctx.fill();
  // Brow.
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (look.expression === 'mad') {
    ctx.moveTo(2, -6.5);
    ctx.lineTo(8.5, -3.5);
  } else if (look.expression === 'smile') {
    ctx.moveTo(2.5, -5);
    ctx.quadraticCurveTo(5, -7, 8, -5);
  } else {
    ctx.moveTo(2.5, -5);
    ctx.lineTo(8, -5);
  }
  ctx.stroke();
  // Mouth.
  ctx.beginPath();
  if (look.expression === 'smile') {
    ctx.fillStyle = '#ffffff';
    ctx.moveTo(2, 4);
    ctx.quadraticCurveTo(6, 9, 9.5, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (look.expression === 'mad') {
    ctx.lineWidth = 1.6;
    ctx.moveTo(3.5, 6);
    ctx.quadraticCurveTo(6, 4, 8.5, 6);
    ctx.stroke();
  } else {
    ctx.lineWidth = 1.4;
    ctx.moveTo(4, 5);
    ctx.lineTo(8, 5);
    ctx.stroke();
  }
  if (look.hasGlasses) {
    ctx.strokeStyle = '#0b0b10';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(1.5, -4, 8, 5.5);
    ctx.beginPath();
    ctx.moveTo(1.5, -2);
    ctx.lineTo(-7, -2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(6.5, -3.5);
    ctx.lineTo(8.5, -3.5);
    ctx.lineTo(5, 0.8);
    ctx.lineTo(3.4, 0.8);
    ctx.closePath();
    ctx.fill();
  }
  if (look.expression === 'mad') {
    // Steam puffs.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [x, y, r] of [
      [-8, -16, 2.6],
      [-12, -20, 2],
      [-5, -21, 1.6],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

const TEMPLATE = {
  head: '#c9cdd6',
  torso: '#9aa3b5',
  front: '#7fb3ff',
  back: '#4f6f9f',
  frontLeg: '#7fe0b0',
  backLeg: '#3f8f6a',
};

/** Draws one pose into a 128×128 cell whose top-left is the current origin (facing right). */
export function drawMannequin(ctx: Ctx2D, frameIndex: number, style: MannequinStyle): void {
  const look = style.appearance;
  const pose = POSES[Math.max(0, Math.min(15, frameIndex))];
  const scale = bodyScale(style.template ? 'normal' : look.build);
  const j = solvePose(pose, scale);
  const t = scale.thickness;
  const tpl = style.template;
  const skin = tpl ? TEMPLATE.head : look.skin;
  const shirt = tpl ? TEMPLATE.torso : look.outfitPrimary;
  const pants = tpl ? TEMPLATE.frontLeg : look.outfitSecondary;
  const pantsBack = tpl ? TEMPLATE.backLeg : shade(look.outfitSecondary, -0.25);
  const sleeveFront = tpl ? TEMPLATE.front : look.outfitPrimary;
  const sleeveBack = tpl ? TEMPLATE.back : shade(look.outfitPrimary, -0.25);
  const skinBack = tpl ? TEMPLATE.back : shade(look.skin, -0.18);
  const shoe = tpl ? '#5b6170' : '#1c1a24';
  const headTilt = ((pose.head ?? pose.lean) * RAD) / 2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Back limbs.
  limb(ctx, j.shoulder, j.backElbow, 6 * t, sleeveBack);
  limb(ctx, j.backElbow, j.backHand, 5 * t, skinBack);
  dot(ctx, j.backHand, 3.4 * t, skinBack);
  limb(ctx, j.hip, j.backKnee, 8 * t, pantsBack);
  limb(ctx, j.backKnee, j.backFoot, 7 * t, pantsBack);
  dot(ctx, j.backFoot, 4 * t, shoe);

  if (!tpl) drawHairBack(ctx, look, j.head, headTilt);

  // Torso.
  limb(ctx, j.hip, j.neck, 15 * t, shirt);
  if (!tpl) {
    // Belt stripe in the secondary color.
    const bx = j.hip[0] + (j.neck[0] - j.hip[0]) * 0.12;
    const by = j.hip[1] + (j.neck[1] - j.hip[1]) * 0.12;
    dot(ctx, [bx, by], 6.5 * t, look.outfitSecondary, false);
    const cx = j.hip[0] + (j.neck[0] - j.hip[0]) * 0.62;
    const cy = j.hip[1] + (j.neck[1] - j.hip[1]) * 0.62;
    ctx.fillStyle = look.outfitSecondary;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.6 * t, 0, Math.PI * 2);
    ctx.fill();
  }

  // Front leg.
  limb(ctx, j.hip, j.frontKnee, 8 * t, pants);
  limb(ctx, j.frontKnee, j.frontFoot, 7 * t, pants);
  dot(ctx, j.frontFoot, 4.2 * t, shoe);

  // Head.
  limb(ctx, j.neck, j.head, 5, skin);
  dot(ctx, j.head, 10, skin);
  if (!tpl) {
    drawHairFront(ctx, look, j.head, headTilt);
    drawFace(ctx, look, j.head, headTilt);
  } else {
    // A nose nub shows which way the template faces.
    dot(ctx, [j.head[0] + 9, j.head[1] + 1], 2.2, TEMPLATE.head);
  }

  // Front arm.
  limb(ctx, j.shoulder, j.frontElbow, 6.5 * t, sleeveFront);
  limb(ctx, j.frontElbow, j.frontHand, 5.5 * t, tpl ? TEMPLATE.front : look.skin);
  dot(ctx, j.frontHand, 3.8 * t, tpl ? TEMPLATE.front : look.skin);

  if (style.shield) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.ellipse(j.frontHand[0] + 4, j.frontHand[1], 10, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Draws all 16 poses into a 512×512 sheet at the current origin. */
export function drawMannequinSheet(ctx: Ctx2D, style: MannequinStyle): void {
  for (let i = 0; i < 16; i++) {
    ctx.save();
    ctx.translate((i % 4) * CELL, Math.floor(i / 4) * CELL);
    drawMannequin(ctx, i, style);
    ctx.restore();
  }
}
