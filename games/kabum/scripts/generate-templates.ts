/**
 * Writes Kabum!'s labeled sprite-sheet templates and, if it is missing, the placeholder hub poster.
 * Run with `yarn templates:kabum`.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import type { CharacterId } from '../src/engine/types';
import { CHIBI_LOOKS } from '../src/renderer/looks';
import { paintTemplate, sheetSize } from '../src/renderer/mockSheets';
import {
  type Ctx2D,
  drawChibiFrame,
  drawCoin,
  drawEntityFrame,
  drawFlameFxFrame,
  drawPowerupIcon,
  drawTileFrame,
} from '../src/renderer/procedural';
import type { SheetKind } from '../src/renderer/sheets';

const here = dirname(fileURLToPath(import.meta.url));

function write(path: string, data: Buffer): void {
  const out = resolve(here, path);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, data);
  console.log(`Wrote ${out}`);
}

function template(kind: SheetKind): Buffer {
  const { width, height } = sheetSize(kind);
  const canvas = createCanvas(width, height);
  paintTemplate(canvas.getContext('2d') as unknown as Ctx2D, kind);
  return canvas.toBuffer('image/png');
}

function posterPlaceholder(): Buffer {
  const size = 1024;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d') as unknown as Ctx2D;
  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, '#1e1b4b');
  sky.addColorStop(0.55, '#7c2d12');
  sky.addColorStop(1, '#f97316');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);

  // Tilted courtyard floor.
  const tile = 96;
  ctx.save();
  ctx.translate(size / 2, 690);
  ctx.transform(1, 0, 0, 0.55, 0, 0);
  ctx.rotate(Math.PI / 4);
  for (let y = -6; y < 6; y++) {
    for (let x = -6; x < 6; x++) {
      ctx.save();
      ctx.translate(x * tile, y * tile);
      ctx.scale(tile / 128, tile / 128);
      const pillar = Math.abs(x) % 2 === 1 && Math.abs(y) % 2 === 1;
      const soft = !pillar && (x * 7 + y * 3) % 5 === 0;
      drawTileFrame(
        ctx,
        'courtyard',
        pillar ? 'hard_wall' : soft ? 'soft_block' : (x + y) % 2 === 0 ? 'floor_a' : 'floor_b',
      );
      ctx.restore();
    }
  }
  ctx.restore();
  const fade = ctx.createLinearGradient(0, 380, 0, 620);
  fade.addColorStop(0, 'rgba(30,27,75,1)');
  fade.addColorStop(1, 'rgba(30,27,75,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, size, 620);

  // Blast behind the crew.
  ctx.save();
  ctx.translate(size / 2 - 300, 470);
  ctx.scale(4.7, 2.4);
  drawFlameFxFrame(ctx, 'flame_center_2', '#f97316');
  ctx.restore();

  const crew: [
    CharacterId,
    number,
    number,
    number,
    'idle_down' | 'victory' | 'action_down' | 'walk_right_1',
  ][] = [
    ['kavis', 160, 650, 2.4, 'walk_right_1'],
    ['astephanie', 380, 700, 2.6, 'victory'],
    ['didigo', 640, 700, 2.6, 'action_down'],
    ['mariana', 860, 650, 2.4, 'idle_down'],
  ];
  for (const [id, x, y, s, frame] of crew) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.translate(-64, -114);
    drawChibiFrame(ctx, CHIBI_LOOKS[id], frame);
    ctx.restore();
  }
  for (const [x, y, s] of [
    [510, 820, 1.6],
    [270, 860, 1.1],
    [790, 870, 1.2],
  ] as const) {
    ctx.save();
    ctx.translate(x - 64 * s, y - 64 * s);
    ctx.scale(s, s);
    drawEntityFrame(ctx, 'bomb_std_2');
    ctx.restore();
  }
  for (const [x, y, type] of [
    [110, 900, 'fire_up'],
    [910, 905, 'bomb_kick'],
  ] as const) {
    ctx.save();
    ctx.translate(x - 48, y - 48);
    ctx.scale(0.75, 0.75);
    drawPowerupIcon(ctx, type);
    ctx.restore();
  }
  drawCoin(ctx, 640, 930, 30, 'gold');
  drawCoin(ctx, 380, 950, 22, 'silver');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = '900 190px sans-serif';
  ctx.lineWidth = 34;
  ctx.strokeStyle = '#1c1917';
  ctx.strokeText('KABUM!', size / 2, 210);
  const title = ctx.createLinearGradient(0, 130, 0, 290);
  title.addColorStop(0, '#fef08a');
  title.addColorStop(0.5, '#fb923c');
  title.addColorStop(1, '#dc2626');
  ctx.fillStyle = title;
  ctx.fillText('KABUM!', size / 2, 210);
  ctx.font = 'bold 40px sans-serif';
  ctx.fillStyle = '#fed7aa';
  ctx.fillText('poster coming soon', size / 2, 340);
  return canvas.toBuffer('image/jpeg', 88);
}

write('../assets/characters/_template/character_4x4.png', template('character'));
write('../assets/items/_template/powerups_4x4.png', template('powerups'));
write('../assets/entities/_template/bombs_4x4.png', template('bombs'));
write('../assets/entities/_template/flames_fx_4x4.png', template('flames_fx'));
write('../assets/tiles/_template/theme_4x2.png', template('tiles'));

const poster = '../../../public/kabum/poster.jpg';
if (existsSync(resolve(here, poster))) console.log('Kept the existing public/kabum/poster.jpg');
else write(poster, posterPlaceholder());
