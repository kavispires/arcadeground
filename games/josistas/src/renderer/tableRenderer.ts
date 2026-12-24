/** Stadium, stands with the benched Josistas, floodlights and the LNEJ regulation table. */
import { CANVAS_HEIGHT, CANVAS_WIDTH, LANDING_CIRCLES, TABLE } from '../engine/constants';
import { JOSISTAS } from '../engine/josistas';
import type { JosistaId, SeatIndex } from '../engine/types';
import type { Ctx2D } from './proceduralFallback';

const CROWD = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#c084fc', '#f472b6', '#e2e8f0'];

export interface StadiumView {
  beat: number;
  bench: readonly JosistaId[];
  /** 0 = full lights, 1 = lights fully dimmed (Drica's Open lantern verse). */
  dim: number;
  reducedMotion: boolean;
}

export function drawStadium(ctx: Ctx2D, view: StadiumView): void {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  sky.addColorStop(0, '#0b1026');
  sky.addColorStop(0.45, '#1e1b4b');
  sky.addColorStop(1, '#14532d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Floodlights.
  for (const x of [40, 440]) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x - 2, 6, 4, 46);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(x - 12, 2, 24, 8);
    const beam = ctx.createRadialGradient(x, 6, 2, x, 6, 120);
    beam.addColorStop(0, 'rgba(254,249,195,0.35)');
    beam.addColorStop(1, 'rgba(254,249,195,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(x - 120, 0, 240, 130);
  }

  // Stands: crowd bobbing on the beat, the benched Josistas front-row centre.
  const bounce = view.reducedMotion ? 0 : Math.abs(Math.sin(view.beat * Math.PI)) * 2;
  for (let row = 0; row < 3; row++) {
    const y = 30 + row * 14;
    ctx.fillStyle = row % 2 ? '#1e293b' : '#273449';
    ctx.fillRect(0, y + 4, CANVAS_WIDTH, 12);
    for (let i = 0; i < 34; i++) {
      const x = 8 + i * 14 + (row % 2) * 7;
      const hop = (i + row) % 3 === 0 ? bounce : 0;
      ctx.fillStyle = CROWD[(i * 3 + row) % CROWD.length];
      ctx.beginPath();
      ctx.arc(x, y + 2 - hop, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const benchX = CANVAS_WIDTH / 2 - (view.bench.length - 1) * 11;
  view.bench.forEach((id, i) => {
    const x = benchX + i * 22;
    const y = 76 - (view.reducedMotion ? 0 : Math.abs(Math.sin(view.beat * Math.PI + i)) * 3);
    ctx.fillStyle = JOSISTAS[id].color;
    ctx.fillRect(x - 7, y + 4, 14, 10);
    ctx.fillStyle = '#f5d0b5';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 6px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(JOSISTAS[id].jerseyNumber), x, y + 12);
  });

  // Pitch-side boards.
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 88, CANVAS_WIDTH, 8);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  for (let x = 40; x < CANVAS_WIDTH; x += 100) ctx.fillText('★ LNEJ ★', x, 94.5);
}

export interface TableView {
  beat: number;
  /** Seats whose landing circle glows gold (Drica's Captain Boost on Deixa ficar). */
  goldCircles: boolean;
  /** Pulse the South circle on the beat (Lantern Guide). */
  pulse: number;
}

export function drawTable(ctx: Ctx2D, view: TableView): void {
  const { x, y, rx, ry } = TABLE;
  const glow = ctx.createRadialGradient(x, y, rx * 0.6, x, y, rx * 1.25);
  glow.addColorStop(0, 'rgba(250,204,21,0.25)');
  glow.addColorStop(1, 'rgba(250,204,21,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 1.25, ry * 1.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Table edge, then the wooden top.
  ctx.fillStyle = '#5b3416';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  const wood = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
  wood.addColorStop(0, '#b7793f');
  wood.addColorStop(1, '#8a5428');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx * (0.3 + Math.abs(i) * 0.1), ry * (0.3 + Math.abs(i) * 0.1), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(250,204,21,0.25)';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LNEJ', x, y);
  for (const seat of [0, 1, 2, 3] as SeatIndex[]) {
    const c = LANDING_CIRCLES[seat];
    ctx.fillStyle = view.goldCircles ? 'rgba(250,204,21,0.55)' : 'rgba(255,255,255,0.18)';
    ctx.strokeStyle = view.goldCircles ? '#fde047' : 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (view.pulse > 0) {
    const c = LANDING_CIRCLES[0];
    ctx.strokeStyle = `rgba(253,186,116,${0.8 * view.pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 14 + 10 * (1 - view.pulse), 7 + 5 * (1 - view.pulse), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}
