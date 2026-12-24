import { bossBox } from '../engine/boss';
import { activeHitbox, hurtbox, isGrounded } from '../engine/combat';
import { BOSS_DRAW_SIZE, FLOOR_Y, PUSH_HALF_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { FRAME, getMove } from '../engine/moves';
import type { BossState, Box, FighterState, MatchState, MoveDefinition, Projectile } from '../engine/types';
import { bossExpression } from './bossExpression';
import { CELL, FOOT_X, FOOT_Y } from './mockMannequin';
import type { SpriteBank } from './spriteLoader';
import { drawShadow, drawStage } from './stageRenderer';
import type { Vfx } from './vfx';

type Ctx = CanvasRenderingContext2D;

export interface RenderOptions {
  showHitboxes: boolean;
  /** P2 uses the alternate palette (mirror match). */
  mirror: boolean;
}

/** Picks the sprite cell and an optional tilt for the fighter's current state. */
export function spriteFrameFor(f: FighterState, frame: number): { index: number; tilt: number } {
  switch (f.action) {
    case 'idle':
      return { index: Math.floor(frame / 22) % 2 === 0 ? FRAME.idleA : FRAME.idleB, tilt: 0 };
    case 'walk_f':
    case 'walk_b':
      return { index: Math.floor(f.actionFrame / 10) % 2 === 0 ? FRAME.walkA : FRAME.walkB, tilt: 0 };
    case 'run':
      return { index: Math.floor(f.actionFrame / 6) % 2 === 0 ? FRAME.run : FRAME.walkB, tilt: 0 };
    case 'crouch':
    case 'wakeup':
      return { index: FRAME.crouch, tilt: 0 };
    case 'jump':
      return { index: FRAME.jump, tilt: 0 };
    case 'block_stand':
      return { index: FRAME.block, tilt: 0 };
    case 'block_crouch':
      return { index: FRAME.crouch, tilt: 0 };
    case 'blockstun':
      return { index: f.lowPosture ? FRAME.crouch : FRAME.block, tilt: 0 };
    case 'hitstun':
      return { index: FRAME.hitstun, tilt: 0 };
    case 'knockdown':
    case 'ko':
      return isGrounded(f) ? { index: FRAME.ko, tilt: 0 } : { index: FRAME.hitstun, tilt: -0.5 };
    case 'victory':
      return { index: Math.floor(f.actionFrame / 30) % 2 === 0 ? FRAME.uppercut : FRAME.special, tilt: 0 };
    case 'attack':
    case 'special': {
      if (!f.currentMoveId) return { index: FRAME.idleA, tilt: 0 };
      const def = getMove(f.currentMoveId);
      if (f.moveFrame < Math.ceil(def.startup / 2)) return { index: FRAME.idleB, tilt: 0 };
      const tilt = f.currentMoveId === 'jump_kick' ? -0.3 : 0;
      return { index: def.frameIndex, tilt };
    }
  }
}

function drawFighter(ctx: Ctx, bank: SpriteBank, f: FighterState, state: MatchState, opts: RenderOptions) {
  if (f.invisible) return;
  const sheets = bank.get(f.defId);
  const sheet =
    f.flash > 0 && f.flash % 2 === 0 ? sheets.flash : f.slot === 1 && opts.mirror ? sheets.alt : sheets.base;
  const { index, tilt } = spriteFrameFor(f, state.frame);
  const sx = (index % 4) * CELL;
  const sy = Math.floor(index / 4) * CELL;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (tilt) {
    ctx.translate(0, -50);
    ctx.rotate(tilt);
    ctx.translate(0, 50);
  }
  ctx.drawImage(sheet, sx, sy, CELL, CELL, -FOOT_X, -FOOT_Y, CELL, CELL);
  if (
    f.action === 'block_crouch' ||
    (f.action === 'blockstun' && f.lowPosture) ||
    f.action === 'block_stand'
  ) {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    const h = f.action === 'block_stand' || (f.action === 'blockstun' && !f.lowPosture) ? 90 : 60;
    ctx.ellipse(16, -h / 2, 10, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if ((f.action === 'attack' || f.action === 'special') && f.currentMoveId)
    drawMoveFlourish(ctx, f, getMove(f.currentMoveId), state.frame);
}

function inActive(f: FighterState, def: MoveDefinition): boolean {
  return f.moveFrame >= def.startup && f.moveFrame < def.startup + def.active;
}

/** Smears, beams and auras drawn on top of a fighter mid-move. */
function drawMoveFlourish(ctx: Ctx, f: FighterState, def: MoveDefinition, frame: number) {
  const color = def.vfxColor ?? '#ffffff';
  const box = activeHitbox(f, def);
  ctx.save();
  if (box && (!def.visual || def.visual === 'flurry' || def.visual === 'notes')) {
    // Smear arc along the active hitbox (a fan of them for flurries).
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const arcs = def.visual === 'flurry' ? 3 : 1;
    for (let i = 0; i < arcs; i++) {
      const wobble = arcs > 1 ? Math.sin(frame * 1.7 + i * 2) * 10 : 0;
      ctx.beginPath();
      ctx.arc(
        f.x,
        cy + 10 + wobble,
        Math.max(10, Math.abs(cx - f.x) + box.w / 2 - i * 6),
        f.facing === 1 ? -0.7 : Math.PI - 0.5,
        f.facing === 1 ? 0.5 : Math.PI + 0.7,
      );
      ctx.stroke();
    }
  }
  if (box && def.visual === 'notes') {
    // Music notes spraying off the hit, drifting up as the move plays out.
    const t = (f.moveFrame - def.startup) / def.active;
    ctx.globalAlpha = 1 - t * 0.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    for (let i = 0; i < 4; i++) {
      const x = box.x + box.w / 2 + f.facing * (i - 1.5) * 12 + Math.sin(frame * 0.4 + i * 1.7) * 4;
      const y = box.y + box.h / 2 - t * 26 - (i % 2) * 14;
      drawNote(ctx, x, y, 7 + (i % 2) * 2, i % 2 ? '#fdf4ff' : color, i % 3 === 0);
    }
  }
  if (box && def.visual === 'beam') {
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const y = box.y + 5;
    const start = f.facing === 1 ? box.x : box.x + box.w;
    for (let i = 0; i <= 12; i++) {
      const x = start + (f.facing * (box.w * i)) / 12;
      const jag = i % 2 === 0 ? -3 : 3;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y + jag * Math.sin(frame + i));
    }
    ctx.stroke();
  }
  if (box && def.visual === 'whip') {
    ctx.strokeStyle = '#c084fc';
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const start = f.x + f.facing * 14;
    const end = f.facing === 1 ? box.x + box.w : box.x;
    ctx.moveTo(start, box.y + 7);
    for (let i = 1; i <= 8; i++) {
      const x = start + ((end - start) * i) / 8;
      ctx.lineTo(x, box.y + 7 + Math.sin(i * 1.7 + frame) * 3);
    }
    ctx.stroke();
  }
  if (box && def.visual === 'pillar') {
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = color;
    ctx.fillRect(box.x + 6, box.y, box.w - 12, box.h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#eff6ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const mid = box.x + box.w / 2;
    for (let i = 0; i <= 10; i++) {
      const y = box.y + box.h - (box.h * i) / 10;
      const x = mid + Math.sin(frame * 2.1 + i * 1.3) * 9;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  if (box && def.visual === 'burst') {
    const t = (f.moveFrame - def.startup) / def.active;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 1 - t * 0.6;
    const r = 30 + t * 30;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y - 4, r * 1.2, r * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
    // A five-point hex star inside the circle.
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
      const a = (i * 2 * (Math.PI * 2)) / 5 + frame * 0.05;
      const x = f.x + Math.cos(a) * r * 1.1;
      const y = f.y - 4 + Math.sin(a) * r * 0.3;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const effect = def.effect;
  if (effect?.type === 'parry' && inActive(f, def)) {
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(frame);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 48, 44, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (effect?.type === 'reflect' && inActive(f, def)) {
    ctx.globalAlpha = 0.45 + 0.25 * Math.sin(frame * 0.8);
    ctx.fillStyle = '#c084fc';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    const cx = f.x + f.facing * 26;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const x = cx + Math.cos(a) * 14;
      const y = f.y - 50 + Math.sin(a) * 44;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (effect?.type === 'heal' && f.moveFrame < def.startup + def.active) {
    // Steam curling up from the mug while she sips.
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const x = f.x + f.facing * (12 + i * 5);
      ctx.beginPath();
      for (let j = 0; j <= 6; j++) {
        const y = f.y - 86 - j * 5 - (frame % 20);
        const px = x + Math.sin(j + frame * 0.2 + i) * 3;
        if (j === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();
    }
  }
  if (effect?.type === 'grab') {
    // Critical Hit: a small green-and-purple burst hugging the fist. It stays well short of the
    // grab's point-blank reach so it never reads as a ranged attack.
    const t = (f.moveFrame - def.startup + 3) / (def.active + 15);
    if (t > 0 && t < 1) {
      const handX = f.x + f.facing * 24;
      const handY = f.y - 78;
      const reach = 6 + 16 * Math.min(1, t * 3);
      ctx.globalAlpha = t < 0.5 ? 1 : 1 - (t - 0.5) * 2;
      ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 8;
      const aim = f.facing < 0 ? Math.PI : 0;
      const bands = ['#22c55e', '#86efac', '#c084fc', '#7e22ce'];
      bands.forEach((band, i) => {
        const spread = 0.22 + i * 0.05;
        ctx.strokeStyle = band;
        ctx.shadowColor = band;
        ctx.beginPath();
        ctx.ellipse(
          handX,
          handY,
          reach * (0.55 + i * 0.15),
          6 + i * 3,
          0,
          aim - spread * Math.PI,
          aim + spread * Math.PI,
        );
        ctx.stroke();
      });
      ctx.fillStyle = '#f5d0fe';
      ctx.shadowColor = '#a855f7';
      for (let i = 0; i < 4; i++) {
        const along = ((i * 0.31 + t * 1.6) % 1) * reach;
        const y = handY + Math.sin(i * 2.3 + frame * 0.6) * (5 + along * 0.3);
        drawSparkle(ctx, handX + f.facing * along, y, 1.5 + (i % 2));
      }
    }
  }
  if (effect?.type === 'dash' && inActive(f, def)) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = color;
    const behind = effect.vx >= 0 ? -f.facing : f.facing;
    for (let i = 1; i <= 3; i++) ctx.fillRect(f.x + behind * (14 + i * 10), f.y - 70 + i * 12, 16, 2);
  }
  ctx.restore();
}

/** An eighth note (or a beamed pair) with its head centered at (x, y). */
function drawNote(ctx: Ctx, x: number, y: number, size: number, color: string, pair = false) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.22);
  const heads = pair ? [0, size * 1.3] : [0];
  for (const dx of heads) {
    ctx.beginPath();
    ctx.ellipse(x + dx, y, size * 0.5, size * 0.36, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + dx + size * 0.45, y);
    ctx.lineTo(x + dx + size * 0.45, y - size * 1.6);
    ctx.stroke();
  }
  ctx.beginPath();
  if (pair) {
    ctx.moveTo(x + size * 0.45, y - size * 1.6);
    ctx.lineTo(x + size * 1.75, y - size * 1.6);
  } else {
    ctx.moveTo(x + size * 0.45, y - size * 1.6);
    ctx.quadraticCurveTo(x + size * 1.3, y - size * 1.1, x + size * 1.1, y - size * 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

/** A four-point twinkle star. */
function drawSparkle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r * 2);
  ctx.quadraticCurveTo(x, y, x + r * 2, y);
  ctx.quadraticCurveTo(x, y, x, y + r * 2);
  ctx.quadraticCurveTo(x, y, x - r * 2, y);
  ctx.quadraticCurveTo(x, y, x, y - r * 2);
  ctx.fill();
}

/** A six-sided die with pips, centered at (x, y). */
function drawDie(ctx: Ctx, x: number, y: number, size: number, spin: number, edge: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, size * 0.22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#134e4a';
  const pip = Math.max(0.7, size * 0.1);
  for (const [px, py] of [
    [-0.25, -0.25],
    [0, 0],
    [0.25, 0.25],
  ]) {
    ctx.beginPath();
    ctx.arc(px * size, py * size, pip, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function tracePolygon(ctx: Ctx, points: readonly (readonly [number, number])[]) {
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
}

/** A spinning twenty-sided die: hexagonal outline, a central face, and a "20". */
function drawD20(ctx: Ctx, r: number, spin: number, edge: string) {
  ctx.save();
  ctx.rotate(spin);
  const hex = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
  const face = [hex[0], hex[2], hex[4]].map(([x, y]) => [x * 0.55, y * 0.55] as const);
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  tracePolygon(ctx, hex);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#99f6e4';
  ctx.beginPath();
  tracePolygon(ctx, face);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  face.forEach(([x, y], i) => {
    for (const [hx, hy] of [hex[(i * 2 + 5) % 6], hex[i * 2], hex[(i * 2 + 1) % 6]]) {
      ctx.moveTo(x, y);
      ctx.lineTo(hx, hy);
    }
  });
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#134e4a';
  ctx.font = `900 ${Math.round(r * 0.62)}px "Avenir Next Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('20', 0, r * 0.06);
  ctx.restore();
}

function drawProjectile(ctx: Ctx, p: Projectile, frame: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const dir = p.vx >= 0 ? 1 : -1;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 10;
  if (p.armDelay && p.armDelay > 0) {
    // Telegraph: little dice tumbling on the floor where it will erupt.
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 4; i++) {
      const x = Math.sin(frame * 0.5 + i * 1.6) * p.radius;
      const y = -((frame * 1.5 + i * 5) % 14) + FLOOR_Y - p.y;
      drawDie(ctx, x, y, 5, frame * 0.3 + i, p.color);
    }
    ctx.restore();
    return;
  }
  switch (p.style) {
    case 'ball': {
      ctx.shadowBlur = 0;
      const r = p.radius;
      // Speed streaks behind the ball.
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.5;
      for (const [dy, length, alpha] of [
        [-r * 0.55, 16, 0.55],
        [0, 22, 0.75],
        [r * 0.55, 14, 0.5],
      ] as const) {
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(-dir * (r + 3), dy);
        ctx.lineTo(-dir * (r + 3 + length), dy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.rotate(frame * 0.35 * dir);
      const shade = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
      shade.addColorStop(0, '#ffffff');
      shade.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      // Classic panels: a black pentagon in the middle, seams out to five half-hidden pentagons on the rim.
      ctx.save();
      ctx.clip();
      const pentagon = (cx: number, cy: number, size: number, turn: number) => {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = turn + (i / 5) * Math.PI * 2;
          const x = cx + Math.cos(a) * size;
          const y = cy + Math.sin(a) * size;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      };
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 0.9;
      pentagon(0, 0, r * 0.36, -Math.PI / 2);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
        ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
        ctx.stroke();
        const b = a + Math.PI / 5;
        pentagon(Math.cos(b) * r * 1.12, Math.sin(b) * r * 1.12, r * 0.36, b + Math.PI);
      }
      ctx.restore();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'note': {
      // A bobbing music note with sound-wave arcs trailing behind it.
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let i = 1; i <= 3; i++) {
        ctx.globalAlpha = 0.9 - i * 0.22;
        const r = 6 + i * 6 + ((frame * 0.8) % 6);
        const back = dir < 0 ? 0 : Math.PI;
        ctx.beginPath();
        ctx.arc(-dir * (4 + i * 4), 0, r, back - 0.7, back + 0.7);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      drawNote(
        ctx,
        -p.radius * 0.4,
        p.radius * 0.5 + Math.sin(frame * 0.35) * 2,
        p.radius * 1.2,
        '#f0fdf4',
        true,
      );
      break;
    }
    case 'cable': {
      // A microphone slithering along the floor, dragging its wavy cable behind it.
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.shadowBlur = 0;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const x = -dir * (8 + i * 4);
        const y = p.radius * 0.6 + Math.sin(frame * 0.5 - i * 0.8) * 3;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.save();
      ctx.rotate(dir * (0.2 + Math.sin(frame * 0.5) * 0.15));
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(-dir * 10 - 3, -1, 13, 5);
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#d4d4d8';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dir * 4, 0, p.radius * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#71717a';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (const o of [-3, 0, 3]) {
        ctx.moveTo(dir * 4 + o, -p.radius * 0.5);
        ctx.lineTo(dir * 4 + o, p.radius * 0.5);
      }
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'd20': {
      drawD20(ctx, p.radius * 1.4, frame * 0.2 * dir, '#0f766e');
      break;
    }
    case 'dice': {
      // A fountain of tumbling dice, trailing down to the floor.
      const height = Math.max(0, FLOOR_Y - p.y);
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        drawDie(
          ctx,
          Math.sin(frame * 0.4 + i * 2) * p.radius * 0.6,
          t * height,
          7 - t * 2,
          frame * 0.35 + i,
          p.color,
        );
      }
      drawDie(ctx, 0, 0, 10, frame * 0.25, p.color);
      break;
    }
    case 'volt': {
      ctx.fillStyle = '#eff6ff';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + frame * 0.4;
        ctx.moveTo(Math.cos(a) * p.radius, Math.sin(a) * p.radius);
        ctx.lineTo(Math.cos(a + 0.3) * p.radius * 1.7, Math.sin(a + 0.3) * p.radius * 1.7);
      }
      ctx.stroke();
      break;
    }
    case 'mug': {
      ctx.rotate(frame * 0.25 * dir);
      const r = p.radius;
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-r * 0.7, -r * 0.8, r * 1.4, r * 1.6);
      ctx.strokeRect(-r * 0.7, -r * 0.8, r * 1.4, r * 1.6);
      ctx.beginPath();
      ctx.arc(r * 0.8, 0, r * 0.45, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-r * 0.6, -r * 0.7, r * 1.2, r * 0.35);
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(0, r * 0.15, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'heart': {
      const r = p.radius * (1 + Math.sin(frame * 0.3) * 0.12);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.9);
      ctx.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.6, -r * 1.2, 0, -r * 0.4);
      ctx.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.4, -r * 0.1, 0, r * 0.9);
      ctx.fill();
      break;
    }
    case 'skull': {
      for (let i = 3; i >= 1; i--) {
        ctx.fillStyle = ['#000000', '#3b0764', '#7f1d1d'][i - 1];
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(-dir * i * 6, Math.sin(frame * 0.4 + i) * 2, p.radius * (1 - i * 0.15), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(0, -1, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-p.radius * 0.55, p.radius * 0.4, p.radius * 1.1, p.radius * 0.6);
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(dir * 3 - 3.5, -2, 2.6, 0, Math.PI * 2);
      ctx.arc(dir * 3 + 3.5, -2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pumpkin': {
      ctx.rotate(frame * 0.15 * dir);
      const r = p.radius;
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 1.2;
      for (const ox of [-r * 0.45, r * 0.45, 0]) {
        ctx.beginPath();
        ctx.ellipse(ox, 0, r * 0.6, r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#15803d';
      ctx.fillRect(-1.5, -r - 3, 3, 4);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(-1.5, -5);
      ctx.lineTo(-1, -1);
      ctx.moveTo(4, -2);
      ctx.lineTo(1.5, -5);
      ctx.lineTo(1, -1);
      ctx.moveTo(-4, 2);
      ctx.lineTo(4, 2);
      ctx.lineTo(0, 5);
      ctx.fill();
      break;
    }
    case 'card': {
      // A trading card flipping end over end: purple back, gold border, hexagon emblem.
      ctx.rotate(Math.sin(frame * 0.15) * 0.35 * dir);
      ctx.scale(Math.max(0.35, Math.abs(Math.cos(frame * 0.18))), 1);
      const w = p.radius * 1.6;
      const h = p.radius * 2.3;
      ctx.fillStyle = '#3b0764';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 3);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(a) * w * 0.3;
        const y = Math.sin(a) * w * 0.3;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ring': {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        p.radius,
        p.radius * (0.35 + 0.65 * Math.abs(Math.cos(frame * 0.35))),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(-p.radius, 0, 2.5, 0, Math.PI * 2);
      ctx.arc(p.radius, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shockwave': {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-dir * i * 9 - 6, p.radius);
        ctx.lineTo(-dir * i * 9, -p.radius * (1.3 - i * 0.3) - Math.sin(frame * 0.6 + i) * 2);
        ctx.lineTo(-dir * i * 9 + 6, p.radius);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'beam': {
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      const len = Math.hypot(p.vx, p.vy) || 1;
      ctx.beginPath();
      ctx.moveTo((-p.vx / len) * 22, (-p.vy / len) * 22);
      ctx.lineTo(0, 0);
      ctx.stroke();
      break;
    }
    case 'sneeze': {
      ctx.fillStyle = '#bef264';
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(0, Math.sin(frame * 0.15 + p.id) * 3, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ecfccb';
      ctx.beginPath();
      ctx.arc(-3, -3, p.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

/** The healing heart Yvolanda drops when kicked; it bobs on the floor and blinks before it vanishes. */
function drawBossHeart(ctx: Ctx, heart: NonNullable<BossState['heart']>, frame: number) {
  if (heart.ttl < 90 && Math.floor(frame / 5) % 2 === 0) return;
  const bob = heart.y >= FLOOR_Y ? Math.sin(frame / 8) * 2 : 0;
  ctx.save();
  ctx.translate(heart.x, heart.y - 12 + bob);
  ctx.shadowColor = '#fb7185';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 9);
  ctx.bezierCurveTo(-13, 0, -9, -11, 0, -4);
  ctx.bezierCurveTo(9, -11, 13, 0, 0, 9);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-4.5, -3, 2.2, 1.4, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Procedural cartoon head (or the custom `assets/boss/head.png`). */
function drawBoss(ctx: Ctx, bank: SpriteBank, boss: BossState, frame: number) {
  const size = BOSS_DRAW_SIZE;
  ctx.save();
  ctx.translate(boss.x, boss.y);
  const dizzy = boss.action === 'dizzy';
  const ko = boss.action === 'ko';
  if (dizzy) ctx.rotate(Math.sin(frame * 0.2) * 0.12);
  if (ko) ctx.rotate(0.35);
  const telegraph = boss.action === 'telegraph' || boss.action === 'slam_rise';
  const flashYellow = telegraph && boss.pending === 'swoop' && Math.floor(frame / 4) % 2 === 0;
  const face = bank.bossFaces?.[bossExpression(boss)] ?? bank.bossHead;
  if (face) {
    ctx.drawImage(face, -size / 2, -size / 2, size, size);
  } else {
    const skin = boss.phase === 3 ? '#f4a28c' : '#f3c9a0';
    // Head.
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#1a1022';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 50, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ears.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 50, 4, 8, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Hair tuft.
    ctx.fillStyle = '#3b2a1e';
    ctx.beginPath();
    ctx.ellipse(0, -46, 34, 14, 0, Math.PI, 0);
    ctx.fill();
    // Eyes.
    const eyeGlow =
      boss.pending === 'eye_beam' && telegraph ? '#ef4444' : boss.phase === 3 ? '#fca5a5' : '#ffffff';
    for (const side of [-1, 1]) {
      ctx.fillStyle = eyeGlow;
      ctx.shadowColor = eyeGlow;
      ctx.shadowBlur = boss.pending === 'eye_beam' && telegraph ? 16 : 0;
      ctx.beginPath();
      ctx.ellipse(side * 18, -8, 11, dizzy ? 4 : 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a1022';
      if (dizzy || ko) {
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ko ? 'x' : '@', side * 18, -3);
      } else {
        ctx.beginPath();
        ctx.arc(side * 18 + 3, -6, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Brows get angrier with each phase.
      ctx.strokeStyle = '#2a1a12';
      ctx.lineWidth = 4;
      ctx.beginPath();
      const angle = (boss.phase - 1) * 5;
      ctx.moveTo(side * 30, -26 - angle);
      ctx.lineTo(side * 8, -24 + angle);
      ctx.stroke();
    }
    // Mouth.
    ctx.fillStyle = '#5b1a1a';
    ctx.beginPath();
    if (boss.pending === 'sneeze' && telegraph) ctx.ellipse(0, 26, 8, 10, 0, 0, Math.PI * 2);
    else if (boss.phase >= 2) ctx.ellipse(0, 28, 18, 7, 0, 0, Math.PI);
    else ctx.ellipse(0, 24, 16, 9, 0, 0, Math.PI);
    ctx.fill();
    if (boss.phase === 3) {
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(0, 0, 52, 58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  if (flashYellow || boss.flashTimer > 0) {
    ctx.globalAlpha = boss.flashTimer > 0 ? 0.5 : 0.4;
    ctx.fillStyle = boss.flashTimer > 0 ? '#ffffff' : '#facc15';
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (dizzy) {
    for (let i = 0; i < 3; i++) {
      const a = frame * 0.12 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', Math.cos(a) * 40, -60 + Math.sin(a) * 8);
    }
  }
  ctx.restore();
}

function strokeBox(ctx: Ctx, box: Box | null, color: string) {
  if (!box) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w, box.h);
}

function drawHitboxes(ctx: Ctx, state: MatchState) {
  ctx.save();
  for (const f of [state.p1, state.p2]) {
    if (!f) continue;
    strokeBox(ctx, { x: f.x - PUSH_HALF_WIDTH, y: f.y - 8, w: PUSH_HALF_WIDTH * 2, h: 8 }, '#facc15');
    strokeBox(ctx, hurtbox(f), '#4ade80');
    if (f.currentMoveId) strokeBox(ctx, activeHitbox(f, getMove(f.currentMoveId)), '#f43f5e');
  }
  if (state.boss) strokeBox(ctx, bossBox(state.boss), '#4ade80');
  ctx.strokeStyle = '#f43f5e';
  for (const p of state.projectiles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Renders one frame at the 360×270 logical resolution (the caller sets the device scale). */
export function renderMatch(
  ctx: Ctx,
  state: MatchState,
  bank: SpriteBank,
  vfx: Vfx,
  opts: RenderOptions,
): void {
  const [shakeX, shakeY] = vfx.shakeOffset(state.frame);
  const cam = state.cameraX;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawStage(ctx, state.stageId, cam, state.frame);

  ctx.translate(-cam, 0);
  vfx.drawBloodStains(ctx);
  // Shadows first so everything stands on the floor.
  for (const f of [state.p1, state.p2]) if (f && !f.invisible) drawShadow(ctx, f.x, FLOOR_Y - f.y, 24);
  if (state.boss) drawShadow(ctx, state.boss.x, FLOOR_Y - state.boss.y, 46);
  for (const p of state.projectiles) drawShadow(ctx, p.x, FLOOR_Y - p.y, p.radius);

  // The fighter currently attacking draws on top.
  const order = [state.p1, state.p2].filter((f): f is FighterState => !!f);
  order.sort(
    (a, b) =>
      Number(a.action === 'attack' || a.action === 'special') -
      Number(b.action === 'attack' || b.action === 'special'),
  );
  if (state.boss) drawBoss(ctx, bank, state.boss, state.frame);
  if (state.boss?.heart) drawBossHeart(ctx, state.boss.heart, state.frame);
  for (const f of order) drawFighter(ctx, bank, f, state, opts);
  for (const p of state.projectiles) drawProjectile(ctx, p, state.frame);
  vfx.draw(ctx);
  if (opts.showHitboxes) drawHitboxes(ctx, state);
  ctx.restore();

  if (vfx.screenFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${vfx.screenFlash / 16})`;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
  if (state.boss?.phase === 3 && state.boss.action !== 'ko') {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.06)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
}
