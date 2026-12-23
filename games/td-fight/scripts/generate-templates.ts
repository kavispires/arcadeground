/**
 * Writes `assets/fighters/_template/humanoid_template_4x4.png`: the 512×512 mannequin grid with red foot lines
 * at y = 114 and pose labels, ready to upload to an image generator. Run with `yarn templates:td-fight`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import type { Ctx2D } from '../src/renderer/mockMannequin';
import { drawTemplateSheet } from '../src/renderer/template';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../assets/fighters/_template/humanoid_template_4x4.png');

const canvas = createCanvas(512, 512);
drawTemplateSheet(canvas.getContext('2d') as unknown as Ctx2D);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, canvas.toBuffer('image/png'));
console.log(`Wrote ${out}`);
