/**
 * The overworld island backdrop, kept free of DOM and Vite imports so `scripts/generate-templates.ts`
 * can paint it too. A drop-in `assets/overworld/map.png` (or `.jpg`) replaces the backdrop; the path, node pads,
 * markers, flags and hero are always drawn on top by the game at `NODE_POSITIONS`.
 */
import { VIEW_WIDTH, WORLD_HEIGHT } from '../engine/constants';
import { NODE_COUNT, NODE_POSITIONS } from '../engine/overworld';
import type { Ctx2D } from './proceduralFallback';

/** Map images are drawn at 2x the logical 480x270 view (any 16:9 size is scaled to fit). */
export const MAP_SCALE = 2;
export const MAP_WIDTH = VIEW_WIDTH * MAP_SCALE;
export const MAP_HEIGHT = WORLD_HEIGHT * MAP_SCALE;
/** The drop-in map: `map.png` or `map.jpg` (the first one found wins). */
export const MAP_PATHS = ['overworld/map.png', 'overworld/map.jpg'] as const;
export const MAP_TEMPLATE_PATH = 'overworld/_template/map_template.png';

/** Screen areas the overworld's labels cover (logical px): the node info panel and the "Playing as" tag. */
export const MAP_COVERED: readonly { x: number; y: number; w: number; h: number; label: string }[] = [
  { x: 0, y: 0, w: 180, h: 36, label: 'node info panel' },
  { x: 404, y: 246, w: 76, h: 24, label: '"Playing as" tag' },
];

/** Paints the procedural island in logical coordinates (scale the context first for a bigger canvas). */
export function paintIsland(ctx: Ctx2D): void {
  const sea = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  sea.addColorStop(0, '#1d4ed8');
  sea.addColorStop(1, '#0e7490');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, VIEW_WIDTH, WORLD_HEIGHT);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const x = (i * 97) % VIEW_WIDTH;
    const y = (i * 53) % WORLD_HEIGHT;
    ctx.beginPath();
    ctx.arc(x, y, 5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  // The island blob.
  const shape = (inset: number) => {
    ctx.beginPath();
    ctx.moveTo(30 + inset, 240 - inset);
    ctx.bezierCurveTo(10 + inset, 180, 40 + inset, 120, 80, 90 + inset);
    ctx.bezierCurveTo(120, 50 + inset, 200, 60 + inset, 260, 80 + inset);
    ctx.bezierCurveTo(320, 40 + inset, 380, 20 + inset, 450 - inset, 40 + inset);
    ctx.bezierCurveTo(470 - inset, 90, 450 - inset, 170, 440 - inset, 210);
    ctx.bezierCurveTo(420 - inset, 250 - inset, 300, 255 - inset, 200, 250 - inset);
    ctx.bezierCurveTo(130, 262 - inset, 60, 258 - inset, 30 + inset, 240 - inset);
    ctx.closePath();
  };
  shape(-6);
  ctx.fillStyle = '#fde68a';
  ctx.fill();
  shape(0);
  ctx.fillStyle = '#4ade80';
  ctx.fill();
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Hills and trees.
  for (const [x, y, r] of [
    [200, 200, 26],
    [290, 110, 22],
    [60, 170, 18],
    [380, 220, 20],
  ]) {
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(x - r * 0.3, y - r * 0.55, 2, 4);
    ctx.fillRect(x + r * 0.2, y - r * 0.55, 2, 4);
  }
  for (let i = 0; i < 18; i++) {
    const x = 50 + ((i * 131) % 380);
    const y = 70 + ((i * 71) % 170);
    if (NODE_POSITIONS.some((n) => Math.hypot(n.x - x, n.y - y) < 26)) continue;
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 1, y + 5, 2, 4);
  }
}

/**
 * The labeled guide for `map.png` (logical coordinates): the default island faded, the fixed path and
 * node spots the game draws on top, the space each node's marker and flag need, and the label areas.
 */
export function paintMapTemplate(ctx: Ctx2D): void {
  paintIsland(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, WORLD_HEIGHT);

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  NODE_POSITIONS.forEach(({ x, y }, i) => {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'center';
  for (let i = 0; i < NODE_COUNT; i++) {
    const { x, y } = NODE_POSITIONS[i];
    // Keep-clear zone: marker above the pad, flag to its right, patch tint around it.
    ctx.strokeStyle = 'rgba(220,38,38,0.6)';
    ctx.setLineDash([1.5, 1.5]);
    ctx.strokeRect(x - 22, y - 30, 44, 42);
    ctx.setLineDash([]);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 7px sans-serif';
    ctx.fillText(String(i + 1), x, y + 2.5);
    ctx.fillStyle = '#7f1d1d';
    ctx.font = '5px sans-serif';
    ctx.fillText(`${i === NODE_COUNT - 1 ? 'castle ' : ''}(${x * MAP_SCALE}, ${y * MAP_SCALE})`, x, y + 18);
  }

  for (const area of MAP_COVERED) {
    ctx.fillStyle = 'rgba(17,24,39,0.55)';
    ctx.fillRect(area.x, area.y, area.w, area.h);
    ctx.fillStyle = '#fff';
    ctx.font = '6px sans-serif';
    ctx.fillText(`covered: ${area.label}`, area.x + area.w / 2, area.y + area.h / 2 + 2);
  }

  ctx.fillStyle = '#111827';
  ctx.textAlign = 'left';
  ctx.font = 'bold 7px sans-serif';
  ctx.fillText(
    `Overworld map · ${MAP_WIDTH}×${MAP_HEIGHT} (16:9) · assets/overworld/map.png or .jpg`,
    186,
    10,
  );
  ctx.font = '5.5px sans-serif';
  ctx.fillText('Red = drawn by the game on top (path, pads 1–9 at the pixel', 186, 18);
  ctx.fillText('centres shown, boss markers, flags). Keep the dashed boxes clear.', 186, 25);
}
