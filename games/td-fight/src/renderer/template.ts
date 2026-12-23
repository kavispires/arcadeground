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
