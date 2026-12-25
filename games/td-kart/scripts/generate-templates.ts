/**
 * Writes TD Kart's labeled #FF00FF sprite-sheet templates (with a faint copy of the procedural art) and
 * one 1024x1024 floor guide per course. Run with `yarn templates:td-kart`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { getTrack, TRACK_IDS } from '../src/engine/tracks';
import type { ItemType } from '../src/engine/types';
import {
  type Ctx2D,
  drawItemIcon,
  drawKartFrame,
  drawObjectFrame,
  drawOfficialFrame,
  paintTemplate,
} from '../src/renderer/proceduralFallback';
import {
  type KartFrame,
  type ObjectFrame,
  OFFICIAL_CELL,
  OFFICIAL_FRAMES,
  type OfficialFrame,
  RESCUE_LINE_START,
  SHEET_LAYOUTS,
  type SheetKind,
  sheetSize,
} from '../src/renderer/sheets';
import { buildTexture } from '../src/renderer/trackBake';

const here = dirname(fileURLToPath(import.meta.url));

function write(path: string, data: Buffer): void {
  const out = resolve(here, '../assets', path);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, data);
  console.log(`Wrote ${out}`);
}

function template(kind: SheetKind): Buffer {
  const { width, height } = sheetSize(kind);
  const layout = SHEET_LAYOUTS[kind];
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d') as unknown as Ctx2D;
  paintTemplate(ctx, layout.frames, layout.cols, (frame) => {
    if (kind === 'racer') drawKartFrame(ctx, 'kavis', frame as KartFrame);
    else if (kind === 'items') drawItemIcon(ctx, frame as ItemType);
    else drawObjectFrame(ctx, frame as ObjectFrame);
  });
  return canvas.toBuffer('image/png');
}

/** Which shared dog plays each official, matching `DOGS` order in `shared/dogs.tsx`. */
const OFFICIAL_DOG: Record<OfficialFrame, string> = {
  starter: 'dog-1',
  wrong_way: 'dog-2',
  rescue: 'dog-3',
  finish_flag: 'dog-4',
};

/** The 2x2 officials guide: each dog's photo (when it exists) under the mock prop, plus the hook mark. */
async function officialsTemplate(): Promise<Buffer> {
  const { width, height } = sheetSize('officials');
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d') as unknown as Ctx2D;
  const photos = new Map<string, Awaited<ReturnType<typeof loadImage>>>();
  for (const dog of Object.values(OFFICIAL_DOG)) {
    try {
      photos.set(dog, await loadImage(resolve(here, `../../../shared/assets/dogs/${dog}.png`)));
    } catch {
      // No photo yet: the mock dog stands in.
    }
  }
  paintTemplate(
    ctx,
    OFFICIAL_FRAMES,
    2,
    (frame) => {
      const photo = photos.get(OFFICIAL_DOG[frame as OfficialFrame]);
      drawOfficialFrame(
        ctx,
        frame as OfficialFrame,
        photo
          ? (c, cx, bottom, size) =>
              c.drawImage(photo as unknown as CanvasImageSource, cx - size / 2, bottom - size, size, size)
          : undefined,
      );
    },
    {
      cell: OFFICIAL_CELL,
      marks: (frame) => {
        ctx.fillStyle = '#000';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText(OFFICIAL_DOG[frame as OfficialFrame], OFFICIAL_CELL - 4, 4);
        if (frame !== 'rescue') return;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(RESCUE_LINE_START.x, RESCUE_LINE_START.y, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('hook', RESCUE_LINE_START.x - 10, RESCUE_LINE_START.y);
      },
    },
  );
  return canvas.toBuffer('image/png');
}

/** The baked floor of a course: paint over it and save as `tracks/<id>/visual.png` (or `.jpg`). */
function trackGuide(id: (typeof TRACK_IDS)[number]): Buffer {
  const tex = buildTexture(getTrack(id));
  const canvas = createCanvas(tex.size, tex.size);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(tex.size, tex.size);
  const out = new Uint32Array(image.data.buffer);
  for (let i = 0; i < out.length; i++) {
    const slot = tex.rainbow?.[i] ?? 0;
    out[i] = slot ? tex.rainbowPalette[slot - 1] : tex.pixels[i];
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toBuffer('image/png');
}

write('racers/_template/racer_4x4.png', template('racer'));
write('items/_template/items_4x3.png', template('items'));
write('objects/_template/objects_4x5.png', template('objects'));
write('officials/_template/officials_2x2.png', await officialsTemplate());
for (const id of TRACK_IDS) write(`tracks/_template/${id}.png`, trackGuide(id));
