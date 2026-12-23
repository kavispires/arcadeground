import { bossBox, createBoss } from '../engine/boss';
import { BOSS_DRAW_SIZE } from '../engine/constants';
import { FRAME_LABELS } from '../engine/moves';
import type { FighterAppearance } from '../engine/types';
import { BOSS_EXPRESSION_HINTS, BOSS_EXPRESSIONS, type BossExpression } from './bossExpression';
import { CELL, type Ctx2D, drawMannequin, FOOT_Y } from './mockMannequin';

const NEUTRAL: FighterAppearance = {
  skin: '#c9cdd6',
  hair: '#6b7280',
  hairStyle: 'short',
  outfitPrimary: '#9aa3b5',
  outfitSecondary: '#7fe0b0',
  expression: 'neutral',
};

/** The 512×512 humanoid template: color-coded mannequins, red foot lines at y = 114 and pose labels. */
export function drawTemplateSheet(ctx: Ctx2D): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CELL * 4, CELL * 4);
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * CELL;
    const y = Math.floor(i / 4) * CELL;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#e4e4e7';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, CELL - 1, CELL - 1);
    ctx.strokeStyle = '#d4d4d8';
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(64.5, 4);
    ctx.lineTo(64.5, CELL - 4);
    ctx.stroke();
    ctx.setLineDash([]);
    drawMannequin(ctx, i, { appearance: NEUTRAL, template: true });
    ctx.strokeStyle = '#ef0000';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, FOOT_Y + 0.5);
    ctx.lineTo(CELL, FOOT_Y + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#71717a';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${i} ${FRAME_LABELS[i]}`, 4, 4);
    ctx.restore();
  }
}

/** One head guide centered in a `size` square: grey outline, a doodle of the face and red hitbox/center marks. */
function drawBossGuide(ctx: Ctx2D, size: number, expression: BossExpression): void {
  const scale = size / BOSS_DRAW_SIZE;
  const boss = createBoss();
  const box = bossBox(boss);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#c9cdd6';
  ctx.strokeStyle = '#52525b';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 43, 45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(side * 39, -7);
    ctx.quadraticCurveTo(side * 58, 0, side * 39, 14);
  }
  ctx.moveTo(0, -4);
  ctx.lineTo(-4, 9);
  ctx.lineTo(3, 10);
  ctx.stroke();
  drawFaceDoodle(ctx, expression);

  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 0.6;
  ctx.setLineDash([2, 1.5]);
  ctx.strokeRect(box.x - boss.x, box.y - boss.y, box.w, box.h);
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(6, 0);
  ctx.moveTo(0, -6);
  ctx.lineTo(0, 6);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** Rough eyes, brows and mouth so the artist can tell the four faces apart at a glance. */
function drawFaceDoodle(ctx: Ctx2D, expression: BossExpression): void {
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const ex = side * 21;
    if (expression === 'defeated') {
      ctx.moveTo(ex - 5, -13);
      ctx.lineTo(ex + 5, -5);
      ctx.moveTo(ex + 5, -13);
      ctx.lineTo(ex - 5, -5);
    } else if (expression === 'hurt') {
      ctx.moveTo(ex + side * 6, -13);
      ctx.lineTo(ex - side * 3, -9);
      ctx.lineTo(ex + side * 6, -5);
    } else {
      const h = expression === 'evil' ? 3 : 5;
      ctx.moveTo(ex + 7, -9);
      ctx.ellipse(ex, -9, 7, h, 0, 0, Math.PI * 2);
    }
    if (expression === 'evil') {
      ctx.moveTo(side * 30, -24);
      ctx.lineTo(side * 9, -15);
    } else if (expression === 'normal') {
      ctx.moveTo(side * 29, -19);
      ctx.lineTo(side * 12, -20);
    } else {
      ctx.moveTo(side * 29, -16);
      ctx.lineTo(side * 12, -22);
    }
  }
  if (expression === 'normal') {
    ctx.moveTo(-14, 21);
    ctx.quadraticCurveTo(0, 30, 14, 21);
  } else if (expression === 'evil') {
    ctx.moveTo(-18, 19);
    ctx.quadraticCurveTo(0, 34, 18, 19);
    ctx.lineTo(-18, 19);
  } else if (expression === 'hurt') {
    ctx.moveTo(8, 24);
    ctx.ellipse(0, 24, 8, 6, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-13, 27);
    ctx.quadraticCurveTo(0, 18, 13, 27);
  }
  ctx.stroke();
}

/** The legacy single-face template (`head.png`): one centered head guide. */
export function drawBossTemplate(ctx: Ctx2D): void {
  drawBossGuide(ctx, CELL * 4, 'normal');
}

/** The 512×512 expressions template: 2×2 cells of 256, one face each, in `BOSS_EXPRESSIONS` order. */
export function drawBossExpressionsTemplate(ctx: Ctx2D): void {
  const cell = (CELL * 4) / 2;
  BOSS_EXPRESSIONS.forEach((expression, i) => {
    ctx.save();
    ctx.translate((i % 2) * cell, Math.floor(i / 2) * cell);
    drawBossGuide(ctx, cell, expression);
    ctx.strokeStyle = '#a1a1aa';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, cell - 1, cell - 1);
    ctx.fillStyle = '#3f3f46';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${i} ${expression}`, 6, 6);
    ctx.fillStyle = '#71717a';
    ctx.font = '9px sans-serif';
    ctx.textBaseline = 'bottom';
    ctx.fillText(BOSS_EXPRESSION_HINTS[expression], 6, cell - 5);
    ctx.restore();
  });
}
