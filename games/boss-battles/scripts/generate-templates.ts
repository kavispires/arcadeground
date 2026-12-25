/**
 * Writes Boss Battles' labeled #FF00FF sprite-sheet templates and the overworld map guide (a faint copy of the procedural art, cell
 * labels and the red y = 114 foot line). Run with `yarn templates:boss-battles`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import type { ArenaId } from '../src/engine/types';
import {
  ARENA_IDS,
  ARENA_TEMPLATE_HEIGHT,
  ARENA_TEMPLATE_WIDTH,
  arenaTemplatePath,
  paintArenaTemplate,
} from '../src/renderer/arenaArt';
import {
  MAP_HEIGHT,
  MAP_SCALE,
  MAP_TEMPLATE_PATH,
  MAP_WIDTH,
  paintMapTemplate,
} from '../src/renderer/overworldArt';
import { type Ctx2D, paintTemplate } from '../src/renderer/proceduralFallback';
import { paintPropsSheet } from '../src/renderer/propsArt';
import { type SheetKind, sheetSize, templatePath } from '../src/renderer/sheets';

const here = dirname(fileURLToPath(import.meta.url));

const KINDS: SheetKind[] = ['hero', 'boss', 'items', 'props'];

for (const kind of KINDS) {
  const { width, height } = sheetSize(kind);
  const canvas = createCanvas(width, height);
  paintTemplate(
    canvas.getContext('2d') as unknown as Ctx2D,
    kind,
    'didigo',
    kind === 'props' ? paintPropsSheet : undefined,
  );
  const out = resolve(here, '../assets', templatePath(kind));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(`Wrote ${out}`);
}

const map = createCanvas(MAP_WIDTH, MAP_HEIGHT);
const mapCtx = map.getContext('2d');
mapCtx.scale(MAP_SCALE, MAP_SCALE);
paintMapTemplate(mapCtx as unknown as Ctx2D);
const mapOut = resolve(here, '../assets', MAP_TEMPLATE_PATH);
mkdirSync(dirname(mapOut), { recursive: true });
writeFileSync(mapOut, map.toBuffer('image/png'));
console.log(`Wrote ${mapOut}`);

const arenaVariants = ARENA_IDS.flatMap((arena): { arena: ArenaId; variant: number }[] =>
  arena === 'chaos_castle' ? [0, 1, 2, 3, 4].map((variant) => ({ arena, variant })) : [{ arena, variant: 0 }],
);
for (const { arena, variant } of arenaVariants) {
  const canvas = createCanvas(ARENA_TEMPLATE_WIDTH, ARENA_TEMPLATE_HEIGHT);
  paintArenaTemplate(canvas.getContext('2d') as unknown as Ctx2D, arena, variant);
  const out = resolve(here, '../assets', arenaTemplatePath(arena, variant));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(`Wrote ${out}`);
}
