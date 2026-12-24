import { FLOOR_Y, STAGE_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { random, randomRange } from '../engine/prng';
import type { StageId } from '../engine/types';

type Ctx = CanvasRenderingContext2D;

const HORIZON_Y = 220;
const PARALLAX = [0.15, 0.35, 0.65, 1] as const;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  glow?: string;
}

interface StageArt {
  sky: [string, string, string];
  floor: [string, string];
  stripe: string;
  layers: Rect[][];
  extras: (ctx: Ctx, cameraX: number, frame: number) => void;
}

/** Layer span wide enough to cover the view at its parallax factor. */
function spanFor(factor: number): number {
  return VIEW_WIDTH + (STAGE_WIDTH - VIEW_WIDTH) * factor + 40;
}

function skyline(
  seed: number,
  factor: number,
  baseY: number,
  minH: number,
  maxH: number,
  colors: string[],
): Rect[] {
  const holder = { rngState: seed };
  const rects: Rect[] = [];
  let x = -20;
  const span = spanFor(factor);
  while (x < span) {
    const w = randomRange(holder, 24, 60);
    const h = randomRange(holder, minH, maxH);
    rects.push({ x, y: baseY - h, w, h, color: colors[Math.floor(random(holder) * colors.length)] });
    x += w + randomRange(holder, 0, 10);
  }
  return rects;
}

function windows(rects: Rect[], seed: number, color: string, density: number): Rect[] {
  const holder = { rngState: seed };
  const out: Rect[] = [];
  for (const r of rects) {
    for (let y = r.y + 6; y < r.y + r.h - 8; y += 9) {
      for (let x = r.x + 5; x < r.x + r.w - 6; x += 8) {
        if (random(holder) < density) out.push({ x, y, w: 3, h: 4, color, glow: color });
      }
    }
  }
  return out;
}

function homeStage(
  sky: StageArt['sky'],
  floor: StageArt['floor'],
  silhouette: string,
  accent: string,
  draw: (ctx: Ctx, x: number, frame: number) => void,
): StageArt {
  return {
    sky,
    floor,
    stripe: accent,
    layers: [skyline(71, 0.15, 187, 20, 72, [sky[0], sky[1]]), [], [], []],
    extras: (ctx, cam, frame) => {
      ctx.fillStyle = silhouette;
      ctx.fillRect(0, 204, VIEW_WIDTH, 16);
      for (let x = -36; x < spanFor(0.65); x += 103) {
        ctx.save();
        ctx.fillStyle = silhouette;
        ctx.strokeStyle = accent;
        draw(ctx, x - cam * 0.65, frame + x);
        ctx.restore();
      }
    },
  };
}

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function seeded(seed: number) {
  return { rngState: seed };
}

function cone(ctx: Ctx, x: number, angle: number, length: number, spread: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x + Math.sin(angle - spread) * length, Math.cos(angle - spread) * length);
  ctx.lineTo(x + Math.sin(angle + spread) * length, Math.cos(angle + spread) * length);
  ctx.closePath();
  ctx.fill();
}

/** Shelf contents (games, dollar-store stock) generated once per stage. */
function stock(seed: number, count: number, colors: string[]) {
  const holder = seeded(seed);
  return Array.from({ length: count }, () => ({
    w: randomRange(holder, 5, 11),
    h: randomRange(holder, 8, 17),
    color: colors[Math.floor(random(holder) * colors.length)],
  }));
}

function shelfRow(
  ctx: Ctx,
  items: ReturnType<typeof stock>,
  x: number,
  y: number,
  width: number,
  from: number,
) {
  let cx = x;
  for (let i = from; cx < x + width - 4; i++) {
    const item = items[i % items.length];
    const w = Math.min(item.w, x + width - cx);
    ctx.fillStyle = item.color;
    ctx.fillRect(cx, y - item.h, w - 1, item.h);
    cx += w;
  }
}

function karaoke(): StageArt {
  return {
    sky: ['#4a1772', '#24103d', '#0b0616'],
    floor: ['#2a1840', '#221334'],
    stripe: '#f0abfc',
    layers: [[], [], [], []],
    extras: (ctx, cam, frame) => {
      const swing = Math.sin(frame / 45) * 0.45;
      ctx.globalAlpha = 0.16;
      cone(ctx, 90 - cam * 0.2, swing, 260, 0.16, '#f472b6');
      cone(ctx, 390 - cam * 0.2, -swing, 260, 0.16, '#22d3ee');
      cone(ctx, 240 - cam * 0.2, swing * 0.6, 260, 0.12, '#facc15');
      ctx.globalAlpha = 1;
      // Disco ball.
      const bx = 240 - cam * 0.1;
      ctx.strokeStyle = '#71717a';
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx, 16);
      ctx.stroke();
      ctx.fillStyle = '#a1a1aa';
      oval(ctx, bx, 28, 12, 12);
      for (let i = 0; i < 10; i++) {
        const lit = (i + Math.floor(frame / 6)) % 5 === 0;
        ctx.fillStyle = lit ? '#ffffff' : i % 2 ? '#d4d4d8' : '#71717a';
        ctx.fillRect(bx - 10 + (i % 5) * 4, 21 + Math.floor(i / 5) * 6, 3, 4);
      }
      // Lyrics screen.
      const sx = 240 - cam * 0.35;
      ctx.fillStyle = '#18181b';
      ctx.fillRect(sx - 80, 66, 160, 84);
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(sx - 74, 72, 148, 72);
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 80, 66, 160, 84);
      ctx.font = 'bold 12px "Avenir Next", sans-serif';
      ctx.textAlign = 'center';
      const lines = ['♪ EU NÃO VOU ♪', 'TE CONTAR PORQUÊ'];
      const progress = (frame % 150) / 150;
      lines.forEach((line, row) => {
        const y = 100 + row * 22;
        ctx.fillStyle = '#e0e7ff';
        ctx.fillText(line, sx, y);
        if (row === Math.floor(frame / 150) % 2) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(sx - 70, y - 12, 140 * progress, 16);
          ctx.clip();
          ctx.fillStyle = '#facc15';
          ctx.fillText(line, sx, y);
          ctx.restore();
        }
      });
      // Neon sign, speakers, mic stands and the little stage.
      const off = cam * 0.65;
      const flicker = Math.floor(frame / 7) % 13 !== 0;
      ctx.font = 'bold 20px "Avenir Next Condensed", sans-serif';
      ctx.fillStyle = flicker ? '#f472b6' : '#6b2148';
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = flicker ? 10 : 0;
      ctx.fillText('KARAOKE', 560 - off, 58);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(0, 196, VIEW_WIDTH, 24);
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(0, 196, VIEW_WIDTH, 2);
      for (let x = -40; x < spanFor(0.65); x += 210) {
        const px = x - off;
        ctx.fillStyle = '#0f0f12';
        ctx.fillRect(px, 140, 34, 56);
        ctx.fillStyle = '#3f3f46';
        const thump = 9 + (frame % 20 < 3 ? 2 : 0);
        oval(ctx, px + 17, 176, thump, thump);
        oval(ctx, px + 17, 153, 6, 6);
        const mx = px + 110;
        ctx.fillStyle = '#d4d4d8';
        ctx.fillRect(mx, 148, 2, 48);
        ctx.fillRect(mx - 8, 194, 18, 2);
        ctx.fillStyle = '#27272a';
        oval(ctx, mx + 1, 146, 4, 5);
      }
    },
  };
}

function gameRoom(): StageArt {
  const games = stock(61, 41, ['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#7e22ce', '#0f766e', '#ea580c']);
  return {
    sky: ['#8a5a33', '#6b4226', '#2f1c10'],
    floor: ['#5b3a22', '#4d311c'],
    stripe: '#2b1a0e',
    layers: [[], [], [], []],
    extras: (ctx, cam, frame) => {
      // Wallpaper stripes.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
      for (let x = -((cam * 0.15) % 24); x < VIEW_WIDTH; x += 24) ctx.fillRect(x, 0, 10, 204);
      // Fantasy map poster with a dotted quest route.
      const mx = 250 - cam * 0.35;
      ctx.fillStyle = '#3f2a17';
      ctx.fillRect(mx - 62, 40, 124, 82);
      ctx.fillStyle = '#e8d5a9';
      ctx.fillRect(mx - 57, 45, 114, 72);
      ctx.fillStyle = '#7aa56b';
      oval(ctx, mx - 22, 78, 26, 18);
      oval(ctx, mx + 30, 90, 18, 14);
      ctx.strokeStyle = '#7f1d1d';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mx - 40, 100);
      ctx.quadraticCurveTo(mx, 52, mx + 34, 86);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = '#b91c1c';
      ctx.textAlign = 'center';
      ctx.fillText('✕', mx + 34, 90);
      // Hanging lamp glow.
      const lx = 120 - cam * 0.35;
      const glow = ctx.createRadialGradient(lx, 40, 4, lx, 60, 120);
      glow.addColorStop(0, `rgba(253, 224, 138, ${0.45 + Math.sin(frame / 9) * 0.04})`);
      glow.addColorStop(1, 'rgba(253, 224, 138, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, VIEW_WIDTH, 204);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(lx - 1, 0, 2, 30);
      ctx.beginPath();
      ctx.moveTo(lx - 14, 42);
      ctx.lineTo(lx, 28);
      ctx.lineTo(lx + 14, 42);
      ctx.fill();
      // Bookshelves of board games and a gaming table with a rolling d20.
      const off = cam * 0.65;
      for (let x = -30, n = 0; x < spanFor(0.65); x += 190, n++) {
        const sx = x - off;
        ctx.fillStyle = '#3b2412';
        ctx.fillRect(sx, 96, 92, 112);
        ctx.fillStyle = '#24160b';
        ctx.fillRect(sx + 5, 101, 82, 102);
        for (let row = 0; row < 3; row++) {
          shelfRow(ctx, games, sx + 6, 132 + row * 34, 80, n * 7 + row * 5);
          ctx.fillStyle = '#3b2412';
          ctx.fillRect(sx + 5, 132 + row * 34, 82, 4);
        }
        const tx = sx + 140;
        ctx.fillStyle = '#4a2c16';
        ctx.fillRect(tx - 30, 186, 4, 22);
        ctx.fillRect(tx + 26, 186, 4, 22);
        ctx.fillStyle = '#166534';
        ctx.fillRect(tx - 36, 180, 72, 8);
        ctx.fillStyle = '#facc15';
        oval(ctx, tx - 16, 177, 3, 3);
        ctx.fillStyle = '#ef4444';
        oval(ctx, tx + 2, 177, 3, 3);
        const roll = frame / 12 + n;
        const bounce = Math.abs(Math.sin(frame / 18 + n)) * 10;
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = roll + (k * Math.PI) / 3;
          const px = tx + 18 + Math.cos(a) * 6;
          const py = 170 - bounce + Math.sin(a) * 6;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 6px sans-serif';
        ctx.fillText('20', tx + 18, 172 - bounce);
      }
    },
  };
}

function beach(): StageArt {
  return {
    sky: ['#e0f2fe', '#7dd3fc', '#0284c7'],
    floor: ['#f2d29b', '#e8c487'],
    stripe: '#d4a55f',
    layers: [[], [], [], []],
    extras: (ctx, cam, frame) => {
      const sun = ctx.createRadialGradient(390 - cam * 0.05, 44, 6, 390 - cam * 0.05, 44, 60);
      sun.addColorStop(0, '#fffbeb');
      sun.addColorStop(0.3, '#fde047');
      sun.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(320 - cam * 0.05, 0, 140, 110);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 170 + frame * 0.15 - cam * 0.1) % 640) - 80;
        oval(ctx, x, 40 + i * 13, 26, 8);
        oval(ctx, x + 18, 35 + i * 13, 18, 9);
      }
      // Island, sea, waves and the shoreline foam.
      ctx.fillStyle = '#0f766e';
      oval(ctx, 120 - cam * 0.15, 168, 70, 14);
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(0, 166, VIEW_WIDTH, 40);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.2;
      for (let row = 0; row < 4; row++) {
        ctx.beginPath();
        for (let x = 0; x <= VIEW_WIDTH; x += 8) {
          const y = 172 + row * 9 + Math.sin((x + cam * (0.3 + row * 0.1)) / 16 + frame / 14 + row) * 1.6;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      const surge = Math.sin(frame / 40) * 3;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 203 + surge, VIEW_WIDTH, 3);
      ctx.fillStyle = '#f2d29b';
      ctx.fillRect(0, 206 + surge, VIEW_WIDTH, 20);
      // Seagulls.
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const gx = ((frame * (0.6 + i * 0.2) + i * 160) % 560) - 40;
        const gy = 70 + i * 18 + Math.sin(frame / 15 + i) * 4;
        const flap = Math.sin(frame / 5 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(gx - 6, gy - flap);
        ctx.lineTo(gx, gy);
        ctx.lineTo(gx + 6, gy - flap);
        ctx.stroke();
      }
      // Palms, Mariana's black-and-red umbrella and a sandcastle.
      const off = cam * 0.65;
      for (let x = 20, n = 0; x < spanFor(0.65); x += 230, n++) {
        const px = x - off;
        const sway = Math.sin(frame / 50 + n) * 3;
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(px, 214);
        ctx.quadraticCurveTo(px + 14, 160, px + 6 + sway, 108);
        ctx.stroke();
        ctx.fillStyle = '#15803d';
        for (let k = 0; k < 6; k++) {
          const a = -Math.PI / 2 + (k - 2.5) * 0.55;
          ctx.beginPath();
          ctx.ellipse(px + 6 + sway + Math.cos(a) * 18, 108 + Math.sin(a) * 6 + 6, 22, 5, a, 0, Math.PI * 2);
          ctx.fill();
        }
        const ux = px + 120;
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(ux, 166, 2, 46);
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = k % 2 ? '#111827' : '#dc2626';
          ctx.beginPath();
          ctx.moveTo(ux + 1, 166);
          ctx.arc(ux + 1, 172, 30, Math.PI + (k * Math.PI) / 6, Math.PI + ((k + 1) * Math.PI) / 6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(ux - 26, 210, 34, 5);
        ctx.fillStyle = '#d6a45c';
        ctx.fillRect(px + 180, 200, 22, 12);
        ctx.fillRect(px + 185, 191, 12, 9);
        ctx.fillRect(px + 182, 197, 3, 3);
        ctx.fillRect(px + 199, 197, 3, 3);
      }
    },
  };
}

function dollarStore(): StageArt {
  const goods = stock(81, 53, [
    '#ef4444',
    '#f59e0b',
    '#22c55e',
    '#3b82f6',
    '#a855f7',
    '#ec4899',
    '#14b8a6',
    '#facc15',
  ]);
  return {
    sky: ['#f4f4f5', '#d4d4d8', '#71717a'],
    floor: ['#e4e4e7', '#d4d4d8'],
    stripe: '#a1a1aa',
    layers: [[], [], [], []],
    extras: (ctx, cam, frame) => {
      // Fluorescent ceiling lights; one never quite works.
      const off15 = cam * 0.15;
      for (let x = -((off15 % 120) + 120); x < VIEW_WIDTH + 120; x += 120) {
        const broken = (Math.floor((x + off15) / 120) & 3) === 2;
        const on = !broken || frame % 53 > 8;
        ctx.fillStyle = on ? '#f8fafc' : '#9ca3af';
        if (on) {
          ctx.shadowColor = '#e0f2fe';
          ctx.shadowBlur = 8;
        }
        ctx.fillRect(x, 8, 70, 5);
        ctx.shadowBlur = 0;
      }
      // Purple "$1.99" banner with balloons.
      const bx = 240 - cam * 0.35;
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(bx - 110, 30, 220, 34);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 22px "Avenir Next Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('$1.99', bx, 55);
      for (const [dx, color] of [
        [-128, '#a855f7'],
        [128, '#ec4899'],
      ] as const) {
        const by = 46 + Math.sin(frame / 20 + dx) * 4;
        ctx.strokeStyle = '#52525b';
        ctx.beginPath();
        ctx.moveTo(bx + dx, by + 10);
        ctx.lineTo(bx + dx, by + 40);
        ctx.stroke();
        ctx.fillStyle = color;
        oval(ctx, bx + dx, by, 9, 11);
      }
      // Gondola shelves full of stuff, each shelf with $1.99 tags.
      const off = cam * 0.65;
      for (let x = -20, n = 0; x < spanFor(0.65); x += 140, n++) {
        const sx = x - off;
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(sx, 92, 108, 116);
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(sx + 4, 96, 100, 110);
        for (let row = 0; row < 4; row++) {
          const y = 122 + row * 27;
          shelfRow(ctx, goods, sx + 6, y, 96, n * 11 + row * 7);
          ctx.fillStyle = '#6b7280';
          ctx.fillRect(sx + 4, y, 100, 3);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(sx + 37, y + 3, 20, 6);
          ctx.fillStyle = '#111827';
          ctx.font = 'bold 6px sans-serif';
          ctx.fillText('$1.99', sx + 47, y + 8);
        }
      }
      // A runaway shopping cart rolling along the front.
      const cx = ((((frame * 0.5 - cam * 0.65) % 700) + 700) % 700) - 110;
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx, 192, 30, 14);
      ctx.beginPath();
      ctx.moveTo(cx, 192);
      ctx.lineTo(cx - 6, 186);
      ctx.moveTo(cx + 5, 199);
      ctx.lineTo(cx + 25, 199);
      ctx.stroke();
      ctx.fillStyle = '#27272a';
      oval(ctx, cx + 5, 210, 2.5, 2.5);
      oval(ctx, cx + 25, 210, 2.5, 2.5);
    },
  };
}

function buildStage(id: StageId): StageArt {
  switch (id) {
    case 'kavis':
      return karaoke();
    case 'marcelo':
      return gameRoom();
    case 'mariana':
      return beach();
    case 'astephanie':
      return dollarStore();
    case 'canopy':
      return homeStage(
        ['#8ac547', '#327d45', '#092f38'],
        ['#305638', '#234431'],
        '#143d2b',
        '#a3e635',
        (ctx, x, frame) => {
          ctx.fillRect(x - 6, 82, 13, 135);
          oval(ctx, x, 94, 51, 26);
          oval(ctx, x + 24, 114, 39, 19);
          ctx.fillStyle = '#d9f99d';
          oval(ctx, x + 26 + Math.sin(frame / 31) * 9, 155 + Math.sin(frame / 20) * 11, 2, 2);
        },
      );
    case 'flaviane':
      return homeStage(
        ['#f8bc6d', '#a85058', '#411e42'],
        ['#644031', '#523028'],
        '#43263f',
        '#fde047',
        (ctx, x, frame) => {
          ctx.fillRect(x - 42, 150, 84, 55);
          ctx.lineWidth = 3;
          ctx.strokeRect(x - 16, 157, 26, 19);
          ctx.strokeRect(x + 10, 161, 8, 8);
          ctx.fillStyle = '#fef3c7';
          const rise = ((frame + 360) % 70) / 70;
          ctx.globalAlpha = 1 - rise;
          oval(ctx, x - 5, 151 - rise * 31, 4 + rise * 4, 3);
        },
      );
    case 'harbor':
      return homeStage(
        ['#63e6d6', '#177c96', '#12436b'],
        ['#335f65', '#284b59'],
        '#194f60',
        '#5eead4',
        (ctx, x, frame) => {
          ctx.fillStyle = '#145c79';
          ctx.fillRect(x - 52, 169, 104, 35);
          ctx.fillStyle = '#23455b';
          ctx.fillRect(x - 8, 118, 16, 98);
          ctx.fillRect(x - 8, 118, 42, 6);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 32, 123);
          ctx.lineTo(x + 32, 155 + Math.sin(frame / 55) * 8);
          ctx.moveTo(x - 41, 186);
          ctx.lineTo(x - 20, 186);
          ctx.stroke();
        },
      );
    case 'ruins':
      return homeStage(
        ['#853752', '#3b263c', '#141420'],
        ['#3d3039', '#271f2d'],
        '#201925',
        '#fb7185',
        (ctx, x, frame) => {
          ctx.fillRect(x - 29, 126, 14, 92);
          ctx.fillRect(x + 17, 126, 14, 92);
          ctx.lineWidth = 14;
          ctx.strokeStyle = '#201925';
          ctx.beginPath();
          ctx.arc(x + 1, 128, 23, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = '#fb7185';
          oval(ctx, x + 1, 161, 3, 5 + Math.sin(frame / 6) * 2);
        },
      );
    case 'didigo':
      return homeStage(
        ['#295fd1', '#233785', '#10172d'],
        ['#333d65', '#242e50'],
        '#161f4e',
        '#93c5fd',
        (ctx, x, frame) => {
          ctx.fillRect(x - 23, 128, 46, 85);
          ctx.strokeRect(x - 18, 135, 36, 61);
          ctx.beginPath();
          ctx.moveTo(x - 6, 134);
          ctx.lineTo(x + Math.sin(frame / 3) * 14, 153);
          ctx.lineTo(x - 7, 168);
          ctx.lineTo(x + 9, 192);
          ctx.stroke();
        },
      );
    case 'drica':
      return homeStage(
        ['#f39750', '#884267', '#251c48'],
        ['#60403e', '#462e3d'],
        '#302238',
        '#fdba74',
        (ctx, x, frame) => {
          ctx.fillRect(x - 3, 118, 6, 96);
          ctx.fillRect(x - 31, 118, 34, 3);
          ctx.fillStyle = '#f97316';
          oval(ctx, x - 28, 141 + Math.sin(frame / 25) * 2, 12, 9);
          ctx.fillStyle = '#ffedd5';
          ctx.fillRect(x - 34, 138, 4, 3);
          ctx.fillRect(x - 25, 138, 4, 3);
          ctx.fillStyle = '#302238';
          oval(ctx, x + 25, 193, 21, 14);
          ctx.strokeRect(x + 9, 179, 32, 4);
        },
      );
    case 'sanctum':
      return homeStage(
        ['#9770d8', '#593997', '#231646'],
        ['#483762', '#36274f'],
        '#35215d',
        '#e9d5ff',
        (ctx, x, frame) => {
          const y = 124 + Math.sin(frame / 26) * 9;
          ctx.fillRect(x - 18, 179, 36, 38);
          ctx.fillStyle = '#a855f7';
          ctx.beginPath();
          ctx.moveTo(x, y - 25);
          ctx.lineTo(x + 15, y);
          ctx.lineTo(x, y + 25);
          ctx.lineTo(x - 15, y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        },
      );
    case 'maris':
      return homeStage(
        ['#ffd1ad', '#d97576', '#703c69'],
        ['#af6253', '#955147'],
        '#8c4a60',
        '#ffe4e6',
        (ctx, x) => {
          ctx.fillRect(x - 43, 102, 86, 74);
          ctx.strokeRect(x - 39, 106, 78, 64);
          ctx.fillStyle = '#ffddba';
          oval(ctx, x + 15, 139, 12, 12);
          ctx.fillStyle = '#93334e';
          ctx.fillRect(x - 35, 191, 70, 5);
          ctx.fillRect(x - 31, 196, 4, 14);
          ctx.fillRect(x + 27, 196, 4, 14);
          ctx.strokeRect(x - 32, 181, 21, 10);
        },
      );
    case 'bia':
      return homeStage(
        ['#38bdf8', '#1d4ed8', '#0f172a'],
        ['#16a34a', '#15803d'],
        '#14532d',
        '#f9a8d4',
        (ctx, x, frame) => {
          // A goal with its net, and a floodlight blinking on above it.
          ctx.fillRect(x - 46, 152, 4, 62);
          ctx.fillRect(x + 42, 152, 4, 62);
          ctx.fillRect(x - 46, 152, 92, 4);
          ctx.strokeStyle = 'rgba(240,253,244,0.35)';
          ctx.lineWidth = 1;
          for (let i = 1; i < 8; i++) {
            ctx.beginPath();
            ctx.moveTo(x - 46 + i * 11.5, 156);
            ctx.lineTo(x - 46 + i * 11.5, 214);
            ctx.moveTo(x - 42, 156 + i * 7.5);
            ctx.lineTo(x + 42, 156 + i * 7.5);
            ctx.stroke();
          }
          ctx.fillRect(x + 70, 84, 4, 130);
          ctx.fillStyle = frame % 240 < 200 ? '#fef9c3' : '#fde68a';
          ctx.fillRect(x + 60, 76, 24, 10);
        },
      );
    case 'backyard': {
      const hills = skyline(11, 0.15, 170, 20, 50, ['#7c5a8c', '#8a6292']);
      const trees = skyline(12, 0.35, 190, 30, 70, ['#3f5a3a', '#4b6a40', '#36502f']);
      const fence: Rect[] = [];
      for (let x = 0; x < spanFor(0.65); x += 14)
        fence.push({ x, y: 168, w: 12, h: 52, color: x % 28 ? '#b4794a' : '#a86d40' });
      return {
        sky: ['#f59e0b', '#f97368', '#7c3aed'],
        floor: ['#5f9b45', '#4f8a3a'],
        stripe: '#c4a47a',
        layers: [hills, trees, fence, []],
        extras: (ctx, cam, frame) => {
          // Sun, string lights and a grill.
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(360 - cam * 0.05, 120, 26, 0, Math.PI * 2);
          ctx.fill();
          const off = cam * 0.65;
          ctx.strokeStyle = '#2b1d14';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let x = -off; x < VIEW_WIDTH + 40; x += 60) {
            ctx.moveTo(x, 150);
            ctx.quadraticCurveTo(x + 30, 166, x + 60, 150);
          }
          ctx.stroke();
          for (let x = -off + 6; x < VIEW_WIDTH + 40; x += 12) {
            const sag = Math.sin((((x + off) % 60) / 60) * Math.PI) * 11;
            const on = (Math.floor((x + off) / 12) + Math.floor(frame / 20)) % 3 !== 0;
            ctx.fillStyle = on
              ? ['#fde047', '#f472b6', '#67e8f9'][Math.floor((x + off) / 12) % 3]
              : '#5b4636';
            ctx.beginPath();
            ctx.arc(x, 151 + sag, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          const gx = 620 - cam;
          ctx.fillStyle = '#1f1f23';
          ctx.fillRect(gx, 196, 34, 14);
          ctx.fillRect(gx + 4, 210, 3, 18);
          ctx.fillRect(gx + 27, 210, 3, 18);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          for (let i = 0; i < 3; i++) {
            const t = ((frame + i * 25) % 75) / 75;
            ctx.beginPath();
            ctx.arc(gx + 17 + Math.sin(t * 6 + i) * 4, 192 - t * 40, 3 + t * 4, 0, Math.PI * 2);
            ctx.fill();
          }
        },
      };
    }
    case 'rooftop': {
      const far = skyline(21, 0.15, 190, 40, 110, ['#1e1b4b', '#24205a', '#2e1065']);
      const mid = skyline(22, 0.35, 200, 30, 80, ['#312e81', '#3b0764', '#1e3a8a']);
      return {
        sky: ['#0f0a2e', '#4c1d95', '#db2777'],
        floor: ['#4b5563', '#3f4753'],
        stripe: '#64748b',
        layers: [far, [...mid, ...windows(mid, 23, '#fbbf24', 0.25)], [], []],
        extras: (ctx, cam, frame) => {
          const off = cam * 0.65;
          const flicker = Math.floor(frame / 8) % 9 !== 0;
          ctx.fillStyle = '#111827';
          ctx.fillRect(120 - off, 140, 120, 54);
          ctx.fillStyle = flicker ? '#f472b6' : '#7e2252';
          ctx.font = 'bold 22px "Avenir Next Condensed", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('ARCADE', 180 - off, 168);
          ctx.fillStyle = '#22d3ee';
          ctx.font = 'bold 11px "Avenir Next", sans-serif';
          ctx.fillText('★ INSERT COIN ★', 180 - off, 186);
          ctx.fillStyle = '#374151';
          for (const vx of [420, 520, 640]) {
            ctx.fillRect(vx - off, 196, 22, 24);
            ctx.fillStyle = '#4b5563';
            ctx.fillRect(vx - 3 - off, 192, 28, 5);
            ctx.fillStyle = '#374151';
          }
        },
      };
    }
    case 'boardwalk': {
      const palms = skyline(31, 0.65, 220, 50, 90, ['#1f1b2e']);
      return {
        sky: ['#fb923c', '#f472b6', '#6d28d9'],
        floor: ['#a16207', '#92570a'],
        stripe: '#6b3d0a',
        layers: [[], [], [], []],
        extras: (ctx, cam, frame) => {
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(240 - cam * 0.05, 176, 34, Math.PI, 0);
          ctx.fill();
          // Ocean.
          ctx.fillStyle = '#1e3a8a';
          ctx.fillRect(0, 176, VIEW_WIDTH, 44);
          ctx.strokeStyle = 'rgba(253, 230, 138, 0.6)';
          ctx.lineWidth = 1.2;
          for (let row = 0; row < 5; row++) {
            ctx.beginPath();
            const y = 182 + row * 8;
            for (let x = 0; x <= VIEW_WIDTH; x += 8) {
              const yy = y + Math.sin((x + cam * (0.2 + row * 0.1)) / 14 + frame / 20 + row) * 1.5;
              if (x === 0) ctx.moveTo(x, yy);
              else ctx.lineTo(x, yy);
            }
            ctx.stroke();
          }
          // Ferris wheel.
          const fx = 380 - cam * 0.35;
          ctx.strokeStyle = '#312e81';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(fx, 120, 46, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + frame / 240;
            ctx.beginPath();
            ctx.moveTo(fx, 120);
            ctx.lineTo(fx + Math.cos(a) * 46, 120 + Math.sin(a) * 46);
            ctx.stroke();
            ctx.fillStyle = ['#f472b6', '#facc15', '#22d3ee'][i % 3];
            ctx.fillRect(fx + Math.cos(a) * 46 - 4, 120 + Math.sin(a) * 46, 8, 7);
          }
          ctx.beginPath();
          ctx.moveTo(fx - 30, 178);
          ctx.lineTo(fx, 120);
          ctx.lineTo(fx + 30, 178);
          ctx.stroke();
          // Palm silhouettes.
          const off = cam * 0.65;
          for (const p of palms.filter((_, i) => i % 3 === 0)) {
            const x = p.x - off;
            ctx.strokeStyle = '#1f1b2e';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(x, 222);
            ctx.quadraticCurveTo(x + 8, 222 - p.h / 2, x + 4, p.y);
            ctx.stroke();
            ctx.fillStyle = '#1f1b2e';
            for (let k = 0; k < 5; k++) {
              const a = -Math.PI / 2 + (k - 2) * 0.6;
              ctx.beginPath();
              ctx.ellipse(x + 4 + Math.cos(a) * 14, p.y + Math.sin(a) * 6 + 4, 16, 4, a, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
      };
    }
    case 'downtown': {
      const far = skyline(41, 0.15, 180, 40, 100, ['#334155', '#3b4252']);
      const shops = skyline(42, 0.65, 220, 70, 100, ['#7f1d1d', '#92400e', '#78350f', '#7c2d12']);
      return {
        sky: ['#1e293b', '#475569', '#94a3b8'],
        floor: ['#3f3f46', '#36363c'],
        stripe: '#facc15',
        layers: [
          far,
          windows(far, 43, '#fef3c7', 0.2),
          [...shops, ...windows(shops, 44, '#fde68a', 0.12)],
          [],
        ],
        extras: (ctx, cam, frame) => {
          const off = cam;
          // Parked cars on the curb line.
          for (const [x, color] of [
            [90, '#2563eb'],
            [470, '#dc2626'],
            [700, '#16a34a'],
          ] as const) {
            const cx = x - off * 0.65;
            ctx.fillStyle = color;
            ctx.fillRect(cx, 204, 56, 14);
            ctx.fillRect(cx + 10, 194, 34, 11);
            ctx.fillStyle = '#93c5fd';
            ctx.fillRect(cx + 14, 196, 12, 7);
            ctx.fillRect(cx + 29, 196, 12, 7);
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.arc(cx + 12, 219, 5, 0, Math.PI * 2);
            ctx.arc(cx + 44, 219, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          // Flickering street lamp.
          const lx = 400 - off;
          ctx.fillStyle = '#1f2937';
          ctx.fillRect(lx, 120, 4, 110);
          ctx.fillRect(lx - 14, 118, 18, 4);
          const on = frame % 97 > 6 && frame % 97 < 90;
          if (on) {
            const g = ctx.createRadialGradient(lx - 12, 124, 2, lx - 12, 160, 70);
            g.addColorStop(0, 'rgba(253, 230, 138, 0.55)');
            g.addColorStop(1, 'rgba(253, 230, 138, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(lx - 18, 124);
            ctx.lineTo(lx - 60, 236);
            ctx.lineTo(lx + 36, 236);
            ctx.lineTo(lx - 6, 124);
            ctx.fill();
          }
          ctx.fillStyle = on ? '#fef08a' : '#57534e';
          ctx.fillRect(lx - 16, 121, 10, 5);
        },
      };
    }
    case 'cosmic': {
      const holder = { rngState: 51 };
      const pillars: Rect[] = [];
      for (let i = 0; i < 9; i++) {
        pillars.push({
          x: randomRange(holder, 0, spanFor(0.35)),
          y: randomRange(holder, 40, 150),
          w: randomRange(holder, 10, 26),
          h: randomRange(holder, 30, 80),
          color: ['#6d28d9', '#4338ca', '#a21caf'][i % 3],
          glow: '#c084fc',
        });
      }
      const stars: Rect[] = [];
      for (let i = 0; i < 70; i++) {
        stars.push({
          x: randomRange(holder, 0, spanFor(0.15)),
          y: randomRange(holder, 0, 200),
          w: 1.5,
          h: 1.5,
          color: '#e0e7ff',
        });
      }
      return {
        sky: ['#030014', '#1e1b4b', '#3b0764'],
        floor: ['#1e1b4b', '#4c1d95'],
        stripe: '#a855f7',
        layers: [stars, pillars, [], []],
        extras: (ctx, cam, frame) => {
          const pulse = 0.18 + Math.sin(frame / 30) * 0.08;
          const g = ctx.createRadialGradient(240 - cam * 0.2, 200, 10, 240 - cam * 0.2, 200, 160);
          g.addColorStop(0, `rgba(216, 180, 254, ${pulse})`);
          g.addColorStop(1, 'rgba(216, 180, 254, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
        },
      };
    }
  }
}

const cache = new Map<StageId, StageArt>();

function art(id: StageId): StageArt {
  let found = cache.get(id);
  if (!found) {
    found = buildStage(id);
    cache.set(id, found);
  }
  return found;
}

function drawFloor(ctx: Ctx, a: StageArt, cameraX: number, stageId: StageId, frame: number): void {
  const top = HORIZON_Y;
  const bottom = VIEW_HEIGHT;
  const center = VIEW_WIDTH / 2;
  // Bands from far to near.
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    const y0 = top + ((bottom - top) * i) / bands;
    const y1 = top + ((bottom - top) * (i + 1)) / bands;
    ctx.fillStyle = a.floor[i % 2];
    ctx.fillRect(0, y0, VIEW_WIDTH, y1 - y0 + 0.5);
  }
  // Converging stripes: world x maps to screen with a scale that grows toward the viewer.
  const project = (worldX: number, scale: number) => center + (worldX - cameraX - center) * scale;
  ctx.strokeStyle = a.stripe;
  ctx.globalAlpha = stageId === 'downtown' ? 0.5 : 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let wx = -400; wx <= STAGE_WIDTH + 400; wx += 40) {
    ctx.moveTo(project(wx, 0.9), top);
    ctx.lineTo(project(wx, 1.45), bottom);
  }
  ctx.stroke();
  if (stageId === 'cosmic') {
    // Pulsing checkerboard.
    ctx.globalAlpha = 0.18 + 0.1 * Math.sin(frame / 20);
    ctx.fillStyle = '#c084fc';
    for (let row = 0; row < bands; row++) {
      const y0 = top + ((bottom - top) * row) / bands;
      const y1 = top + ((bottom - top) * (row + 1)) / bands;
      const s0 = 0.9 + 0.55 * (row / bands);
      const s1 = 0.9 + 0.55 * ((row + 1) / bands);
      for (let wx = -400 + (row % 2) * 40; wx <= STAGE_WIDTH + 400; wx += 80) {
        ctx.beginPath();
        ctx.moveTo(project(wx, s0), y0);
        ctx.lineTo(project(wx + 40, s0), y0);
        ctx.lineTo(project(wx + 40, s1), y1);
        ctx.lineTo(project(wx, s1), y1);
        ctx.fill();
      }
    }
  }
  if (stageId === 'downtown') {
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#facc15';
    for (let wx = -400; wx <= STAGE_WIDTH + 400; wx += 70) {
      ctx.fillRect(project(wx, 1.2), 254, 26, 2);
    }
  }
  ctx.globalAlpha = 1;
  // Soft horizon shade.
  const g = ctx.createLinearGradient(0, top, 0, top + 14);
  g.addColorStop(0, 'rgba(0,0,0,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, VIEW_WIDTH, 14);
}

/** Draws the full background (sky, 4 parallax layers, floor) for the given camera. */
export function drawStage(ctx: Ctx, stageId: StageId, cameraX: number, frame: number): void {
  const a = art(stageId);
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  sky.addColorStop(0, a.sky[2]);
  sky.addColorStop(0.6, a.sky[1]);
  sky.addColorStop(1, a.sky[0]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, HORIZON_Y);

  a.layers.forEach((layer, index) => {
    const off = cameraX * PARALLAX[index];
    for (const r of layer) {
      const x = r.x - off;
      if (x + r.w < -2 || x > VIEW_WIDTH + 2) continue;
      if (r.glow) {
        ctx.shadowColor = r.glow;
        ctx.shadowBlur = 6;
      }
      ctx.fillStyle = r.color;
      ctx.fillRect(x, r.y, r.w, r.h);
      ctx.shadowBlur = 0;
    }
  });
  a.extras(ctx, cameraX, frame);
  drawFloor(ctx, a, cameraX, stageId, frame);
}

/** Ground shadow that shrinks as the caster rises. */
export function drawShadow(ctx: Ctx, screenX: number, height: number, width = 26): void {
  const k = Math.max(0.35, 1 - height / 160);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * k})`;
  ctx.beginPath();
  ctx.ellipse(screenX, FLOOR_Y + 1, width * k, 5 * k, 0, 0, Math.PI * 2);
  ctx.fill();
}
