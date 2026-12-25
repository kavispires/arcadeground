/**
 * Procedural stand-in art for every replaceable sheet: a chibi side-view figure built from each friend's
 * spec description (hair, outfit, glasses, props), posed per frame so all 16 cells stay consistent.
 * Plain 2D-context calls only, so the same code also runs under @napi-rs/canvas for the template script.
 */
import { CHARACTERS } from '../engine/characters';
import type { CharacterId } from '../engine/types';
import {
  BOSS_FRAMES,
  type BossFrame,
  CELL,
  FOOT_X,
  FOOT_Y,
  GRID,
  HERO_FRAMES,
  type HeroFrame,
  ITEM_FRAMES,
  type ItemFrame,
  SHEET_LAYOUTS,
  SHEET_SIZE,
  type SheetKind,
  sheetSize,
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

type Prop = 'cables' | 'soccer' | 'd20' | 'mic' | 'broom' | 'parasol' | 'cards' | 'ball' | 'mug';

export type Look = {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  /** Streak colours painted over the hair. */
  streaks?: string[];
  shirt: string;
  shirtDetail?: 'stars' | 'd20' | 'graphic' | 'layers' | 'floral' | 'polo' | 'tank';
  pants: string;
  pantsStripe?: string;
  shorts?: boolean;
  shoes: string;
  /** Second shoe colour (mismatched shoes). */
  shoes2?: string;
  jacket?: string;
  snuggie?: string;
  sash?: string;
  belt?: string;
  hat?: { color: string; band: string };
  glasses?: boolean;
  beard?: boolean;
  scowl?: boolean;
  grin?: boolean;
  blush?: boolean;
  earrings?: string;
  noseRing?: boolean;
  wraps?: string;
  bracers?: string;
  cables?: boolean;
  /** Always in hand. */
  mug?: boolean;
  prop: Prop;
};

/** Visual traits pulled from each character's spec description (§7–§9). */
export const LOOKS: Record<CharacterId, Look> = {
  didigo: {
    skin: '#f0c6a0',
    hair: '#2b1d14',
    hairStyle: 'short_wavy',
    shirt: '#2563eb',
    shirtDetail: 'polo',
    pants: '#1f2937',
    shoes: '#111827',
    glasses: true,
    beard: true,
    cables: true,
    prop: 'cables',
  },
  bia: {
    skin: '#e8b48a',
    hair: '#111111',
    hairStyle: 'bob_bangs',
    shirt: '#1d4ed8',
    shirtDetail: 'stars',
    pants: '#1e293b',
    shorts: true,
    shoes: '#f8fafc',
    prop: 'soccer',
  },
  marcelo: {
    skin: '#efc19b',
    hair: '#3a2a20',
    hairStyle: 'tousled_curls',
    streaks: ['#9ca3af'],
    shirt: '#0d9488',
    shirtDetail: 'd20',
    pants: '#374151',
    shoes: '#3f2a1d',
    beard: true,
    grin: true,
    belt: '#7c4a21',
    bracers: '#92400e',
    prop: 'd20',
  },
  kavis: {
    skin: '#d39a6e',
    hair: '#2a1a10',
    hairStyle: 'mane',
    shirt: '#059669',
    shirtDetail: 'graphic',
    pants: '#14532d',
    pantsStripe: '#a3e635',
    shoes: '#111827',
    beard: true,
    prop: 'mic',
  },
  drica: {
    skin: '#f2c9a5',
    hair: '#4a2c1a',
    hairStyle: 'long_straight',
    shirt: '#ea7a24',
    shirtDetail: 'floral',
    pants: '#7c4a21',
    shoes: '#3f2a1d',
    hat: { color: '#c2410c', band: '#3b2416' },
    grin: true,
    prop: 'broom',
  },
  mariana: {
    skin: '#f1c7a6',
    hair: '#1c120c',
    hairStyle: 'long_layered',
    shirt: '#111111',
    pants: '#111111',
    shorts: true,
    shoes: '#111111',
    scowl: true,
    earrings: '#d4d4d8',
    prop: 'parasol',
  },
  astephanie: {
    skin: '#ebb995',
    hair: '#3a2417',
    hairStyle: 'asym_curls',
    streaks: ['#fde047', '#a855f7'],
    shirt: '#7c3aed',
    pants: '#4c1d95',
    shoes: '#2e1065',
    snuggie: '#7e22ce',
    earrings: '#facc15',
    noseRing: true,
    prop: 'cards',
  },
  maris: {
    skin: '#f3cdb0',
    hair: '#3b2416',
    hairStyle: 'ringlets',
    shirt: '#dc2626',
    shirtDetail: 'tank',
    pants: '#374151',
    shoes: '#f8fafc',
    glasses: true,
    blush: true,
    wraps: '#dc2626',
    prop: 'ball',
  },
  flaviane: {
    skin: '#c98e62',
    hair: '#1f1410',
    hairStyle: 'long_straight',
    shirt: '#facc15',
    pants: '#eab308',
    shoes: '#a16207',
    grin: true,
    mug: true,
    prop: 'mug',
  },
  kafladidristemarmaris: {
    skin: '#dba57c',
    hair: '#24170f',
    hairStyle: 'mane',
    streaks: ['#fde047'],
    shirt: '#16a34a',
    shirtDetail: 'layers',
    pants: '#374151',
    pantsStripe: '#a3e635',
    shoes: '#111827',
    shoes2: '#f8fafc',
    jacket: '#2563eb',
    sash: '#ea7a24',
    belt: '#7c4a21',
    hat: { color: '#3b1d5e', band: '#f97316' },
    glasses: true,
    beard: true,
    scowl: true,
    grin: true,
    wraps: '#dc2626',
    bracers: '#92400e',
    cables: true,
    mug: true,
    prop: 'mug',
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

export function starPath(ctx: Ctx2D, x: number, y: number, r: number, points = 5, inner = 0.45): void {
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

export function heartPath(ctx: Ctx2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
  ctx.closePath();
}

export function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (c: number) =>
    Math.max(0, Math.min(255, Math.round(c + (amount > 0 ? (255 - c) * amount : c * amount))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function limb(
  ctx: Ctx2D,
  x: number,
  y: number,
  len: number,
  angle: number,
  width: number,
  color: string,
): [number, number] {
  const ex = x + Math.sin(angle) * len;
  const ey = y + Math.cos(angle) * len;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = width + 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  return [ex, ey];
}

// ------------------------------------------------------------------------------------------------
// The figure
// ------------------------------------------------------------------------------------------------

type Eyes = 'open' | 'closed' | 'wince' | 'x' | 'wink';
type Mouth = 'smile' | 'grin' | 'open' | 'flat' | 'o' | 'roar' | 'frown';

export type Pose = {
  bob?: number;
  lean?: number;
  /** Leg swing angles (0 = straight down, + = forward). */
  legBack?: number;
  legFront?: number;
  /** Arm angles (0 = down, π/2 = forward, π = up). */
  armBack?: number;
  armFront?: number;
  crouch?: number;
  eyes?: Eyes;
  mouth?: Mouth;
  /** Seen from behind (spin jump). */
  back?: boolean;
  /** Whole-body rotation around the hips. */
  rot?: number;
  boss?: boolean;
  /** Draws the character's signature prop out and active. */
  prop?: 'hold' | 'special' | 'throw' | 'none';
  /** Item frame in the throwing hand. */
  throwItem?: ItemFrame;
  glow?: string;
};

const HEAD_R = 19;

function drawHairBack(ctx: Ctx2D, look: Look, hx: number, hy: number): void {
  const r = HEAD_R;
  ctx.fillStyle = look.hair;
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  switch (look.hairStyle) {
    case 'long_straight':
      roundRectPath(ctx, hx - r - 3, hy - 8, r * 2 - 2, r + 30, 8);
      fillStroke(ctx, look.hair);
      break;
    case 'long_layered':
      ctx.beginPath();
      ctx.moveTo(hx - r - 3, hy - 6);
      ctx.lineTo(hx - r - 4, hy + 30);
      ctx.lineTo(hx - r + 4, hy + 24);
      ctx.lineTo(hx - r + 10, hy + 34);
      ctx.lineTo(hx - r + 16, hy + 24);
      ctx.lineTo(hx + 4, hy + 30);
      ctx.lineTo(hx + 4, hy - 6);
      ctx.closePath();
      fillStroke(ctx, look.hair);
      break;
    case 'bob_bangs':
      roundRectPath(ctx, hx - r - 3, hy - 8, r * 2, r + 12, 8);
      fillStroke(ctx, look.hair);
      break;
    case 'ringlets':
      for (const [dx, dy] of [
        [-r, 4],
        [-r + 2, 14],
        [-r + 10, 18],
        [-r - 4, -6],
        [r - 6, 12],
        [r - 2, 2],
      ]) {
        circle(ctx, hx + dx, hy + dy, 7);
        fillStroke(ctx, look.hair);
      }
      break;
    case 'mane':
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * 0.55 + (i / 11) * Math.PI * 1.55;
        circle(ctx, hx - 3 + Math.cos(a) * (r + 6), hy - 2 + Math.sin(a) * (r + 4) * 1.05, 10);
        fillStroke(ctx, look.hair);
      }
      roundRectPath(ctx, hx - r - 12, hy - 4, r * 2 + 10, r + 16, 12);
      fillStroke(ctx, look.hair);
      break;
    case 'asym_curls':
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * 0.8 + (i / 7) * Math.PI * 1.2;
        circle(ctx, hx - 6 + Math.cos(a) * (r + 4), hy - 3 + Math.sin(a) * (r + 2), i < 4 ? 10 : 7);
        fillStroke(ctx, look.hair);
      }
      break;
    case 'tousled_curls':
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * 0.9 + (i / 6) * Math.PI * 1.1;
        circle(ctx, hx - 3 + Math.cos(a) * (r + 1), hy - 3 + Math.sin(a) * r, 7);
        fillStroke(ctx, look.hair);
      }
      break;
    case 'short_wavy':
      break;
  }
}

function drawHairFront(ctx: Ctx2D, look: Look, hx: number, hy: number, back: boolean): void {
  const r = HEAD_R;
  ctx.save();
  if (back) {
    circle(ctx, hx, hy, r + 1);
    fillStroke(ctx, look.hair);
  } else {
    // Cap over the top and back of the head, leaving the face (to the right) clear.
    ctx.beginPath();
    ctx.ellipse(hx - 2, hy - 5, r + 2, r * 0.82, 0, Math.PI * 0.92, Math.PI * 2.04);
    ctx.closePath();
    fillStroke(ctx, look.hair);
    ellipse(ctx, hx - 10, hy + 1, r * 0.58, r * 0.85);
    ctx.fillStyle = look.hair;
    ctx.fill();
    if (look.hairStyle === 'bob_bangs') {
      roundRectPath(ctx, hx - 4, hy - r + 2, r + 4, 12, 4);
      fillStroke(ctx, look.hair);
    } else if (look.hairStyle === 'long_layered') {
      ctx.beginPath();
      ctx.moveTo(hx - 4, hy - r + 2);
      ctx.quadraticCurveTo(hx + 14, hy - 14, hx + r + 1, hy - 2);
      ctx.lineTo(hx + 8, hy - 8);
      ctx.closePath();
      fillStroke(ctx, look.hair);
    } else if (
      look.hairStyle === 'mane' ||
      look.hairStyle === 'tousled_curls' ||
      look.hairStyle === 'asym_curls'
    ) {
      const n = look.hairStyle === 'mane' ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * 1.05 + (i / (n - 1)) * Math.PI * 0.85;
        circle(
          ctx,
          hx + Math.cos(a) * (r - 1),
          hy - 4 + Math.sin(a) * (r - 3),
          look.hairStyle === 'mane' ? 8 : 6,
        );
        ctx.fillStyle = look.hair;
        ctx.fill();
      }
    } else if (look.hairStyle === 'ringlets') {
      for (let i = 0; i < 4; i++) {
        circle(ctx, hx - 8 + i * 7, hy - r + 3, 6);
        fillStroke(ctx, look.hair, '#111', 1.5);
      }
    } else if (look.hairStyle === 'short_wavy') {
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy - r + 2);
      ctx.quadraticCurveTo(hx + 4, hy - r - 6, hx + 14, hy - r + 6);
      ctx.strokeStyle = shade(look.hair, 0.25);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  if (look.streaks) {
    ctx.lineCap = 'round';
    look.streaks.forEach((color, i) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - 2 + i * 7, hy - r);
      ctx.quadraticCurveTo(hx + 6 + i * 6, hy - r + 6, hx + 2 + i * 8, hy - 6);
      ctx.stroke();
    });
  }
  ctx.restore();
}

function drawFace(ctx: Ctx2D, look: Look, hx: number, hy: number, pose: Pose): void {
  const ex1 = hx + 4;
  const ex2 = hx + 13;
  const ey = hy + 1;
  // Ear and nose.
  ellipse(ctx, hx - 4, hy + 3, 4, 5);
  fillStroke(ctx, look.skin, '#111', 1.5);
  if (look.earrings) {
    circle(ctx, hx - 4, hy + 10, 2.4);
    fillStroke(ctx, look.earrings, '#111', 1);
  }
  ctx.strokeStyle = shade(look.skin, -0.35);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(hx + HEAD_R, hy + 4, 2.5, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  if (look.noseRing) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(hx + 19, hy + 7, 2, 0, Math.PI);
    ctx.stroke();
  }
  if (look.beard) {
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy + 3);
    ctx.quadraticCurveTo(hx + 1, hy + 21, hx + 11, hy + 20);
    ctx.quadraticCurveTo(hx + 19, hy + 18, hx + 19, hy + 8);
    ctx.lineTo(hx + 15, hy + 11);
    ctx.lineTo(hx + 5, hy + 11);
    ctx.closePath();
    fillStroke(ctx, look.hair, '#111', 1.5);
  }
  // Eyes.
  const eyes = pose.eyes ?? 'open';
  ctx.lineCap = 'round';
  for (const [i, ex] of [ex1, ex2].entries()) {
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    if (eyes === 'closed' || (eyes === 'wink' && i === 1)) {
      ctx.beginPath();
      ctx.arc(ex, ey, 3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else if (eyes === 'wince') {
      ctx.beginPath();
      ctx.moveTo(ex - 3, ey - 3);
      ctx.lineTo(ex + (i ? -2 : 2), ey);
      ctx.lineTo(ex - 3, ey + 3);
      ctx.stroke();
    } else if (eyes === 'x') {
      ctx.beginPath();
      ctx.moveTo(ex - 3, ey - 3);
      ctx.lineTo(ex + 3, ey + 3);
      ctx.moveTo(ex + 3, ey - 3);
      ctx.lineTo(ex - 3, ey + 3);
      ctx.stroke();
    } else {
      ellipse(ctx, ex, ey, 3, 4);
      fillStroke(ctx, '#fff', '#111', 1.2);
      circle(ctx, ex + 1, ey + 0.5, 1.9);
      ctx.fillStyle = '#111';
      ctx.fill();
    }
  }
  // Brows: angry for bosses and the permanent scowl, soft otherwise.
  const angry = pose.boss || look.scowl;
  ctx.strokeStyle = look.hair;
  ctx.lineWidth = look.scowl && pose.boss ? 3.5 : 2.5;
  for (const ex of [ex1, ex2]) {
    ctx.beginPath();
    if (angry) {
      ctx.moveTo(ex - 4, ey - 8);
      ctx.lineTo(ex + 3, ey - 5);
    } else {
      ctx.moveTo(ex - 3, ey - 7);
      ctx.quadraticCurveTo(ex, ey - 9, ex + 3, ey - 7);
    }
    ctx.stroke();
  }
  if (look.glasses) {
    ctx.strokeStyle = '#5b3a1a';
    ctx.lineWidth = 2;
    for (const ex of [ex1, ex2]) {
      circle(ctx, ex, ey, 5);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(ex1 + 5, ey);
    ctx.lineTo(ex2 - 5, ey);
    ctx.moveTo(ex1 - 5, ey);
    ctx.lineTo(hx - 3, ey - 1);
    ctx.stroke();
  }
  if (look.blush) {
    ctx.fillStyle = 'rgba(244,114,182,0.55)';
    ellipse(ctx, ex1 - 1, ey + 7, 3, 2);
    ctx.fill();
    ellipse(ctx, ex2 + 2, ey + 7, 3, 2);
    ctx.fill();
  }
  // Mouth.
  let mouth = pose.mouth ?? (look.scowl ? 'frown' : look.grin ? 'grin' : 'smile');
  if (look.scowl && (mouth === 'smile' || mouth === 'grin')) mouth = look.grin ? 'grin' : 'frown';
  const mx = hx + 10;
  const my = hy + 11;
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  switch (mouth) {
    case 'smile':
      ctx.beginPath();
      ctx.arc(mx, my - 3, 4, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
      break;
    case 'grin':
      ctx.beginPath();
      ctx.moveTo(mx - 6, my - 2);
      ctx.quadraticCurveTo(mx, my + 7, mx + 7, my - 2);
      ctx.closePath();
      fillStroke(ctx, '#fff', '#111', 1.5);
      break;
    case 'frown':
      ctx.beginPath();
      ctx.arc(mx, my + 3, 4, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
      break;
    case 'flat':
      ctx.beginPath();
      ctx.moveTo(mx - 4, my);
      ctx.lineTo(mx + 4, my);
      ctx.stroke();
      break;
    case 'o':
      ellipse(ctx, mx, my, 2.5, 3);
      fillStroke(ctx, '#7f1d1d', '#111', 1.2);
      break;
    case 'open':
    case 'roar':
      ellipse(ctx, mx, my + 1, mouth === 'roar' ? 6 : 4, mouth === 'roar' ? 6 : 4);
      fillStroke(ctx, '#7f1d1d', '#111', 1.5);
      if (mouth === 'roar') {
        ctx.fillStyle = '#fff';
        ctx.fillRect(mx - 4, my - 4, 8, 2);
      }
      break;
  }
}

function drawHat(ctx: Ctx2D, hat: { color: string; band: string }, hx: number, hy: number): void {
  ctx.save();
  ctx.translate(hx + 2, hy - 13);
  ctx.rotate(0.18);
  ellipse(ctx, 0, 0, 27, 6);
  fillStroke(ctx, hat.band);
  ctx.beginPath();
  ctx.moveTo(-15, -1);
  ctx.lineTo(10, -40);
  ctx.lineTo(16, -34);
  ctx.lineTo(15, -1);
  ctx.closePath();
  fillStroke(ctx, hat.color);
  ctx.fillStyle = hat.band;
  ctx.fillRect(-14, -8, 29, 6);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.strokeRect(-2, -9, 7, 7);
  ctx.restore();
}

function drawMug(ctx: Ctx2D, x: number, y: number): void {
  roundRectPath(ctx, x - 6, y - 8, 12, 13, 2);
  fillStroke(ctx, '#f8fafc', '#111', 1.5);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(x - 6, y - 8, 12, 3);
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 7, y - 1, 3.5, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
}

function drawProp(ctx: Ctx2D, look: Look, x: number, y: number, mode: Pose['prop'], facingUp: boolean): void {
  switch (look.prop) {
    case 'mic':
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 5, y - 9);
      ctx.stroke();
      circle(ctx, x + 6, y - 11, 4.5);
      fillStroke(ctx, '#9ca3af', '#111', 1.5);
      if (mode === 'special') soundArcs(ctx, x + 12, y - 12, '#34d399');
      break;
    case 'soccer':
      if (mode === 'special' || mode === 'throw') paintItemFrame(ctx, 'proj_soccer', x + 8, y + 2, 0.13);
      break;
    case 'd20':
      if (mode === 'special' || mode === 'throw')
        paintItemFrame(ctx, 'proj_d20', x + 2, y - 8, facingUp ? 0.2 : 0.14);
      break;
    case 'cards':
      if (mode !== 'none')
        for (let i = -1; i <= 1; i++) {
          ctx.save();
          ctx.translate(x + 2, y - 4);
          ctx.rotate(i * 0.35);
          roundRectPath(ctx, -3, -12, 8, 12, 1.5);
          fillStroke(ctx, i === 0 ? '#facc15' : '#a855f7', '#111', 1.2);
          ctx.restore();
        }
      break;
    case 'ball':
      if (mode === 'special') {
        circle(ctx, x + 10, y - 6, 13);
        fillStroke(ctx, '#ef4444');
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + 6, y - 10, 6, Math.PI, Math.PI * 1.5);
        ctx.stroke();
      }
      break;
    case 'cables':
      if (mode === 'special') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 6, y - 8);
        ctx.lineTo(x + 2, y - 11);
        ctx.lineTo(x + 10, y - 20);
        ctx.stroke();
      }
      break;
    case 'parasol':
      if (mode === 'special' || mode === 'hold') {
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x, y + 2);
        ctx.lineTo(x - 2, y - 46);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 32, y - 40);
        ctx.quadraticCurveTo(x - 2, y - 72, x + 28, y - 40);
        ctx.quadraticCurveTo(x - 2, y - 48, x - 32, y - 40);
        fillStroke(ctx, '#111111', '#525252', 2);
      }
      break;
    case 'broom':
    case 'mug':
      break;
  }
}

function soundArcs(ctx: Ctx2D, x: number, y: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(x, y, i * 5, -0.6, 0.6);
    ctx.stroke();
  }
}

function drawBroom(ctx: Ctx2D, x: number, y: number): void {
  ctx.strokeStyle = '#7c4a21';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 4);
  ctx.lineTo(x + 34, y - 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 36, y + 4);
  ctx.lineTo(x - 54, y - 6);
  ctx.lineTo(x - 56, y + 16);
  ctx.closePath();
  fillStroke(ctx, '#d97706', '#111', 1.5);
}

/** Draws one posed figure with its feet centred at (ox, oy). */
export function drawFigure(ctx: Ctx2D, look: Look, pose: Pose, ox = FOOT_X, oy = FOOT_Y, scale = 1): void {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  const crouch = pose.crouch ?? 0;
  const bob = pose.bob ?? 0;
  if (pose.rot) {
    ctx.translate(0, -30);
    ctx.rotate(pose.rot);
    ctx.translate(0, 30);
  }
  if (pose.glow) {
    ctx.save();
    ctx.shadowColor = pose.glow;
    ctx.shadowBlur = 18;
    ellipse(ctx, 0, -48, 30, 52);
    ctx.fillStyle = `${pose.glow}44`;
    ctx.fill();
    ctx.restore();
  }
  const legLen = 26 * (1 - crouch * 0.45);
  const hipY = -legLen - 2 + bob;
  ctx.translate(0, hipY);
  ctx.rotate(pose.lean ?? 0);
  const shoulderY = -26 + crouch * 4;
  const hx = 3;
  const hy = shoulderY - 20;
  const back = !!pose.back;
  const snuggie = look.snuggie;

  if (pose.prop === 'special' && look.prop === 'broom') drawBroom(ctx, 0, 6);
  if (!back) drawHairBack(ctx, look, hx, hy);
  // Back arm and leg.
  const sleeve = look.snuggie ?? look.jacket ?? (look.shirtDetail === 'tank' ? look.skin : look.shirt);
  const armBackEnd = limb(ctx, -7, shoulderY + 4, 20, pose.armBack ?? 0.25, 7, shade(sleeve, -0.25));
  circle(ctx, armBackEnd[0], armBackEnd[1], 4);
  fillStroke(ctx, shade(look.skin, -0.15), '#111', 1.5);
  const legColor = look.shorts ? look.skin : look.pants;
  const footBack = limb(ctx, -4, 0, legLen, pose.legBack ?? 0, 9, shade(legColor, -0.2));
  ellipse(ctx, footBack[0] + 3, footBack[1] + 1, 7, 4);
  fillStroke(ctx, shade(look.shoes2 ?? look.shoes, -0.2), '#111', 1.5);
  const footFront = limb(ctx, 4, 0, legLen, pose.legFront ?? 0, 9, legColor);
  ellipse(ctx, footFront[0] + 3, footFront[1] + 1, 7, 4);
  fillStroke(ctx, look.shoes, '#111', 1.5);
  if (look.shorts) {
    roundRectPath(ctx, -9, -3, 18, 11, 3);
    fillStroke(ctx, look.pants);
  }
  if (look.pantsStripe && !look.shorts) {
    ctx.strokeStyle = look.pantsStripe;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.lineTo(footFront[0], footFront[1] - 4);
    ctx.stroke();
  }

  // Torso.
  if (snuggie) {
    ctx.beginPath();
    ctx.moveTo(-12, shoulderY - 2);
    ctx.lineTo(12, shoulderY - 2);
    ctx.lineTo(18, 14);
    ctx.lineTo(-18, 14);
    ctx.closePath();
    fillStroke(ctx, snuggie);
    ctx.strokeStyle = shade(snuggie, 0.25);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, shoulderY + 6);
    ctx.lineTo(-9, 12);
    ctx.moveTo(6, shoulderY + 6);
    ctx.lineTo(9, 12);
    ctx.stroke();
  } else {
    roundRectPath(ctx, -12, shoulderY - 2, 24, -shoulderY + 4, 7);
    fillStroke(ctx, back ? shade(look.shirt, -0.15) : look.shirt);
    if (!back) drawShirtDetail(ctx, look, shoulderY);
    if (look.jacket) {
      ctx.fillStyle = look.jacket;
      ctx.fillRect(-12, shoulderY - 1, 7, 16);
      ctx.fillRect(6, shoulderY - 1, 6, 16);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-12, shoulderY - 1, 7, 16);
      ctx.strokeRect(6, shoulderY - 1, 6, 16);
    }
    if (look.sash) {
      ctx.strokeStyle = look.sash;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-10, shoulderY + 2);
      ctx.lineTo(10, -2);
      ctx.stroke();
    }
    if (look.belt) {
      ctx.fillStyle = look.belt;
      ctx.fillRect(-12, -4, 24, 4);
      roundRectPath(ctx, 5, -4, 7, 7, 2);
      fillStroke(ctx, shade(look.belt, -0.2), '#111', 1);
    }
  }

  // Head.
  circle(ctx, hx, hy, HEAD_R);
  fillStroke(ctx, look.skin);
  if (!back) drawFace(ctx, look, hx, hy, pose);
  drawHairFront(ctx, look, hx, hy, back);
  if (look.hat) drawHat(ctx, look.hat, hx, hy);

  // Front arm, accessories and prop.
  const armFrontAngle = pose.armFront ?? -0.2;
  const [hxEnd, hyEnd] = limb(ctx, 7, shoulderY + 4, 20, armFrontAngle, 7, sleeve);
  if (look.shirtDetail === 'tank' && !snuggie) {
    ctx.fillStyle = look.shirt;
    ctx.fillRect(4, shoulderY - 1, 6, 4);
  }
  const fx = 7 + Math.sin(armFrontAngle) * 13;
  const fy = shoulderY + 4 + Math.cos(armFrontAngle) * 13;
  if (look.wraps) bandAt(ctx, fx, fy, look.wraps);
  if (look.bracers) bandAt(ctx, (fx + hxEnd) / 2, (fy + hyEnd) / 2, look.bracers);
  if (look.cables) {
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(
        fx + (hxEnd - fx) * (i / 3),
        fy + (hyEnd - fy) * (i / 3),
        5,
        2.5,
        armFrontAngle,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#facc15';
    ctx.fillRect(hxEnd - 1, hyEnd + 3, 3, 4);
  }
  circle(ctx, hxEnd, hyEnd, 4.5);
  fillStroke(ctx, look.skin, '#111', 1.5);
  if (look.mug) drawMug(ctx, hxEnd + 2, hyEnd);
  if (pose.prop && pose.prop !== 'none') drawProp(ctx, look, hxEnd, hyEnd, pose.prop, armFrontAngle > 2);
  if (pose.throwItem) paintItemFrame(ctx, pose.throwItem, hxEnd + 6, hyEnd - 4, 0.14);
  ctx.restore();
}

function bandAt(ctx: Ctx2D, x: number, y: number, color: string): void {
  circle(ctx, x, y, 4.2);
  fillStroke(ctx, color, '#111', 1.2);
}

function drawShirtDetail(ctx: Ctx2D, look: Look, shoulderY: number): void {
  const midY = shoulderY / 2;
  switch (look.shirtDetail) {
    case 'stars':
      ctx.fillStyle = '#fef9c3';
      for (const [x, y] of [
        [-5, shoulderY + 7],
        [4, shoulderY + 12],
        [-3, shoulderY + 18],
        [6, shoulderY + 4],
      ]) {
        starPath(ctx, x, y, 2.4);
        ctx.fill();
      }
      break;
    case 'd20':
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        ctx.lineTo(1 + Math.cos(a) * 7, midY + Math.sin(a) * 7);
      }
      ctx.closePath();
      fillStroke(ctx, '#f0fdfa', '#134e4a', 1.5);
      ctx.fillStyle = '#134e4a';
      ctx.font = 'bold 7px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('20', 1, midY + 0.5);
      break;
    case 'graphic':
      circle(ctx, 1, midY, 6);
      fillStroke(ctx, shade(look.shirt, 0.4), '#111', 1);
      break;
    case 'layers':
      ['#0d9488', '#facc15', '#dc2626'].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(-11, -9 + i * 3, 22, 3);
      });
      break;
    case 'floral':
      for (const [x, y, c] of [
        [-6, shoulderY + 6, '#7c2d12'],
        [4, shoulderY + 10, '#fde68a'],
        [-2, shoulderY + 17, '#7c2d12'],
        [6, shoulderY + 20, '#fde68a'],
        [-7, shoulderY + 20, '#fde68a'],
      ] as const) {
        circle(ctx, x, y, 2.2);
        ctx.fillStyle = c;
        ctx.fill();
      }
      break;
    case 'polo':
      ctx.beginPath();
      ctx.moveTo(-6, shoulderY - 1);
      ctx.lineTo(0, shoulderY + 5);
      ctx.lineTo(6, shoulderY - 1);
      ctx.closePath();
      fillStroke(ctx, shade(look.shirt, 0.35), '#111', 1);
      break;
    case 'tank':
      ctx.fillStyle = look.skin;
      ctx.fillRect(-12, shoulderY - 2, 5, 4);
      ctx.fillRect(7, shoulderY - 2, 5, 4);
      break;
    default:
      break;
  }
}

// ------------------------------------------------------------------------------------------------
// Frames
// ------------------------------------------------------------------------------------------------

export function heroPose(frame: HeroFrame): Pose {
  switch (frame) {
    case 'idle_1':
      return { armFront: -0.15, armBack: 0.15 };
    case 'idle_2':
      return { bob: 1.5, armFront: -0.1, armBack: 0.1, crouch: 0.05 };
    case 'run_1':
      return { lean: 0.12, legFront: 0.7, legBack: -0.6, armFront: -0.8, armBack: 0.8 };
    case 'run_2':
      return { lean: 0.12, bob: -2, legFront: 0.1, legBack: 0.1, armFront: 0, armBack: 0 };
    case 'run_3':
      return { lean: 0.12, legFront: -0.6, legBack: 0.7, armFront: 0.8, armBack: -0.8 };
    case 'skid':
      return { lean: -0.25, legFront: 0.8, legBack: -0.2, armFront: 1.6, armBack: 2.2, mouth: 'o' };
    case 'duck':
      return { crouch: 1, armFront: 0.6, armBack: 0.4, eyes: 'open' };
    case 'jump_up':
      return { legFront: 0.9, legBack: -0.2, armFront: 2.8, armBack: 0.6, mouth: 'open' };
    case 'fall_down':
      return { legFront: 0.3, legBack: -0.3, armFront: 1.9, armBack: 2.1, mouth: 'o' };
    case 'spin_1':
      return { legFront: 0.5, legBack: -0.5, armFront: 1.57, armBack: 1.57, eyes: 'closed', mouth: 'grin' };
    case 'spin_2':
      return { legFront: -0.5, legBack: 0.5, armFront: 1.57, armBack: 1.57, back: true };
    case 'fire_throw':
      return {
        lean: 0.1,
        legFront: 0.4,
        legBack: -0.3,
        armFront: 1.7,
        armBack: -0.4,
        mouth: 'open',
        prop: 'throw',
      };
    case 'hurt':
      return { lean: -0.3, armFront: 2.4, armBack: 2.6, eyes: 'wince', mouth: 'o' };
    case 'ko':
      return { rot: -Math.PI / 2, armFront: 2.6, armBack: 2.4, eyes: 'x', mouth: 'o' };
    case 'victory':
      return { armFront: 3, armBack: 0.3, eyes: 'closed', mouth: 'grin', prop: 'special', bob: -4 };
    case 'portrait':
      return {};
  }
}

export function bossPose(frame: BossFrame): Pose {
  const boss = true;
  switch (frame) {
    case 'idle_1':
      return { boss, armFront: -0.1, prop: 'hold' };
    case 'idle_2':
      return { boss, bob: 2, crouch: 0.08, armFront: -0.05, prop: 'hold' };
    case 'move_1':
      return { boss, lean: 0.1, legFront: 0.6, legBack: -0.5, armFront: -0.6, armBack: 0.6, prop: 'hold' };
    case 'move_2':
      return { boss, lean: 0.1, legFront: -0.5, legBack: 0.6, armFront: 0.6, armBack: -0.6, prop: 'hold' };
    case 'jump_up':
      return { boss, legFront: 0.9, legBack: -0.2, armFront: 2.8, armBack: 2.4, mouth: 'open' };
    case 'fall_down':
      return { boss, legFront: 0.3, legBack: -0.3, armFront: 2, armBack: 2.2 };
    case 'telegraph_1':
      return { boss, crouch: 0.25, lean: -0.15, armFront: 2.6, armBack: -0.3, mouth: 'flat', prop: 'hold' };
    case 'telegraph_2':
      return { boss, crouch: 0.3, lean: -0.2, armFront: 2.9, armBack: -0.4, mouth: 'flat', prop: 'special' };
    case 'attack_1':
      return {
        boss,
        lean: 0.2,
        legFront: 0.5,
        legBack: -0.4,
        armFront: 1.6,
        armBack: -0.5,
        mouth: 'open',
        prop: 'throw',
      };
    case 'attack_2':
      return {
        boss,
        lean: 0.25,
        legFront: 0.6,
        legBack: -0.5,
        armFront: 1.3,
        armBack: -0.6,
        mouth: 'roar',
        prop: 'throw',
      };
    case 'special_pose':
      return { boss, armFront: 2.4, armBack: 0.5, mouth: 'grin', eyes: 'wink', prop: 'special' };
    case 'hurt_recoil':
      return { boss, lean: -0.35, armFront: 2.4, armBack: 2.7, eyes: 'wince', mouth: 'open' };
    case 'invuln_shell':
      return { boss, crouch: 1, armFront: 0.9, armBack: 0.9, eyes: 'closed', mouth: 'flat', prop: 'hold' };
    case 'rage_roar':
      return { boss, crouch: 0.15, armFront: 2.9, armBack: 2.9, mouth: 'roar' };
    case 'defeated':
      return { boss, rot: -Math.PI / 2, armFront: 2.6, armBack: 2.3, eyes: 'x', mouth: 'o' };
    case 'portrait':
      return { boss };
  }
}

function drawPortrait(ctx: Ctx2D, look: Look, boss: boolean): void {
  ctx.save();
  ctx.translate(FOOT_X - 6, FOOT_Y + 40);
  ctx.scale(1.9, 1.9);
  drawFigure(ctx, look, { boss, mouth: look.scowl ? 'frown' : 'grin', prop: 'none' }, 0, 0, 1);
  ctx.restore();
}

/** AStephanie tucks into her Snuggie like a shell; everyone else curls behind their prop or a glow. */
function drawShell(ctx: Ctx2D, id: CharacterId, look: Look): void {
  if (id === 'astephanie') {
    ellipse(ctx, FOOT_X, FOOT_Y - 26, 34, 27);
    fillStroke(ctx, look.snuggie ?? '#7e22ce', '#111', 2.5);
    ctx.strokeStyle = shade(look.snuggie ?? '#7e22ce', 0.3);
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(FOOT_X + i * 14, FOOT_Y - 50);
      ctx.quadraticCurveTo(FOOT_X + i * 18, FOOT_Y - 26, FOOT_X + i * 14, FOOT_Y - 2);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      circle(ctx, FOOT_X - 8 + i * 6, FOOT_Y - 52, 6);
      fillStroke(ctx, look.hair, '#111', 1.5);
    }
    return;
  }
  drawFigure(ctx, look, bossPose('invuln_shell'));
  if (id === 'mariana') {
    drawProp(ctx, look, FOOT_X + 6, FOOT_Y - 20, 'special', false);
    return;
  }
  ctx.save();
  ctx.globalAlpha = 0.35;
  ellipse(ctx, FOOT_X, FOOT_Y - 30, 40, 36);
  ctx.fillStyle = CHARACTERS[id].color;
  ctx.fill();
  ctx.restore();
  ellipse(ctx, FOOT_X, FOOT_Y - 30, 40, 36);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function paintCell(ctx: Ctx2D, index: number, draw: () => void): void {
  ctx.save();
  ctx.translate((index % GRID) * CELL, Math.floor(index / GRID) * CELL);
  ctx.beginPath();
  ctx.rect(0, 0, CELL, CELL);
  ctx.clip();
  draw();
  ctx.restore();
}

const THROW_ITEMS: Record<CharacterId, ItemFrame> = {
  didigo: 'proj_bolt',
  bia: 'proj_soccer',
  marcelo: 'proj_d20',
  kavis: 'proj_note',
  drica: 'proj_star',
  mariana: 'proj_splash',
  astephanie: 'proj_card',
  maris: 'proj_ring',
  flaviane: 'proj_mug',
  kafladidristemarmaris: 'proj_chaos',
};

export function paintHeroSheet(ctx: Ctx2D, id: CharacterId): void {
  const look = LOOKS[id];
  ctx.clearRect(0, 0, SHEET_SIZE, SHEET_SIZE);
  HERO_FRAMES.forEach((frame, i) => {
    paintCell(ctx, i, () => {
      if (frame === 'portrait') drawPortrait(ctx, look, false);
      else {
        const pose = heroPose(frame);
        if (frame === 'fire_throw') {
          pose.prop = 'none';
          pose.throwItem = THROW_ITEMS[id];
        }
        drawFigure(ctx, look, pose);
      }
    });
  });
}

export function paintBossSheet(ctx: Ctx2D, id: CharacterId): void {
  const look = LOOKS[id];
  ctx.clearRect(0, 0, SHEET_SIZE, SHEET_SIZE);
  BOSS_FRAMES.forEach((frame, i) => {
    paintCell(ctx, i, () => {
      if (frame === 'portrait') drawPortrait(ctx, look, true);
      else if (frame === 'invuln_shell') drawShell(ctx, id, look);
      else drawFigure(ctx, look, bossPose(frame));
    });
  });
}

// ------------------------------------------------------------------------------------------------
// Items & FX
// ------------------------------------------------------------------------------------------------

/** Draws one items/FX frame centred at (x, y), designed at 128 px and scaled by `s`. */
export function paintItemFrame(ctx: Ctx2D, frame: ItemFrame, x: number, y: number, s = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  const lw = 4;
  switch (frame) {
    case 'yakult':
      roundRectPath(ctx, -18, -26, 36, 56, 14);
      fillStroke(ctx, '#f8fafc', '#111', lw);
      roundRectPath(ctx, -14, -38, 28, 14, 4);
      fillStroke(ctx, '#dc2626', '#111', lw);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-16, -2, 32, 10);
      break;
    case 'pacoquinha':
      ctx.save();
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 24;
      circle(ctx, 0, 0, 40);
      ctx.fillStyle = 'rgba(250,204,21,0.35)';
      ctx.fill();
      ctx.restore();
      roundRectPath(ctx, -24, -18, 48, 40, 8);
      fillStroke(ctx, '#c08a4a', '#111', lw);
      ellipse(ctx, 0, -18, 24, 8);
      fillStroke(ctx, '#d9a766', '#111', lw);
      ctx.fillStyle = '#9a6a33';
      for (const [dx, dy] of [
        [-10, 2],
        [8, 8],
        [0, 14],
        [12, -4],
      ]) {
        circle(ctx, dx, dy, 2.5);
        ctx.fill();
      }
      break;
    case 'q_block_1':
    case 'q_block_2': {
      const bright = frame === 'q_block_2';
      roundRectPath(ctx, -40, -40, 80, 80, 8);
      fillStroke(ctx, bright ? '#fde047' : '#f59e0b', '#111', 5);
      ctx.fillStyle = bright ? '#fef9c3' : '#fcd34d';
      for (const [dx, dy] of [
        [-30, -30],
        [30, -30],
        [-30, 30],
        [30, 30],
      ]) {
        circle(ctx, dx, dy, 4);
        ctx.fill();
      }
      ctx.fillStyle = '#7c2d12';
      ctx.font = 'bold 60px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 2, 4);
      ctx.fillStyle = '#fff';
      ctx.fillText('?', 0, 2);
      break;
    }
    case 'proj_bolt':
      ctx.beginPath();
      ctx.moveTo(-30, -10);
      ctx.lineTo(4, -16);
      ctx.lineTo(-2, -4);
      ctx.lineTo(32, -8);
      ctx.lineTo(-4, 16);
      ctx.lineTo(2, 2);
      ctx.lineTo(-30, 8);
      ctx.closePath();
      fillStroke(ctx, '#facc15', '#1e3a8a', lw);
      break;
    case 'proj_soccer':
      circle(ctx, 0, 0, 30);
      fillStroke(ctx, '#f8fafc', '#111', lw);
      ctx.fillStyle = '#111';
      starPath(ctx, 0, 0, 11, 5, 0.75);
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        circle(ctx, Math.cos(a) * 24, Math.sin(a) * 24, 6);
        ctx.fill();
      }
      break;
    case 'proj_d20':
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32);
      }
      ctx.closePath();
      fillStroke(ctx, '#14b8a6', '#111', lw);
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(-20, 12);
      ctx.lineTo(20, 12);
      ctx.closePath();
      ctx.strokeStyle = '#134e4a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#f0fdfa';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('20', 0, 0);
      break;
    case 'proj_note':
      ellipse(ctx, -10, 16, 13, 10, -0.4);
      fillStroke(ctx, '#10b981', '#111', lw);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(0, -28, 6, 44);
      ctx.strokeRect(0, -28, 6, 44);
      ctx.beginPath();
      ctx.moveTo(6, -28);
      ctx.quadraticCurveTo(26, -18, 20, 0);
      ctx.quadraticCurveTo(18, -12, 6, -14);
      ctx.closePath();
      fillStroke(ctx, '#10b981', '#111', 3);
      break;
    case 'brigadeiro':
      // Gold paper cup, chocolate ball, sprinkles.
      ctx.beginPath();
      ctx.moveTo(-26, 4);
      ctx.lineTo(26, 4);
      ctx.lineTo(18, 30);
      ctx.lineTo(-18, 30);
      ctx.closePath();
      fillStroke(ctx, '#eab308', '#713f12', lw);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 9, 6);
        ctx.lineTo(i * 6.5, 28);
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      circle(ctx, 0, -6, 24);
      fillStroke(ctx, '#4a2511', '#1c0a03', lw);
      ctx.fillStyle = '#2a1208';
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4;
        const r = 6 + ((i * 7) % 15);
        ctx.save();
        ctx.translate(Math.cos(a) * r, -6 + Math.sin(a) * r);
        ctx.rotate(a * 1.7);
        ctx.fillRect(-3, -1, 6, 2.2);
        ctx.restore();
      }
      break;
    case 'proj_mug':
      // Flaviane's white ceramic mug with the navy rim, still steaming.
      ctx.beginPath();
      ctx.arc(22, 2, 11, -Math.PI / 2, Math.PI / 2);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 11;
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 5;
      ctx.stroke();
      roundRectPath(ctx, -22, -18, 44, 46, 6);
      fillStroke(ctx, '#f8fafc', '#111', lw);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-20, -16, 40, 8);
      heartPath(ctx, 0, 8, 7);
      ctx.fillStyle = '#eab308';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const dx of [-9, 3]) {
        ctx.beginPath();
        ctx.moveTo(dx, -24);
        ctx.quadraticCurveTo(dx - 6, -32, dx + 1, -40);
        ctx.stroke();
      }
      break;
    case 'proj_chaos': {
      // Kafladidristemarmaris' Chaos Shot: a swirl of every friend's colour.
      const colors = [
        '#1e3a8a',
        '#2563eb',
        '#0d9488',
        '#10b981',
        '#f97316',
        '#38bdf8',
        '#9333ea',
        '#ef4444',
        '#eab308',
      ];
      circle(ctx, 0, 0, 28);
      fillStroke(ctx, '#1f1033', '#111', lw);
      colors.forEach((c, i) => {
        const a = (i / colors.length) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(
          Math.cos(a + 0.9) * 22,
          Math.sin(a + 0.9) * 22,
          Math.cos(a) * 26,
          Math.sin(a) * 26,
        );
        ctx.strokeStyle = c;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.stroke();
      });
      circle(ctx, 0, 0, 6);
      ctx.fillStyle = '#fff';
      ctx.fill();
      break;
    }
    case 'coin':
      ellipse(ctx, 0, 0, 20, 28);
      fillStroke(ctx, '#facc15', '#a16207', lw);
      ellipse(ctx, 0, 0, 11, 18);
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 3;
      ctx.stroke();
      break;
    case 'sparkle':
      starPath(ctx, 0, 0, 30, 4, 0.28);
      fillStroke(ctx, '#fef9c3', '#eab308', 3);
      circle(ctx, 0, 0, 5);
      ctx.fillStyle = '#fff';
      ctx.fill();
      break;
    case 'espresso':
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.quadraticCurveTo(30, 16, 0, 27);
      ctx.quadraticCurveTo(-30, 16, 0, -32);
      fillStroke(ctx, '#78350f', '#1c0a03', lw);
      ellipse(ctx, -7, 6, 5, 9, -0.3);
      ctx.fillStyle = '#d6a77a';
      ctx.fill();
      break;
    case 'slime':
      ellipse(ctx, 0, 6, 32, 24);
      fillStroke(ctx, '#84cc16', '#365314', lw);
      ellipse(ctx, -12, -2, 6, 4, -0.4);
      ctx.fillStyle = '#d9f99d';
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.fillRect(-10, 2, 5, 6);
      ctx.fillRect(6, 2, 5, 6);
      break;
    case 'arrow':
      // Points right; the renderer turns it along its flight.
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(24, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(18, -12);
      ctx.lineTo(18, 12);
      ctx.closePath();
      fillStroke(ctx, '#d1d5db', '#111', 3);
      for (const dy of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-40, 0);
        ctx.lineTo(-30, dy * 12);
        ctx.lineTo(-22, dy * 12);
        ctx.lineTo(-30, 0);
        ctx.closePath();
        fillStroke(ctx, '#ef4444', '#111', 2);
      }
      break;
    case 'potion':
      circle(ctx, 0, 6, 26);
      fillStroke(ctx, '#a855f7', '#3b0764', lw);
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(-8, -30, 16, 12);
      ctx.strokeRect(-8, -30, 16, 12);
      ellipse(ctx, -9, -2, 5, 8, -0.5);
      ctx.fillStyle = '#e9d5ff';
      ctx.fill();
      break;
    case 'pumpkin':
      for (const [dx, rx] of [
        [-14, 16],
        [14, 16],
        [0, 18],
      ]) {
        ellipse(ctx, dx, 4, rx, 24);
        fillStroke(ctx, '#f97316', '#7c2d12', 3);
      }
      ctx.fillStyle = '#15803d';
      ctx.fillRect(-3, -28, 6, 10);
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.moveTo(-13, -2);
      ctx.lineTo(-6, -2);
      ctx.lineTo(-9.5, -9);
      ctx.moveTo(6, -2);
      ctx.lineTo(13, -2);
      ctx.lineTo(9.5, -9);
      ctx.fill();
      ctx.fillRect(-10, 10, 20, 4);
      break;
    case 'coconut':
      circle(ctx, 0, 0, 27);
      fillStroke(ctx, '#78350f', '#1c0a03', lw);
      ctx.fillStyle = '#1c0a03';
      for (const [dx, dy] of [
        [-8, -8],
        [8, -8],
        [0, 4],
      ]) {
        circle(ctx, dx, dy, 3.5);
        ctx.fill();
      }
      break;
    case 'beach_ball': {
      const colors = ['#ef4444', '#f8fafc', '#3b82f6', '#f8fafc', '#facc15', '#f8fafc'];
      colors.forEach((c, i) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 28, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
      });
      circle(ctx, 0, 0, 28);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = lw;
      ctx.stroke();
      break;
    }
    case 'stability_ball':
      circle(ctx, 0, 0, 28);
      fillStroke(ctx, '#ef4444', '#7f1d1d', lw);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(-6, -6, 16, Math.PI, Math.PI * 1.5);
      ctx.stroke();
      break;
    case 'umbrella':
      ctx.beginPath();
      ctx.arc(0, 0, 30, Math.PI, 0);
      ctx.closePath();
      fillStroke(ctx, '#111', '#404040', 3);
      ctx.strokeStyle = '#525252';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 30);
      ctx.arc(-6, 30, 6, 0, Math.PI);
      ctx.stroke();
      break;
    case 'plushie':
      circle(ctx, -18, -20, 10);
      fillStroke(ctx, '#f9a8d4', '#831843', 3);
      circle(ctx, 18, -20, 10);
      fillStroke(ctx, '#f9a8d4', '#831843', 3);
      circle(ctx, 0, 2, 26);
      fillStroke(ctx, '#f9a8d4', '#831843', lw);
      ctx.fillStyle = '#111';
      ctx.fillRect(-10, -4, 5, 5);
      ctx.fillRect(6, -4, 5, 5);
      ellipse(ctx, 0, 10, 5, 3);
      ctx.fill();
      break;
    case 'mimic':
    case 'coin_box':
    case 'plushie_box': {
      const fill = frame === 'mimic' ? '#92400e' : frame === 'coin_box' ? '#facc15' : '#f472b6';
      roundRectPath(ctx, -26, -26, 52, 52, 5);
      fillStroke(ctx, fill, '#111', lw);
      ctx.fillStyle = frame === 'mimic' ? '#fde047' : '#fff';
      ctx.fillRect(-26, -3, 52, 6);
      if (frame === 'mimic') {
        ctx.fillStyle = '#fff';
        for (let i = -3; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 8 + 1, 3);
          ctx.lineTo(i * 8 + 5, 12);
          ctx.lineTo(i * 8 + 9, 3);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#111';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, -14);
      }
      break;
    }
    case 'soundwave':
      // Faces right; the renderer mirrors it for waves moving left.
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 1 - i * 0.25;
        ctx.beginPath();
        ctx.arc(-i * 12, 0, 28 - i * 6, -0.9, 0.9);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    case 'chorus':
      circle(ctx, 0, 0, 30);
      ctx.fillStyle = 'rgba(52,211,153,0.35)';
      ctx.fill();
      circle(ctx, 0, 0, 20);
      ctx.fillStyle = '#a7f3d0';
      ctx.fill();
      ctx.fillStyle = '#047857';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♪', 0, 1);
      break;
    case 'shockwave':
      // The wave's base sits 27 px below the centre, like a hazard of radius 27 rolling on the floor.
      ctx.beginPath();
      ctx.moveTo(-27, 27);
      ctx.quadraticCurveTo(0, -43, 27, 27);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fill();
      break;
    case 'clown_car_cape':
    case 'clown_car_1':
    case 'clown_car_2':
      paintClownCar(ctx, frame);
      break;
    case 'proj_star':
      starPath(ctx, 0, 0, 32);
      fillStroke(ctx, '#fb923c', '#7c2d12', lw);
      circle(ctx, -8, -4, 3);
      ctx.fillStyle = '#111';
      ctx.fill();
      circle(ctx, 8, -4, 3);
      ctx.fill();
      break;
    case 'proj_splash':
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.quadraticCurveTo(28, 6, 0, 28);
      ctx.quadraticCurveTo(-28, 6, 0, -32);
      fillStroke(ctx, '#38bdf8', '#0c4a6e', lw);
      ellipse(ctx, -6, 4, 5, 9, -0.3);
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      break;
    case 'proj_card':
      roundRectPath(ctx, -20, -28, 40, 56, 6);
      fillStroke(ctx, '#a855f7', '#111', lw);
      roundRectPath(ctx, -13, -20, 26, 40, 4);
      fillStroke(ctx, '#fde047', '#7e22ce', 2);
      starPath(ctx, 0, 0, 9);
      ctx.fillStyle = '#7e22ce';
      ctx.fill();
      break;
    case 'proj_ring':
      circle(ctx, 0, 0, 28);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 16;
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 10;
      ctx.stroke();
      break;
    case 'proj_heart':
      heartPath(ctx, 0, 0, 28);
      fillStroke(ctx, '#f472b6', '#831843', lw);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-8, -8, 6, Math.PI, Math.PI * 1.5);
      ctx.stroke();
      break;
    case 'glowing_axe':
      ctx.save();
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#7c4a21';
      ctx.fillRect(-4, -40, 8, 80);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      ctx.strokeRect(-4, -40, 8, 80);
      ctx.beginPath();
      ctx.moveTo(4, -36);
      ctx.quadraticCurveTo(40, -30, 36, 0);
      ctx.quadraticCurveTo(24, -10, 4, -8);
      ctx.closePath();
      fillStroke(ctx, '#e5e7eb', '#111', lw);
      ctx.restore();
      break;
    case 'anger_vein':
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.quadraticCurveTo(
          Math.cos(a + 0.5) * 18,
          Math.sin(a + 0.5) * 18,
          Math.cos(a) * 26,
          Math.sin(a) * 26,
        );
        ctx.stroke();
      }
      break;
    case 'fx_spark': {
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.55, 'rgba(255,255,255,0.9)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      circle(ctx, 0, 0, 30);
      ctx.fill();
      break;
    }
    case 'fx_star':
      starPath(ctx, 0, 0, 40);
      fillStroke(ctx, '#ffffff', '#cbd5e1', 3);
      break;
    case 'fx_shard':
      ctx.beginPath();
      ctx.moveTo(-40, -6);
      ctx.lineTo(30, -14);
      ctx.lineTo(42, 4);
      ctx.lineTo(-28, 14);
      ctx.closePath();
      fillStroke(ctx, '#ffffff', '#cbd5e1', 3);
      break;
    case 'fx_ring':
      circle(ctx, 0, 0, 48);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.stroke();
      break;
    case 'fx_twinkle':
      starPath(ctx, 0, 0, 44, 4, 0.3);
      ctx.fillStyle = '#fef9c3';
      ctx.fill();
      starPath(ctx, 0, 0, 22, 4, 0.3);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      break;
    case 'fx_crit':
    case 'fx_bonus':
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#111';
      ctx.strokeText(frame === 'fx_crit' ? 'CRIT!' : '+500', 0, 0);
      ctx.fillStyle = frame === 'fx_crit' ? '#facc15' : '#fde047';
      ctx.fillText(frame === 'fx_crit' ? 'CRIT!' : '+500', 0, 0);
      break;
    case 'steam_puff':
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.strokeStyle = 'rgba(148,163,184,0.8)';
      ctx.lineWidth = 3;
      for (const [dx, dy, r] of [
        [-14, 6, 16],
        [10, 8, 14],
        [0, -8, 18],
      ]) {
        circle(ctx, dx, dy, r);
        ctx.fill();
        ctx.stroke();
      }
      break;
  }
  ctx.restore();
}

/** Scale of the clown car cells: its 76 x 58 px world drawing fills the 128 px cell. */
export const CLOWN_CAR_SCALE = 1.55;

/** Phase 4's flying Franken-Clown-Car, centred in its cell (the renderer offsets it by the same amount). */
function paintClownCar(ctx: Ctx2D, frame: 'clown_car_cape' | 'clown_car_1' | 'clown_car_2'): void {
  ctx.scale(CLOWN_CAR_SCALE, CLOWN_CAR_SCALE);
  ctx.translate(2, -7);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#111';
  if (frame === 'clown_car_cape') {
    ctx.fillStyle = '#7e22ce';
    ctx.beginPath();
    ctx.moveTo(-18, -22);
    ctx.quadraticCurveTo(-40, -10, -34, 6);
    ctx.lineTo(-16, 0);
    ctx.closePath();
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(-30, -12);
  ctx.quadraticCurveTo(0, -4, 30, -12);
  ctx.quadraticCurveTo(32, 14, 0, 16);
  ctx.quadraticCurveTo(-32, 14, -30, -12);
  ctx.closePath();
  fillStroke(ctx, '#e5e7eb', '#111', 1.5);
  const stripes = ['#1e3a8a', '#2563eb', '#0d9488', '#10b981', '#f97316', '#9333ea', '#ef4444', '#eab308'];
  stripes.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(-24 + i * 6, 2, 5, 3);
  });
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(26, -4, 9, 11);
  ctx.strokeRect(26, -4, 9, 11);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(26, -4, 9, 2);
  circle(ctx, 0, 20, 7);
  fillStroke(ctx, '#ef4444', '#111', 1.5);
  ctx.fillStyle = frame === 'clown_car_1' ? '#f97316' : '#facc15';
  ctx.beginPath();
  ctx.moveTo(-4, 26);
  ctx.lineTo(0, frame === 'clown_car_1' ? 36 : 40);
  ctx.lineTo(4, 26);
  ctx.closePath();
  ctx.fill();
}

export function paintItemSheet(ctx: Ctx2D): void {
  const { width, height } = sheetSize('items');
  ctx.clearRect(0, 0, width, height);
  ITEM_FRAMES.forEach((frame, i) => {
    paintCell(ctx, i, () => paintItemFrame(ctx, frame, CELL / 2, CELL / 2, 1));
  });
}

// ------------------------------------------------------------------------------------------------
// Templates
// ------------------------------------------------------------------------------------------------

/**
 * A labelled #FF00FF guide sheet: grid, frame names, the red guide line (feet for heroes and bosses, the
 * walkable surface for floating platforms) and a faint procedural sample. `paintSample` supplies the props
 * sample, which lives outside this module.
 */
export function paintTemplate(
  ctx: Ctx2D,
  kind: SheetKind,
  sampleId: CharacterId = 'didigo',
  paintSample?: (ctx: Ctx2D) => void,
): void {
  const layout = SHEET_LAYOUTS[kind];
  const { width, height } = sheetSize(kind);
  ctx.fillStyle = '#ff00ff';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalAlpha = 0.35;
  if (kind === 'hero') paintHeroSheetOver(ctx, sampleId);
  else if (kind === 'boss') paintBossSheetOver(ctx, sampleId);
  else if (paintSample) paintSample(ctx);
  else
    ITEM_FRAMES.forEach((frame, i) => {
      paintCell(ctx, i, () => paintItemFrame(ctx, frame, CELL / 2, CELL / 2, 1));
    });
  ctx.restore();
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  layout.frames.forEach((name, i) => {
    const x = (i % GRID) * CELL;
    const y = Math.floor(i / GRID) * CELL;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
    const guideY = kind === 'hero' || kind === 'boss' ? FOOT_Y : propGuideY(name);
    if (guideY !== null) {
      ctx.strokeStyle = '#ff0000';
      ctx.beginPath();
      ctx.moveTo(x + 4, y + guideY + 0.5);
      ctx.lineTo(x + CELL - 4, y + guideY + 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#000000';
    ctx.fillText(name, x + 5, y + 5);
  });
}

/** Floating platforms stand on the line a quarter of the way down; other props fill their whole cell. */
function propGuideY(frame: string): number | null {
  if (frame.startsWith('zone_') || ['crate', 'goal', 'speaker', 'stack'].includes(frame)) return null;
  return (SHEET_LAYOUTS.props.frames as readonly string[]).includes(frame) ? CELL * 0.25 : null;
}

function paintHeroSheetOver(ctx: Ctx2D, id: CharacterId): void {
  const look = LOOKS[id];
  HERO_FRAMES.forEach((frame, i) => {
    paintCell(ctx, i, () => {
      if (frame === 'portrait') drawPortrait(ctx, look, false);
      else drawFigure(ctx, look, heroPose(frame));
    });
  });
}

function paintBossSheetOver(ctx: Ctx2D, id: CharacterId): void {
  const look = LOOKS[id];
  BOSS_FRAMES.forEach((frame, i) => {
    paintCell(ctx, i, () => {
      if (frame === 'portrait') drawPortrait(ctx, look, true);
      else drawFigure(ctx, look, bossPose(frame));
    });
  });
}
