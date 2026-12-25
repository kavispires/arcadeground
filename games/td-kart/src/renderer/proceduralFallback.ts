/**
 * Procedural stand-in art for every replaceable sheet. Karts are a tiny pseudo-3D model (chassis,
 * wheels, driver, per-racer hair/hat/props from the spec descriptions) projected from the frame's view
 * angle, so all 16 frames stay consistent. Plain 2D-context calls only, so the same code also runs under
 * @napi-rs/canvas for the template script.
 */
import { RACERS } from '../engine/racers';
import type { ItemType, RacerId } from '../engine/types';
import {
  CELL,
  FOOT_X,
  FOOT_Y,
  ITEM_FRAMES,
  KART_FRAMES,
  type KartFrame,
  OBJECT_FRAMES,
  type ObjectFrame,
  OFFICIAL_CELL,
  OFFICIAL_FRAMES,
  type OfficialFrame,
  RESCUE_LINE_START,
} from './sheets';

export type Ctx2D = CanvasRenderingContext2D;

type HairStyle =
  | 'bob_bangs'
  | 'long_straight'
  | 'mane'
  | 'short_wavy'
  | 'tousled_curls'
  | 'ringlets'
  | 'asym_curls'
  | 'long_layered';

type Look = {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  /** Streak colours painted over the hair. */
  streaks?: string[];
  shirt: string;
  shirtDetail?: 'stars' | 'd20' | 'graphic' | 'layers';
  jacket?: string;
  hat?: { color: string; band: string };
  glasses?: boolean;
  beard?: boolean;
  mug?: boolean;
  cables?: boolean;
  wraps?: string;
  scowl?: boolean;
  blush?: boolean;
  earrings?: string;
  kart: KartStyle;
};

type KartStyle =
  'soccer' | 'lantern' | 'cafe' | 'tech' | 'bolt' | 'chariot' | 'sled' | 'roadster' | 'spiked' | 'franken';

/** Visual traits pulled from each racer's spec description. */
export const LOOKS: Record<RacerId, Look> = {
  bia: {
    skin: '#e8b48a',
    hair: '#111111',
    hairStyle: 'bob_bangs',
    shirt: '#1d4ed8',
    shirtDetail: 'stars',
    kart: 'soccer',
  },
  drica: {
    skin: '#f2c9a5',
    hair: '#4a2c1a',
    hairStyle: 'long_straight',
    shirt: '#ea7a24',
    shirtDetail: 'graphic',
    hat: { color: '#c2410c', band: '#5b3a29' },
    kart: 'lantern',
  },
  flaviane: {
    skin: '#c98e62',
    hair: '#1f1410',
    hairStyle: 'long_straight',
    shirt: '#facc15',
    mug: true,
    kart: 'cafe',
  },
  didigo: {
    skin: '#f0c6a0',
    hair: '#2b1d14',
    hairStyle: 'short_wavy',
    shirt: '#2563eb',
    glasses: true,
    beard: true,
    cables: true,
    kart: 'tech',
  },
  kavis: {
    skin: '#d39a6e',
    hair: '#2a1a10',
    hairStyle: 'mane',
    shirt: '#059669',
    shirtDetail: 'graphic',
    beard: true,
    kart: 'bolt',
  },
  marcelo: {
    skin: '#efc19b',
    hair: '#3a2a20',
    hairStyle: 'tousled_curls',
    streaks: ['#9ca3af'],
    shirt: '#0d9488',
    shirtDetail: 'd20',
    beard: true,
    wraps: '#92400e',
    kart: 'chariot',
  },
  maris: {
    skin: '#f3cdb0',
    hair: '#3b2416',
    hairStyle: 'ringlets',
    shirt: '#dc2626',
    glasses: true,
    blush: true,
    wraps: '#dc2626',
    kart: 'sled',
  },
  astephanie: {
    skin: '#ebb995',
    hair: '#3a2417',
    hairStyle: 'asym_curls',
    streaks: ['#a855f7', '#fde047'],
    shirt: '#7c3aed',
    jacket: '#1d4ed8',
    earrings: '#facc15',
    kart: 'roadster',
  },
  mariana: {
    skin: '#f1c7a6',
    hair: '#1c120c',
    hairStyle: 'long_layered',
    shirt: '#1c1917',
    scowl: true,
    earrings: '#d4d4d8',
    kart: 'spiked',
  },
  kafladidristemarmaris: {
    skin: '#dba57c',
    hair: '#24170f',
    hairStyle: 'mane',
    streaks: ['#fde047'],
    shirt: '#16a34a',
    shirtDetail: 'layers',
    jacket: '#2563eb',
    hat: { color: '#3b1d5e', band: '#f97316' },
    glasses: true,
    beard: true,
    mug: true,
    scowl: true,
    kart: 'franken',
  },
};

// ------------------------------------------------------------------------------------------------
// Primitives
// ------------------------------------------------------------------------------------------------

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
  ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
}

function ellipse(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}

function fillStroke(ctx: Ctx2D, fill: string, stroke = '#111', width = 2): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function star(ctx: Ctx2D, x: number, y: number, r: number, points = 5, inner = 0.45): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rr = i % 2 === 0 ? r : r * inner;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (c: number) =>
    Math.max(0, Math.min(255, Math.round(c + (amount > 0 ? (255 - c) * amount : c * amount))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// ------------------------------------------------------------------------------------------------
// Pseudo-3D kart projection
// ------------------------------------------------------------------------------------------------

/** Kart-local point: forward, right, up (world-ish units). */
type V3 = [number, number, number];

type View = {
  /** Camera ray and camera-right expressed in kart-local (forward, right). */
  cf: number;
  cr: number;
  rf: number;
  rr: number;
  scale: number;
  pitch: number;
  ox: number;
  oy: number;
};

function makeView(rel: number, scale = 3.7, lift = 0): View {
  return {
    cf: Math.cos(rel),
    cr: -Math.sin(rel),
    rf: Math.sin(rel),
    rr: Math.cos(rel),
    scale,
    pitch: 0.42,
    ox: FOOT_X,
    oy: FOOT_Y - lift,
  };
}

function project(v: View, p: V3): { x: number; y: number; depth: number } {
  const depth = p[0] * v.cf + p[1] * v.cr;
  const sx = p[0] * v.rf + p[1] * v.rr;
  return {
    x: v.ox + sx * v.scale,
    y: v.oy - (p[2] * Math.cos(v.pitch) + depth * Math.sin(v.pitch)) * v.scale,
    depth,
  };
}

type Part = { depth: number; draw: () => void };

/** Axis-aligned box in kart space; pushes its visible faces as parts. */
function box(
  ctx: Ctx2D,
  v: View,
  parts: Part[],
  f0: number,
  f1: number,
  r0: number,
  r1: number,
  z0: number,
  z1: number,
  color: string,
  topColor = shade(color, 0.18),
): void {
  const c = (f: number, r: number, z: number) => project(v, [f, r, z]);
  const faces: { n: [number, number]; pts: V3[]; col: string }[] = [
    {
      n: [-1, 0],
      pts: [
        [f0, r0, z0],
        [f0, r1, z0],
        [f0, r1, z1],
        [f0, r0, z1],
      ],
      col: shade(color, -0.12),
    },
    {
      n: [1, 0],
      pts: [
        [f1, r0, z0],
        [f1, r1, z0],
        [f1, r1, z1],
        [f1, r0, z1],
      ],
      col: shade(color, -0.05),
    },
    {
      n: [0, -1],
      pts: [
        [f0, r0, z0],
        [f1, r0, z0],
        [f1, r0, z1],
        [f0, r0, z1],
      ],
      col: shade(color, -0.2),
    },
    {
      n: [0, 1],
      pts: [
        [f0, r1, z0],
        [f1, r1, z0],
        [f1, r1, z1],
        [f0, r1, z1],
      ],
      col: shade(color, -0.2),
    },
  ];
  for (const face of faces) {
    // Visible when the face normal points back toward the camera.
    if (face.n[0] * v.cf + face.n[1] * v.cr >= -0.02) continue;
    const mid: V3 = [
      (face.pts[0][0] + face.pts[2][0]) / 2,
      (face.pts[0][1] + face.pts[2][1]) / 2,
      (z0 + z1) / 2,
    ];
    parts.push({
      depth: project(v, mid).depth,
      draw: () => {
        ctx.beginPath();
        face.pts.forEach((p, i) => {
          const q = c(p[0], p[1], p[2]);
          if (i === 0) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
        });
        ctx.closePath();
        fillStroke(ctx, face.col, '#111', 1.6);
      },
    });
  }
  const top: V3[] = [
    [f0, r0, z1],
    [f1, r0, z1],
    [f1, r1, z1],
    [f0, r1, z1],
  ];
  parts.push({
    depth: project(v, [(f0 + f1) / 2, (r0 + r1) / 2, z1]).depth - 0.01,
    draw: () => {
      ctx.beginPath();
      top.forEach((p, i) => {
        const q = c(p[0], p[1], p[2]);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      });
      ctx.closePath();
      fillStroke(ctx, topColor, '#111', 1.6);
    },
  });
}

function blob(
  ctx: Ctx2D,
  v: View,
  parts: Part[],
  p: V3,
  r: number,
  color: string,
  stroke = '#111',
  bias = 0,
) {
  const q = project(v, p);
  parts.push({
    depth: q.depth + bias,
    draw: () => {
      circle(ctx, q.x, q.y, r * v.scale);
      fillStroke(ctx, color, stroke, 1.6);
    },
  });
}

function wheel(ctx: Ctx2D, v: View, parts: Part[], f: number, r: number) {
  const q = project(v, [f, r, 2.6]);
  // Wheels read as ellipses: wide when seen side-on, narrow from behind.
  const side = Math.abs(v.cr);
  parts.push({
    depth: q.depth,
    draw: () => {
      ellipse(ctx, q.x, q.y, (1.2 + 1.6 * side) * v.scale, 2.7 * v.scale);
      fillStroke(ctx, '#1f2937', '#000', 1.6);
      ellipse(ctx, q.x, q.y, (0.4 + 0.8 * side) * v.scale, 1.2 * v.scale);
      ctx.fillStyle = '#9ca3af';
      ctx.fill();
    },
  });
}

/** Whether the driver's face is turned toward the camera (front/side views). */
function faceVisible(v: View): number {
  return -v.cf;
}

function drawHead(
  ctx: Ctx2D,
  v: View,
  parts: Part[],
  look: Look,
  id: RacerId,
  mood: 'normal' | 'happy' | 'dizzy',
) {
  const head: V3 = [-1.5, 0, 16.5];
  const q = project(v, head);
  const R = 5.2 * v.scale;
  const facing = faceVisible(v);
  const side = v.rf; // >0: kart nose points to screen right
  parts.push({
    // The head always sits on top of the torso.
    depth: q.depth - 1,
    draw: () => {
      const hairBehind = () => drawHairBack(ctx, q.x, q.y, R, look, facing, side);
      const hairFront = () => drawHairFront(ctx, q.x, q.y, R, look, facing, side);
      hairBehind();
      // Face/head.
      circle(ctx, q.x, q.y, R);
      fillStroke(ctx, look.skin, '#111', 1.8);
      if (facing > -0.25) drawFace(ctx, q.x, q.y, R, look, id, facing, side, mood);
      hairFront();
      if (look.hat) drawWitchHat(ctx, q.x, q.y - R * 0.7, R, look.hat, id === 'drica' ? -0.35 : 0.25);
    },
  });
}

function drawFace(
  ctx: Ctx2D,
  x: number,
  y: number,
  R: number,
  look: Look,
  _id: RacerId,
  facing: number,
  side: number,
  mood: 'normal' | 'happy' | 'dizzy',
) {
  const shift = side * R * 0.45 * (1 - Math.max(0, facing));
  const fx = x + shift;
  const vis = Math.min(1, (facing + 0.25) / 0.6);
  ctx.save();
  ctx.globalAlpha = vis;
  const ex = R * 0.38;
  const ey = y - R * 0.05;
  if (look.beard) {
    ctx.beginPath();
    ctx.ellipse(fx, y + R * 0.45, R * 0.72, R * 0.5, 0, 0, Math.PI);
    ctx.fillStyle = look.hair;
    ctx.fill();
  }
  if (mood === 'dizzy') {
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.6;
    for (const dx of [-ex, ex]) {
      ctx.beginPath();
      ctx.moveTo(fx + dx - 3, ey - 3);
      ctx.lineTo(fx + dx + 3, ey + 3);
      ctx.moveTo(fx + dx + 3, ey - 3);
      ctx.lineTo(fx + dx - 3, ey + 3);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#111';
    for (const dx of [-ex, ex]) {
      ellipse(ctx, fx + dx, ey, R * 0.1, R * 0.16);
      ctx.fill();
    }
  }
  if (look.glasses) {
    ctx.strokeStyle = '#3b2412';
    ctx.lineWidth = 2;
    for (const dx of [-ex, ex]) {
      circle(ctx, fx + dx, ey, R * 0.26);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(fx - ex + R * 0.26, ey);
    ctx.lineTo(fx + ex - R * 0.26, ey);
    ctx.stroke();
  }
  // Brows: furrowed for the scowlers.
  ctx.strokeStyle = shade(look.hair, 0.1);
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    if (look.scowl) {
      ctx.moveTo(fx + s * ex * 1.5, ey - R * 0.38);
      ctx.lineTo(fx + s * ex * 0.35, ey - R * 0.22);
    } else {
      ctx.moveTo(fx + s * ex * 1.4, ey - R * 0.3);
      ctx.lineTo(fx + s * ex * 0.5, ey - R * 0.36);
    }
    ctx.stroke();
  }
  if (look.blush) {
    ctx.fillStyle = 'rgba(244,114,182,0.55)';
    for (const s of [-1, 1]) {
      ellipse(ctx, fx + s * R * 0.55, y + R * 0.25, R * 0.16, R * 0.1);
      ctx.fill();
    }
  }
  // Mouth.
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  const my = y + R * 0.42;
  if (look.scowl && mood !== 'happy') {
    ctx.arc(fx, my + R * 0.22, R * 0.24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (look.scowl) {
    // The boss's giant beaming grin under furrowed brows.
    ctx.arc(fx, my - R * 0.08, R * 0.38, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'happy' || _id === 'drica') {
    ctx.arc(fx, my - R * 0.1, R * 0.3, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.fillStyle = '#7f1d1d';
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.arc(fx, my - R * 0.12, R * 0.24, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  if (look.earrings) {
    ctx.fillStyle = look.earrings;
    for (const s of [-1, 1]) {
      circle(ctx, x + s * R * 0.95, y + R * 0.3, R * 0.11);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Hair mass behind the head (what you see most of the race). */
function drawHairBack(ctx: Ctx2D, x: number, y: number, R: number, look: Look, facing: number, side: number) {
  const c = look.hair;
  ctx.fillStyle = c;
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1.6;
  const curlRing = (cx: number, cy: number, rad: number, n: number, rr: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      circle(ctx, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.9, rr);
      fillStroke(ctx, c, '#111', 1.2);
    }
    circle(ctx, cx, cy, rad);
    ctx.fillStyle = c;
    ctx.fill();
  };
  switch (look.hairStyle) {
    case 'mane':
      // Huge wild curly mane: reads from behind as a giant curly cloud.
      curlRing(x, y + R * 0.1, R * 1.25, 14, R * 0.5);
      break;
    case 'tousled_curls':
      curlRing(x, y - R * 0.05, R * 0.95, 11, R * 0.38);
      break;
    case 'ringlets':
      curlRing(x, y, R * 0.95, 10, R * 0.34);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          circle(ctx, x + s * R * 0.95, y + R * (0.4 + i * 0.35), R * 0.26);
          fillStroke(ctx, c, '#111', 1.2);
        }
      }
      break;
    case 'asym_curls': {
      // Cropped one side, voluminous swept curls over the other.
      const s = side >= 0 ? 1 : -1;
      curlRing(x - s * R * 0.35, y - R * 0.35, R * 0.85, 9, R * 0.4);
      break;
    }
    case 'bob_bangs':
      roundRectPath(ctx, x - R * 1.12, y - R * 1.05, R * 2.24, R * 2.0, R * 0.9);
      fillStroke(ctx, c, '#111', 1.6);
      break;
    case 'long_straight':
      roundRectPath(ctx, x - R * 1.1, y - R * 1.05, R * 2.2, R * 2.9, R * 0.9);
      fillStroke(ctx, c, '#111', 1.6);
      break;
    case 'long_layered':
      roundRectPath(ctx, x - R * 1.18, y - R * 1.05, R * 2.36, R * 3.1, R * 0.7);
      fillStroke(ctx, c, '#111', 1.6);
      ctx.strokeStyle = shade(c, 0.25);
      for (const dx of [-0.5, 0, 0.5]) {
        ctx.beginPath();
        ctx.moveTo(x + dx * R, y + R * 0.6);
        ctx.lineTo(x + dx * R * 1.1, y + R * 1.9);
        ctx.stroke();
      }
      break;
    case 'short_wavy':
      circle(ctx, x, y - R * 0.12, R * 1.08);
      fillStroke(ctx, c, '#111', 1.6);
      break;
  }
  if (look.streaks && facing < 0.4) {
    look.streaks.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = R * 0.22;
      ctx.beginPath();
      const dx = (i - (look.streaks?.length ?? 1) / 2 + 0.5) * R * 0.6;
      ctx.moveTo(x + dx, y - R * 0.9);
      ctx.quadraticCurveTo(x + dx + R * 0.3, y - R * 0.1, x + dx - R * 0.1, y + R * 0.5);
      ctx.stroke();
    });
  }
}

/** Fringe/bangs drawn over the face. */
function drawHairFront(
  ctx: Ctx2D,
  x: number,
  y: number,
  R: number,
  look: Look,
  facing: number,
  side: number,
) {
  const c = look.hair;
  ctx.fillStyle = c;
  if (facing < -0.25) {
    // Seen from behind: the hair covers the head completely.
    circle(ctx, x, y - R * 0.05, R * 1.02);
    fillStroke(ctx, c, '#111', 1.6);
    if (look.streaks) {
      look.streaks.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = R * 0.22;
        ctx.beginPath();
        const dx = (i - 0.5) * R * 0.6;
        ctx.moveTo(x + dx, y - R * 0.9);
        ctx.quadraticCurveTo(x + dx + R * 0.3, y - R * 0.2, x + dx - R * 0.1, y + R * 0.6);
        ctx.stroke();
      });
    }
    return;
  }
  ctx.beginPath();
  switch (look.hairStyle) {
    case 'bob_bangs':
      ctx.moveTo(x - R * 1.0, y - R * 0.1);
      ctx.quadraticCurveTo(x, y - R * 1.5, x + R * 1.0, y - R * 0.1);
      ctx.lineTo(x + R * 0.9, y - R * 0.35);
      ctx.lineTo(x - R * 0.9, y - R * 0.35);
      break;
    case 'asym_curls': {
      const s = side >= 0 ? 1 : -1;
      ctx.ellipse(x - s * R * 0.3, y - R * 0.75, R * 0.9, R * 0.45, -s * 0.3, 0, Math.PI * 2);
      break;
    }
    case 'long_layered':
      ctx.moveTo(x - R, y - R * 0.1);
      ctx.quadraticCurveTo(x - R * 0.2, y - R * 1.4, x + R, y - R * 0.6);
      ctx.lineTo(x + R * 0.9, y - R * 0.2);
      ctx.quadraticCurveTo(x, y - R * 0.6, x - R * 0.7, y + R * 0.1);
      break;
    default:
      ctx.ellipse(x, y - R * 0.7, R * 0.98, R * 0.42, 0, Math.PI, Math.PI * 2);
  }
  ctx.closePath();
  fillStroke(ctx, c, '#111', 1.4);
}

function drawWitchHat(
  ctx: Ctx2D,
  x: number,
  y: number,
  R: number,
  hat: { color: string; band: string },
  tilt: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ellipse(ctx, 0, 0, R * 1.45, R * 0.36);
  fillStroke(ctx, hat.color, '#111', 1.6);
  ctx.beginPath();
  ctx.moveTo(-R * 0.75, -R * 0.1);
  ctx.quadraticCurveTo(-R * 0.2, -R * 1.2, R * 0.35, -R * 1.9);
  ctx.quadraticCurveTo(R * 0.25, -R * 0.9, R * 0.75, -R * 0.1);
  ctx.closePath();
  fillStroke(ctx, hat.color, '#111', 1.6);
  ctx.fillStyle = hat.band;
  ctx.fillRect(-R * 0.72, -R * 0.42, R * 1.44, R * 0.3);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-R * 0.12, -R * 0.44, R * 0.26, R * 0.32);
  ctx.restore();
}

function drawTorso(ctx: Ctx2D, v: View, parts: Part[], look: Look, armsUp: boolean) {
  const q = project(v, [-2, 0, 10]);
  const w = 4.8 * v.scale;
  const h = 4.6 * v.scale;
  parts.push({
    depth: q.depth + 0.05,
    draw: () => {
      roundRectPath(ctx, q.x - w, q.y - h, w * 2, h * 1.7, w * 0.6);
      fillStroke(ctx, look.shirt, '#111', 1.8);
      if (look.jacket) {
        ctx.fillStyle = look.jacket;
        ctx.fillRect(q.x - w + 1, q.y - h + 3, w * 0.55, h * 1.5);
        ctx.fillRect(q.x + w * 0.45 - 1, q.y - h + 3, w * 0.55, h * 1.5);
      }
      if (look.shirtDetail === 'stars') {
        ctx.fillStyle = '#fde047';
        for (const [dx, dy] of [
          [-0.5, -0.4],
          [0.4, -0.2],
          [-0.1, 0.25],
          [0.55, 0.45],
          [-0.55, 0.5],
        ]) {
          star(ctx, q.x + dx * w, q.y + dy * h, w * 0.16);
          ctx.fill();
        }
      } else if (look.shirtDetail === 'd20') {
        ctx.fillStyle = '#fde68a';
        star(ctx, q.x, q.y - h * 0.1, w * 0.4, 3, 0.95);
        fillStroke(ctx, '#fde68a', '#a16207', 1.2);
      } else if (look.shirtDetail === 'layers') {
        ['#14b8a6', '#facc15', '#ef4444'].forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.fillRect(q.x - w * 0.4, q.y - h * 0.6 + i * h * 0.35, w * 0.8, h * 0.3);
        });
        ctx.fillStyle = '#f97316';
        ctx.fillRect(q.x - w, q.y + h * 0.4, w * 2, h * 0.22);
      } else if (look.shirtDetail === 'graphic') {
        ctx.fillStyle = shade(look.shirt, 0.35);
        circle(ctx, q.x, q.y - h * 0.15, w * 0.32);
        ctx.fill();
      }
      // Arms on the wheel (or up in victory / holding a mug).
      ctx.strokeStyle = look.skin;
      ctx.lineCap = 'round';
      ctx.lineWidth = w * 0.42;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(q.x + s * w * 0.85, q.y - h * 0.55);
        if (armsUp) ctx.lineTo(q.x + s * w * 1.35, q.y - h * 1.9);
        else ctx.lineTo(q.x + s * w * 0.9, q.y + h * 0.35);
        ctx.stroke();
        if (look.wraps) {
          ctx.strokeStyle = look.wraps;
          ctx.beginPath();
          const ex = armsUp ? q.x + s * w * 1.3 : q.x + s * w * 0.9;
          const ey = armsUp ? q.y - h * 1.7 : q.y + h * 0.2;
          ctx.moveTo(ex, ey - 2);
          ctx.lineTo(ex, ey + 2);
          ctx.stroke();
          ctx.strokeStyle = look.skin;
        }
      }
      if (look.cables) {
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 1.6;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const yy = q.y - h * 0.3 + i * h * 0.2;
            ctx.moveTo(q.x + s * w * 0.65, yy);
            ctx.lineTo(q.x + s * w * 1.15, yy + h * 0.1);
          }
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.fillRect(q.x + s * w * 1.15 - 1, q.y + h * 0.4, 3, 3);
        }
      }
      ctx.lineCap = 'butt';
      if (look.mug) {
        // The white coffee mug, raised high so it reads from behind.
        const mx = q.x + w * 1.35;
        const my = q.y - h * 1.95;
        ctx.strokeStyle = look.skin;
        ctx.lineWidth = w * 0.42;
        ctx.beginPath();
        ctx.moveTo(q.x + w * 0.85, q.y - h * 0.55);
        ctx.lineTo(mx, my + h * 0.4);
        ctx.stroke();
        roundRectPath(ctx, mx - w * 0.42, my - h * 0.45, w * 0.84, h * 0.75, 2);
        fillStroke(ctx, '#ffffff', '#111', 1.4);
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(mx - w * 0.42, my - h * 0.45, w * 0.84, 2.5);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx + w * 0.5, my - h * 0.05, w * 0.18, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(mx - 2, my - h * 0.6);
        ctx.quadraticCurveTo(mx + 3, my - h * 0.85, mx - 1, my - h * 1.1);
        ctx.stroke();
      }
    },
  });
}

/** Per-kart-style body and decorations. */
function drawChassis(ctx: Ctx2D, v: View, parts: Part[], id: RacerId, style: KartStyle) {
  const spec = RACERS[id];
  const p = spec.primaryColor;
  const s = spec.secondaryColor;
  wheel(ctx, v, parts, 7, -7.5);
  wheel(ctx, v, parts, 7, 7.5);
  wheel(ctx, v, parts, -7, -8);
  wheel(ctx, v, parts, -7, 8);
  const bodyColor = style === 'franken' ? '#ec4899' : p;
  box(ctx, v, parts, -9.5, 9.5, -6.2, 6.2, 2.2, 6.5, bodyColor);
  box(ctx, v, parts, 4, 11, -4.2, 4.2, 2.6, 5.2, style === 'franken' ? '#22c55e' : s);
  // Seat back.
  box(ctx, v, parts, -7.5, -5.5, -4, 4, 6.5, 10.5, style === 'franken' ? '#3b82f6' : shade(s, -0.1));
  switch (style) {
    case 'soccer': {
      // Soccer-panel body with a cleat spoiler.
      blob(ctx, v, parts, [-10.2, 0, 6], 2.6, '#ffffff', '#111', -0.3);
      box(ctx, v, parts, -11, -9.8, -6, 6, 8.5, 9.6, s);
      blob(ctx, v, parts, [10.5, 0, 5], 1.4, '#111111');
      break;
    }
    case 'lantern':
      blob(ctx, v, parts, [-10.5, 4.5, 10], 1.8, '#fbbf24', '#7c2d12', -0.2);
      box(ctx, v, parts, -10.6, -10.2, 4.3, 4.7, 6.5, 9, '#5b3a29');
      break;
    case 'cafe':
      box(ctx, v, parts, -10.5, -9.5, -5.5, 5.5, 6.5, 7.5, '#1e3a8a');
      blob(ctx, v, parts, [9.5, 0, 6.2], 1.6, '#fef9c3');
      break;
    case 'tech':
      box(ctx, v, parts, 10.5, 11.5, -6, 6, 2.6, 4.2, '#0f172a');
      blob(ctx, v, parts, [-10.2, -3, 6.8], 1, '#22d3ee');
      blob(ctx, v, parts, [-10.2, 3, 6.8], 1, '#22d3ee');
      break;
    case 'bolt':
      // Bolt-shaped exhaust pipes.
      box(ctx, v, parts, -12, -9.5, -5, -3.4, 3.5, 5.2, '#84cc16');
      box(ctx, v, parts, -12, -9.5, 3.4, 5, 3.5, 5.2, '#84cc16');
      box(ctx, v, parts, -11, -9.8, -6.5, 6.5, 9, 10, '#065f46');
      break;
    case 'chariot':
      // d20 crest on the back.
      blob(ctx, v, parts, [-10.6, 0, 8.5], 3, '#fde68a', '#a16207', -0.3);
      box(ctx, v, parts, -9.5, 9.5, -6.8, -6.2, 6.5, 8, '#92400e');
      box(ctx, v, parts, -9.5, 9.5, 6.2, 6.8, 6.5, 8, '#92400e');
      break;
    case 'sled':
      box(ctx, v, parts, -10, 11, -7.5, -6.6, 0.4, 1.2, '#d1d5db');
      box(ctx, v, parts, -10, 11, 6.6, 7.5, 0.4, 1.2, '#d1d5db');
      break;
    case 'roadster':
      box(ctx, v, parts, -10.5, -9.5, -6.5, 6.5, 6, 7, '#a855f7');
      break;
    case 'spiked':
      for (const r of [-5, 0, 5]) blob(ctx, v, parts, [-10, r, 7.4], 1.1, '#a8a29e', '#111', -0.2);
      box(ctx, v, parts, -11, -9.8, -6.5, 6.5, 2, 5, '#44403c');
      break;
    case 'franken':
      ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'].forEach((col, i) => {
        blob(ctx, v, parts, [-10.4, -5 + i * 2.5, 7.2], 1.1, col, '#111', -0.2);
      });
      box(ctx, v, parts, -11, -9.8, -6.5, 6.5, 9, 10, '#facc15');
      break;
  }
}

export type KartPose = {
  rel: number;
  lift?: number;
  mood?: 'normal' | 'happy' | 'dizzy';
  armsUp?: boolean;
  tilt?: number;
};

/** Draws one kart pose into a 128 px cell at the current origin. */
export function drawKart(ctx: Ctx2D, id: RacerId, pose: KartPose): void {
  const look = LOOKS[id];
  const v = makeView(pose.rel, 3.7, pose.lift ?? 0);
  const parts: Part[] = [];
  drawChassis(ctx, v, parts, id, look.kart);
  drawTorso(ctx, v, parts, look, pose.armsUp ?? false);
  drawHead(ctx, v, parts, look, id, pose.mood ?? 'normal');
  // Back-to-front: larger depth (farther from the camera) first.
  parts.sort((a, b) => b.depth - a.depth);
  ctx.save();
  if (pose.tilt) {
    ctx.translate(FOOT_X, FOOT_Y);
    ctx.rotate(pose.tilt);
    ctx.translate(-FOOT_X, -FOOT_Y);
  }
  for (const p of parts) p.draw();
  ctx.restore();
}

function drawPortrait(ctx: Ctx2D, id: RacerId, happy: boolean) {
  const look = LOOKS[id];
  ctx.fillStyle = RACERS[id].primaryColor;
  roundRectPath(ctx, 6, 6, 116, 116, 18);
  ctx.fill();
  roundRectPath(ctx, 24, 92, 80, 40, 20);
  fillStroke(ctx, look.shirt, '#111', 2.5);
  const R = 32;
  drawHairBack(ctx, 64, 60, R, look, 1, 0);
  circle(ctx, 64, 60, R);
  fillStroke(ctx, look.skin, '#111', 2.5);
  drawFace(ctx, 64, 60, R, look, id, 1, 0, happy ? 'happy' : 'normal');
  if (!happy) {
    ctx.fillStyle = '#60a5fa';
    ellipse(ctx, 64 + R * 0.45, 64, 3, 5);
    ctx.fill();
  }
  drawHairFront(ctx, 64, 60, R, look, 1, 0);
  if (look.hat) drawWitchHat(ctx, 64, 60 - R * 0.75, R, look.hat, id === 'drica' ? -0.3 : 0.2);
}

function drawSparkle(ctx: Ctx2D, x: number, y: number, r: number, color: string) {
  star(ctx, x, y, r, 4, 0.3);
  ctx.fillStyle = color;
  ctx.fill();
}

/** One frame of a racer sheet. */
export function drawKartFrame(ctx: Ctx2D, id: RacerId, frame: KartFrame): void {
  const trail = RACERS[id].trailColor;
  switch (frame) {
    case 'rear_0':
      drawKart(ctx, id, { rel: 0 });
      return;
    case 'rear_right_1':
      drawKart(ctx, id, { rel: 0.4 });
      return;
    case 'rear_right_2':
      drawKart(ctx, id, { rel: 0.8 });
      return;
    case 'side_right':
      drawKart(ctx, id, { rel: Math.PI / 2 });
      return;
    case 'front_right_1':
      drawKart(ctx, id, { rel: 2.4 });
      return;
    case 'front_0':
      drawKart(ctx, id, { rel: Math.PI });
      return;
    case 'rear_drift_hard':
      drawKart(ctx, id, { rel: 0.75, tilt: -0.08 });
      for (const [x, y] of [
        [30, 112],
        [40, 118],
        [94, 114],
      ])
        drawSparkle(ctx, x, y, 6, trail);
      return;
    case 'hop_air':
      drawKart(ctx, id, { rel: 0, lift: 10 });
      return;
    case 'hit_spin_1':
      drawKart(ctx, id, { rel: 2.1, mood: 'dizzy', tilt: 0.12 });
      drawSparkle(ctx, 40, 30, 8, '#fde047');
      drawSparkle(ctx, 90, 24, 6, '#fde047');
      return;
    case 'hit_spin_2':
      drawKart(ctx, id, { rel: -2.1, mood: 'dizzy', tilt: -0.12 });
      drawSparkle(ctx, 88, 32, 8, '#fde047');
      drawSparkle(ctx, 36, 22, 6, '#fde047');
      return;
    case 'boost_lean':
      ctx.fillStyle = trail;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(64 + s * 14, 112);
        ctx.lineTo(64 + s * 22, 127);
        ctx.lineTo(64 + s * 6, 114);
        ctx.closePath();
        ctx.fill();
      }
      drawKart(ctx, id, { rel: 0, lift: 2, tilt: 0 });
      return;
    case 'use_item':
      drawKart(ctx, id, { rel: 0.15, armsUp: true });
      return;
    case 'victory_1':
      drawKart(ctx, id, { rel: Math.PI, armsUp: true, mood: 'happy' });
      return;
    case 'victory_2':
      drawKart(ctx, id, { rel: Math.PI - 0.3, armsUp: true, mood: 'happy', lift: 6 });
      drawSparkle(ctx, 24, 30, 7, trail);
      drawSparkle(ctx, 104, 40, 7, trail);
      return;
    case 'portrait_happy':
      drawPortrait(ctx, id, true);
      return;
    case 'portrait_sad':
      drawPortrait(ctx, id, false);
      return;
  }
}

// ------------------------------------------------------------------------------------------------
// Items and objects
// ------------------------------------------------------------------------------------------------

export function drawItemIcon(ctx: Ctx2D, item: ItemType): void {
  ctx.lineJoin = 'round';
  switch (item) {
    case 'mushroom':
      roundRectPath(ctx, 44, 64, 40, 40, 12);
      fillStroke(ctx, '#fef3c7', '#111', 4);
      ctx.beginPath();
      ctx.ellipse(64, 66, 46, 38, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      fillStroke(ctx, '#ef4444', '#111', 4);
      ctx.fillStyle = '#fff';
      for (const [x, y, r] of [
        [64, 44, 11],
        [36, 58, 8],
        [92, 58, 8],
      ]) {
        circle(ctx, x, y, r);
        ctx.fill();
      }
      ctx.fillStyle = '#111';
      ellipse(ctx, 56, 82, 3.5, 7);
      ctx.fill();
      ellipse(ctx, 72, 82, 3.5, 7);
      ctx.fill();
      return;
    case 'banana':
      ctx.beginPath();
      ctx.moveTo(30, 40);
      ctx.quadraticCurveTo(34, 104, 100, 96);
      ctx.quadraticCurveTo(54, 88, 44, 36);
      ctx.closePath();
      fillStroke(ctx, '#facc15', '#111', 4);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(28, 30, 12, 10);
      return;
    case 'green_shell':
    case 'red_shell': {
      const col = item === 'green_shell' ? '#22c55e' : '#ef4444';
      ellipse(ctx, 64, 78, 44, 30);
      fillStroke(ctx, '#fef3c7', '#111', 4);
      ctx.beginPath();
      ctx.ellipse(64, 70, 42, 36, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      fillStroke(ctx, col, '#111', 4);
      ctx.strokeStyle = shade(col, -0.35);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(64, 36);
      ctx.lineTo(64, 70);
      ctx.moveTo(38, 48);
      ctx.lineTo(52, 70);
      ctx.moveTo(90, 48);
      ctx.lineTo(76, 70);
      ctx.stroke();
      return;
    }
    case 'star':
      star(ctx, 64, 66, 50, 5, 0.48);
      fillStroke(ctx, '#fde047', '#111', 4);
      ctx.fillStyle = '#111';
      ellipse(ctx, 54, 62, 4, 9);
      ctx.fill();
      ellipse(ctx, 74, 62, 4, 9);
      ctx.fill();
      return;
    case 'lightning':
      ctx.beginPath();
      ctx.moveTo(74, 10);
      ctx.lineTo(34, 70);
      ctx.lineTo(60, 70);
      ctx.lineTo(48, 118);
      ctx.lineTo(96, 52);
      ctx.lineTo(68, 52);
      ctx.closePath();
      fillStroke(ctx, '#fde047', '#111', 4);
      return;
    case 'feather':
      ctx.beginPath();
      ctx.moveTo(28, 108);
      ctx.quadraticCurveTo(30, 34, 100, 18);
      ctx.quadraticCurveTo(96, 86, 28, 108);
      ctx.closePath();
      fillStroke(ctx, '#f8fafc', '#111', 4);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(28, 108);
      ctx.quadraticCurveTo(58, 66, 98, 22);
      ctx.stroke();
      return;
    case 'coin':
      circle(ctx, 64, 64, 40);
      fillStroke(ctx, '#facc15', '#111', 4);
      circle(ctx, 64, 64, 28);
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(59, 44, 10, 40);
      return;
    case 'pao_de_queijo':
      drawFlyingPao(ctx, 64, 70, 34, 0);
      return;
    case 'rojao':
      drawRojao(ctx, 64, 64, 1, -0.6);
      return;
  }
}

/** A white feathered wing anchored at (x, y); `dir` is -1 for the left wing, 1 for the right. */
function paoWing(ctx: Ctx2D, x: number, y: number, size: number, dir: number, flap: number): void {
  const tip = y - size * (0.9 - flap * 0.9);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + dir * size * 0.5, tip - size * 0.2, x + dir * size * 1.25, tip);
  ctx.lineTo(x + dir * size * 1.05, tip + size * 0.28);
  ctx.lineTo(x + dir * size * 1.15, tip + size * 0.42);
  ctx.lineTo(x + dir * size * 0.85, tip + size * 0.55);
  ctx.lineTo(x + dir * size * 0.9, tip + size * 0.72);
  ctx.quadraticCurveTo(x + dir * size * 0.45, y + size * 0.15, x, y + size * 0.3);
  ctx.closePath();
  fillStroke(ctx, '#f8fafc', '#111', 3.5);
}

/** A golden cheese bread with wings, centred at (x, y) with radius r. `flap` 0 = wings up, 1 = down. */
function drawFlyingPao(ctx: Ctx2D, x: number, y: number, r: number, flap: number): void {
  paoWing(ctx, x - r * 0.75, y - r * 0.1, r * 0.95, -1, flap);
  paoWing(ctx, x + r * 0.75, y - r * 0.1, r * 0.95, 1, flap);
  ellipse(ctx, x, y, r, r * 0.86);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#fde68a');
  g.addColorStop(0.6, '#f2b84b');
  g.addColorStop(1, '#c47a1c');
  fillStroke(ctx, '#f2b84b', '#111', 4);
  ellipse(ctx, x, y, r - 2, r * 0.86 - 2);
  ctx.fillStyle = g;
  ctx.fill();
  // Cheesy cracks on the crust.
  ctx.strokeStyle = '#fff7d6';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [dx, dy, len, a] of [
    [-0.35, -0.35, 0.3, -0.5],
    [0.2, -0.45, 0.25, 0.4],
    [0.35, 0.05, 0.22, -0.2],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * r, y + dy * r);
    ctx.lineTo(x + (dx + Math.cos(a) * len) * r, y + (dy + Math.sin(a) * len) * r);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ellipse(ctx, x - r * 0.38, y - r * 0.42, r * 0.18, r * 0.1, -0.5);
  ctx.fill();
  // Angry eyes: it is out for the leader.
  ctx.fillStyle = '#111';
  ellipse(ctx, x - r * 0.28, y + r * 0.08, r * 0.09, r * 0.15);
  ctx.fill();
  ellipse(ctx, x + r * 0.28, y + r * 0.08, r * 0.09, r * 0.15);
  ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.45, y - r * 0.16);
  ctx.lineTo(x - r * 0.12, y - r * 0.04);
  ctx.moveTo(x + r * 0.45, y - r * 0.16);
  ctx.lineTo(x + r * 0.12, y - r * 0.04);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

/** A red firework rocket (rojão) centred at (x, y), tilted by `angle` (0 = nose up). */
function drawRojao(ctx: Ctx2D, x: number, y: number, scale: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  // Flame out of the tail.
  ctx.beginPath();
  ctx.moveTo(-10, 34);
  ctx.quadraticCurveTo(0, 74, 10, 34);
  ctx.closePath();
  ctx.fillStyle = '#f97316';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-5, 34);
  ctx.quadraticCurveTo(0, 58, 5, 34);
  ctx.closePath();
  ctx.fillStyle = '#fde047';
  ctx.fill();
  // Fins.
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 14, 10);
    ctx.lineTo(dir * 28, 36);
    ctx.lineTo(dir * 14, 32);
    ctx.closePath();
    fillStroke(ctx, '#facc15', '#111', 3);
  }
  // Body with paper stripes.
  roundRectPath(ctx, -15, -30, 30, 66, 5);
  fillStroke(ctx, '#dc2626', '#111', 4);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(-13, -12, 26, 7);
  ctx.fillRect(-13, 12, 26, 7);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-13, -5, 26, 4);
  // Nose cone.
  ctx.beginPath();
  ctx.moveTo(-15, -30);
  ctx.lineTo(0, -56);
  ctx.lineTo(15, -30);
  ctx.closePath();
  fillStroke(ctx, '#fef3c7', '#111', 4);
  ctx.restore();
}

/** The rojão seen from behind, as the overlay strapped under a kart (sheet cell, kart foot at bottom). */
function drawRojaoRear(ctx: Ctx2D): void {
  // Exhaust flame first, then the round rocket tail with fins, then the red body peeking above.
  ctx.beginPath();
  ctx.moveTo(40, 92);
  ctx.quadraticCurveTo(64, 140, 88, 92);
  ctx.closePath();
  ctx.fillStyle = '#f97316';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(52, 92);
  ctx.quadraticCurveTo(64, 124, 76, 92);
  ctx.closePath();
  ctx.fillStyle = '#fde047';
  ctx.fill();
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(64 + dir * 18, 70);
    ctx.lineTo(64 + dir * 50, 96);
    ctx.lineTo(64 + dir * 22, 92);
    ctx.closePath();
    fillStroke(ctx, '#facc15', '#111', 3);
  }
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(64, 106);
  fillStroke(ctx, '#facc15', '#111', 3);
  ellipse(ctx, 64, 80, 26, 20);
  fillStroke(ctx, '#dc2626', '#111', 4);
  ellipse(ctx, 64, 80, 15, 11);
  fillStroke(ctx, '#7f1d1d', '#111', 3);
  ellipse(ctx, 64, 80, 8, 6);
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(40, 64, 48, 5);
}

function itemBox(ctx: Ctx2D, phase: number) {
  const hue = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'];
  ctx.save();
  ctx.translate(64, 70);
  ctx.rotate(phase ? 0.12 : -0.12);
  roundRectPath(ctx, -40, -40, 80, 80, 10);
  const g = ctx.createLinearGradient(-40, -40, 40, 40);
  hue.forEach((c, i) => {
    g.addColorStop(((i + phase * 2) % hue.length) / (hue.length - 1), c);
  });
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = g;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 4;
  ctx.font = 'bold 60px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('?', 0, 4);
  ctx.fillText('?', 0, 4);
  ctx.restore();
}

export function drawObjectFrame(ctx: Ctx2D, frame: ObjectFrame): void {
  ctx.lineJoin = 'round';
  switch (frame) {
    case 'item_box_1':
      itemBox(ctx, 0);
      return;
    case 'item_box_2':
      itemBox(ctx, 1);
      return;
    case 'coin_spin_1':
      drawItemIcon(ctx, 'coin');
      return;
    case 'coin_spin_2':
      ellipse(ctx, 64, 64, 14, 40);
      fillStroke(ctx, '#eab308', '#111', 4);
      return;
    case 'soccer_ball':
      circle(ctx, 64, 66, 54);
      fillStroke(ctx, '#ffffff', '#111', 4);
      ctx.fillStyle = '#111';
      star(ctx, 64, 66, 18, 5, 0.75);
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        star(ctx, 64 + Math.cos(a) * 44, 66 + Math.sin(a) * 44, 12, 5, 0.75);
        ctx.fill();
      }
      return;
    case 'd20_pillar':
      roundRectPath(ctx, 44, 48, 40, 78, 4);
      fillStroke(ctx, '#78716c', '#111', 4);
      ctx.beginPath();
      ctx.moveTo(64, 4);
      ctx.lineTo(100, 26);
      ctx.lineTo(100, 58);
      ctx.lineTo(64, 78);
      ctx.lineTo(28, 58);
      ctx.lineTo(28, 26);
      ctx.closePath();
      fillStroke(ctx, '#0d9488', '#111', 4);
      ctx.beginPath();
      ctx.moveTo(64, 18);
      ctx.lineTo(88, 56);
      ctx.lineTo(40, 56);
      ctx.closePath();
      fillStroke(ctx, '#14b8a6', '#0f766e', 2);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('20', 64, 50);
      return;
    case 'coffee_cup':
      roundRectPath(ctx, 26, 30, 64, 88, 10);
      fillStroke(ctx, '#ffffff', '#111', 4);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(26, 30, 64, 10);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(92, 74, 16, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 4;
      for (const x of [44, 64]) {
        ctx.beginPath();
        ctx.moveTo(x, 26);
        ctx.quadraticCurveTo(x + 10, 14, x, 4);
        ctx.stroke();
      }
      return;
    case 'lantern_post':
      ctx.fillStyle = '#3f2a1d';
      ctx.fillRect(58, 40, 12, 86);
      roundRectPath(ctx, 40, 6, 48, 46, 10);
      fillStroke(ctx, '#fbbf24', '#7c2d12', 4);
      ctx.fillStyle = '#fff7ed';
      circle(ctx, 64, 30, 9);
      ctx.fill();
      return;
    case 'traffic_cone':
      ctx.beginPath();
      ctx.moveTo(64, 10);
      ctx.lineTo(96, 116);
      ctx.lineTo(32, 116);
      ctx.closePath();
      fillStroke(ctx, '#f97316', '#111', 4);
      ctx.fillStyle = '#fff';
      ctx.fillRect(48, 56, 32, 12);
      ctx.fillRect(42, 84, 44, 12);
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(22, 114, 84, 10);
      return;
    case 'pine_tree':
      ctx.fillStyle = '#5b3a29';
      ctx.fillRect(56, 100, 16, 26);
      for (const [y, w] of [
        [8, 26],
        [36, 40],
        [64, 54],
      ]) {
        ctx.beginPath();
        ctx.moveTo(64, y);
        ctx.lineTo(64 + w, y + 42);
        ctx.lineTo(64 - w, y + 42);
        ctx.closePath();
        fillStroke(ctx, '#166534', '#052e16', 3);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(64 - w * 0.5, y + 40, w, 4);
      }
      return;
    case 'lava_rock':
      ctx.beginPath();
      ctx.moveTo(14, 120);
      ctx.lineTo(30, 52);
      ctx.lineTo(58, 30);
      ctx.lineTo(92, 42);
      ctx.lineTo(114, 120);
      ctx.closePath();
      fillStroke(ctx, '#292524', '#000', 4);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(40, 110);
      ctx.lineTo(56, 70);
      ctx.lineTo(74, 88);
      ctx.lineTo(88, 56);
      ctx.stroke();
      return;
    case 'void_crystal':
      ctx.beginPath();
      ctx.moveTo(64, 4);
      ctx.lineTo(92, 50);
      ctx.lineTo(74, 124);
      ctx.lineTo(54, 124);
      ctx.lineTo(36, 50);
      ctx.closePath();
      fillStroke(ctx, '#a855f7', '#3b0764', 4);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(64, 10);
      ctx.lineTo(74, 50);
      ctx.lineTo(62, 118);
      ctx.closePath();
      ctx.fill();
      return;
    case 'dust_puff':
      ctx.fillStyle = 'rgba(214,211,209,0.9)';
      for (const [x, y, r] of [
        [50, 80, 26],
        [78, 74, 30],
        [64, 54, 24],
      ]) {
        circle(ctx, x, y, r);
        ctx.fill();
      }
      return;
    case 'drift_spark':
      drawSparkle(ctx, 64, 64, 50, '#fde047');
      drawSparkle(ctx, 64, 64, 26, '#fff');
      return;
    case 'boost_flame':
      ctx.beginPath();
      ctx.moveTo(64, 4);
      ctx.quadraticCurveTo(108, 80, 64, 124);
      ctx.quadraticCurveTo(20, 80, 64, 4);
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(64, 40);
      ctx.quadraticCurveTo(88, 90, 64, 116);
      ctx.quadraticCurveTo(40, 90, 64, 40);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      return;
    case 'hit_burst':
      star(ctx, 64, 64, 58, 8, 0.45);
      fillStroke(ctx, '#fde047', '#b91c1c', 5);
      star(ctx, 64, 64, 28, 8, 0.5);
      ctx.fillStyle = '#fff';
      ctx.fill();
      return;
    case 'flying_pao_1':
      drawFlyingPao(ctx, 64, 72, 30, 0);
      return;
    case 'flying_pao_2':
      drawFlyingPao(ctx, 64, 72, 30, 1);
      return;
    case 'rojao_rocket':
      drawRojaoRear(ctx);
      return;
    case 'pao_blast':
      star(ctx, 64, 64, 62, 12, 0.55);
      fillStroke(ctx, '#f97316', '#7c2d12', 5);
      star(ctx, 64, 64, 44, 10, 0.55);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      circle(ctx, 64, 64, 20);
      ctx.fillStyle = '#fff7d6';
      ctx.fill();
      ctx.fillStyle = '#f2b84b';
      for (const [x, y, r] of [
        [26, 30, 7],
        [104, 36, 6],
        [100, 100, 8],
        [30, 98, 6],
      ]) {
        circle(ctx, x, y, r);
        ctx.fill();
      }
      return;
  }
}

// ------------------------------------------------------------------------------------------------
// Dog officials (256 px cells)
// ------------------------------------------------------------------------------------------------

/** Draws a dog official's body, chest up and facing right, standing on `bottom` and about `size` px tall. */
export type DrawDog = (ctx: Ctx2D, cx: number, bottom: number, size: number) => void;

/** A plain cartoon dog, chest up and facing right, standing on `bottom`. */
function drawDog(ctx: Ctx2D, cx: number, bottom: number, size: number): void {
  const s = size / 100;
  ctx.save();
  ctx.translate(cx, bottom);
  ctx.scale(s, s);
  ctx.fillStyle = '#b89a74';
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.quadraticCurveTo(-38, -44, -6, -50);
  ctx.lineTo(18, -50);
  ctx.quadraticCurveTo(38, -44, 34, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(4, -70, 28, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(32, -62, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8a6c48';
  ctx.beginPath();
  ctx.moveTo(-16, -88);
  ctx.quadraticCurveTo(-34, -84, -30, -56);
  ctx.quadraticCurveTo(-18, -62, -12, -74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(14, -76, 4, 0, Math.PI * 2);
  ctx.arc(44, -64, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function pole(
  ctx: Ctx2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** One official in a 256 px cell: the dog (cartoon unless `dog` is given) plus what it holds. */
export function drawOfficialFrame(ctx: Ctx2D, frame: OfficialFrame, dog: DrawDog = drawDog): void {
  ctx.save();
  ctx.lineJoin = 'round';
  if (frame === 'starter') {
    pole(ctx, 150, 220, 190, 40, 6, '#57534e');
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(190, 40);
    ctx.quadraticCurveTo(220, 30, 246, 52);
    ctx.lineTo(232, 108);
    ctx.quadraticCurveTo(208, 88, 176, 100);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    dog(ctx, 100, OFFICIAL_CELL, 200);
  } else if (frame === 'wrong_way') {
    pole(ctx, 128, 70, 128, 170, 8, '#57534e');
    dog(ctx, 120, OFFICIAL_CELL, 160);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 5;
    ctx.beginPath();
    roundRectPath(ctx, 18, 20, 220, 64, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = 'italic 900 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WRONG WAY!', 128, 53);
  } else if (frame === 'rescue') {
    dog(ctx, 70, 150, 130);
    pole(ctx, 96, 120, RESCUE_LINE_START.x, 70, 5, '#78350f');
    pole(ctx, RESCUE_LINE_START.x, 70, RESCUE_LINE_START.x, RESCUE_LINE_START.y, 1.5, '#f8fafc');
  } else {
    pole(ctx, 150, 220, 186, 36, 6, '#57534e');
    const sq = 18;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
        ctx.fillRect(186 + c * sq - 6, 36 + r * sq, sq, sq);
      }
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeRect(180, 36, sq * 4, sq * 4);
    dog(ctx, 96, OFFICIAL_CELL, 200);
  }
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------
// Whole sheets + labelled templates
// ------------------------------------------------------------------------------------------------

function eachCell(
  ctx: Ctx2D,
  frames: readonly string[],
  cols: number,
  draw: (frame: string) => void,
  cell = CELL,
  from = 0,
) {
  frames.forEach((frame, i) => {
    if (i < from) return;
    ctx.save();
    ctx.translate((i % cols) * cell, Math.floor(i / cols) * cell);
    ctx.beginPath();
    ctx.rect(0, 0, cell, cell);
    ctx.clip();
    draw(frame);
    ctx.restore();
  });
}

/** Each `paint*Sheet` paints a whole procedural sheet, or only its frames from index `from` on. */
export function paintRacerSheet(ctx: Ctx2D, id: RacerId, from = 0): void {
  eachCell(ctx, KART_FRAMES, 4, (f) => drawKartFrame(ctx, id, f as KartFrame), CELL, from);
}

export function paintItemSheet(ctx: Ctx2D, from = 0): void {
  eachCell(ctx, ITEM_FRAMES, 4, (f) => drawItemIcon(ctx, f as ItemType), CELL, from);
}

export function paintObjectSheet(ctx: Ctx2D, from = 0): void {
  eachCell(ctx, OBJECT_FRAMES, 4, (f) => drawObjectFrame(ctx, f as ObjectFrame), CELL, from);
}

export function paintOfficialSheet(ctx: Ctx2D, from = 0): void {
  eachCell(ctx, OFFICIAL_FRAMES, 2, (f) => drawOfficialFrame(ctx, f as OfficialFrame), OFFICIAL_CELL, from);
}

/**
 * A labelled #FF00FF guide: frame names, a faint reference of the mock art, and either the kart wheel
 * line (128 px sheets) or the given extra marks.
 */
export function paintTemplate(
  ctx: Ctx2D,
  frames: readonly string[],
  cols: number,
  ghost?: (frame: string) => void,
  options: { cell?: number; marks?: (frame: string) => void } = {},
) {
  const cell = options.cell ?? CELL;
  const rows = Math.ceil(frames.length / cols);
  ctx.fillStyle = '#ff00ff';
  ctx.fillRect(0, 0, cols * cell, rows * cell);
  frames.forEach((frame, i) => {
    const x = (i % cols) * cell;
    const y = Math.floor(i / cols) * cell;
    if (ghost) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = 0.3;
      ghost(frame);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.setLineDash([4, 4]);
    if (options.marks) {
      ctx.save();
      ctx.translate(x, y);
      options.marks(frame);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.moveTo(x, y + FOOT_Y + 0.5);
      ctx.lineTo(x + cell, y + FOOT_Y + 0.5);
      ctx.moveTo(x + FOOT_X + 0.5, y);
      ctx.lineTo(x + FOOT_X + 0.5, y + cell);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(frame, x + 4, y + 4);
  });
}
