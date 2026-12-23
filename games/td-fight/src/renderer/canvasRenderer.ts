import { bossBox } from '../engine/boss';
import { activeHitbox, hurtbox, isGrounded } from '../engine/combat';
import { FLOOR_Y, PUSH_HALF_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { FRAME, getMove } from '../engine/moves';
import type { BossState, Box, FighterState, MatchState, Projectile } from '../engine/types';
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

  // Smear arc along an active hitbox.
  if ((f.action === 'attack' || f.action === 'special') && f.currentMoveId) {
    const def = getMove(f.currentMoveId);
    const box = activeHitbox(f, def);
    if (box && def.id !== 'didigo_lens_beam' && def.id !== 'astephanie_violet_whip') {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = def.vfxColor ?? '#ffffff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      ctx.beginPath();
      ctx.arc(
        f.x,
        cy + 10,
        Math.max(10, Math.abs(cx - f.x) + box.w / 2),
        f.facing === 1 ? -0.7 : Math.PI - 0.5,
        f.facing === 1 ? 0.5 : Math.PI + 0.7,
      );
      ctx.stroke();
      ctx.restore();
    }
    if (def.id === 'didigo_lens_beam' && box) {
      ctx.save();
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#d1fae5';
      ctx.fillRect(box.x, box.y + 3, box.w, 4);
      ctx.restore();
    }
    if (def.id === 'astephanie_violet_whip' && box) {
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const start = f.x + f.facing * 14;
      const end = f.facing === 1 ? box.x + box.w : box.x;
      ctx.moveTo(start, box.y + 7);
      for (let i = 1; i <= 8; i++) {
        const x = start + ((end - start) * i) / 8;
        ctx.lineTo(x, box.y + 7 + Math.sin(i * 1.7 + state.frame) * 3);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (
      def.effect?.type === 'parry' &&
      f.moveFrame >= def.startup &&
      f.moveFrame < def.startup + def.active
    ) {
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(state.frame);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 48, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (def.effect?.type === 'dash' && f.moveFrame >= def.startup && f.moveFrame < def.startup + def.active) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = def.vfxColor ?? '#fff';
      for (let i = 1; i <= 3; i++) ctx.fillRect(f.x - f.facing * (14 + i * 10), f.y - 70 + i * 12, 16, 2);
      ctx.restore();
    }
  }
}

function drawProjectile(ctx: Ctx, p: Projectile, frame: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const dir = p.vx >= 0 ? 1 : -1;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 10;
  switch (p.style) {
    case 'orb': {
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + frame * 0.4;
        ctx.moveTo(Math.cos(a) * p.radius, Math.sin(a) * p.radius);
        ctx.lineTo(Math.cos(a + 0.3) * p.radius * 1.6, Math.sin(a + 0.3) * p.radius * 1.6);
      }
      ctx.stroke();
      break;
    }
    case 'wind': {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(
          -dir * i * 6,
          0,
          p.radius - i * 3,
          dir === 1 ? -1.1 : Math.PI - 1.1 + 0.2,
          dir === 1 ? 1.1 : Math.PI + 1.1 - 0.2,
        );
        ctx.stroke();
      }
      break;
    }
    case 'fire': {
      for (let i = 4; i >= 0; i--) {
        ctx.fillStyle = ['#fef08a', '#fdba74', '#f97316', '#ef4444', '#991b1b'][i];
        ctx.beginPath();
        ctx.arc(-dir * i * 5, Math.sin(frame * 0.5 + i) * 2, p.radius * (1 - i * 0.14), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'star': {
      ctx.rotate(frame * 0.2);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? p.radius * 1.3 : p.radius * 0.55;
        const a = (i / 10) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'ice': {
      ctx.fillStyle = '#cffafe';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(dir * p.radius * 2, 0);
      ctx.lineTo(0, -p.radius * 0.7);
      ctx.lineTo(-dir * p.radius * 1.6, 0);
      ctx.lineTo(0, p.radius * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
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

/** Procedural cartoon head (or the custom `assets/boss/head.png`). */
function drawBoss(ctx: Ctx, bank: SpriteBank, boss: BossState, frame: number) {
  const size = 112;
  ctx.save();
  ctx.translate(boss.x, boss.y);
  const dizzy = boss.action === 'dizzy';
  const ko = boss.action === 'ko';
  if (dizzy) ctx.rotate(Math.sin(frame * 0.2) * 0.12);
  if (ko) ctx.rotate(0.35);
  const telegraph = boss.action === 'telegraph' || boss.action === 'slam_rise';
  const flashYellow = telegraph && boss.pending === 'swoop' && Math.floor(frame / 4) % 2 === 0;
  if (bank.bossHead) {
    ctx.drawImage(bank.bossHead, -size / 2, -size / 2, size, size);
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

/** Renders one frame at the 480×270 logical resolution (the caller sets the device scale). */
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
