/** Exports the 512×512 fighter, boss and boss-expressions sprite templates. Run with `yarn templates:td-fight`. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import type { Ctx2D } from '../src/renderer/mockMannequin';
import { drawBossExpressionsTemplate, drawBossTemplate, drawTemplateSheet } from '../src/renderer/template';

const here = dirname(fileURLToPath(import.meta.url));

function writeTemplate(path: string, draw: (ctx: Ctx2D) => void) {
  const out = resolve(here, path);
  const canvas = createCanvas(512, 512);
  draw(canvas.getContext('2d') as unknown as Ctx2D);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(`Wrote ${out}`);
}

writeTemplate('../assets/fighters/_template/humanoid_template_4x4.png', drawTemplateSheet);
writeTemplate('../assets/boss/big_head_template.png', drawBossTemplate);
writeTemplate('../assets/boss/big_head_expressions_template.png', drawBossExpressionsTemplate);
