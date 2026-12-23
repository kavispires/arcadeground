import { bossBox, createBoss } from '../engine/boss';
import { BOSS_DRAW_SIZE } from '../engine/constants';
import { FRAME_LABELS } from '../engine/moves';
import type { FighterAppearance } from '../engine/types';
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

export function drawBossTemplate(ctx: Ctx2D): void {
  const size = CELL * 4;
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
    ctx.moveTo(side * 21 + 7, -9);
    ctx.ellipse(side * 21, -9, 7, 5, 0, 0, Math.PI * 2);
  }
  ctx.moveTo(0, -4);
  ctx.lineTo(-4, 9);
  ctx.lineTo(3, 10);
  ctx.moveTo(-14, 21);
  ctx.quadraticCurveTo(0, 32, 14, 21);
  ctx.stroke();

  ctx.strokeStyle = '#b91c1c';
  ctx.setLineDash([2, 1.5]);
  ctx.strokeRect(box.x - boss.x, box.y - boss.y, box.w, box.h);
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(6, 0);
  ctx.moveTo(0, -6);
  ctx.lineTo(0, 6);
  ctx.stroke();
  ctx.restore();
}
