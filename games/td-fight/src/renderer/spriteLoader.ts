import { loadedImage, loadImage } from '@shared/preload';
import { getFighter } from '../engine/fighters';
import type { CombatantId, FighterAppearance } from '../engine/types';
import { BOSS_EXPRESSIONS, type BossExpression } from './bossExpression';
import { chromaKey, hasMagentaBackground } from './chroma';
import { type Ctx2D, drawMannequinSheet } from './mockMannequin';

export const SHEET_SIZE = 512;

const SHEET_URLS = import.meta.glob('../../assets/fighters/*/sheet.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const BOSS_URLS = import.meta.glob('../../assets/boss/head.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const BOSS_FACES_URLS = import.meta.glob('../../assets/boss/expressions.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export type SheetVariant = 'base' | 'alt' | 'flash';

export interface FighterSheets {
  custom: boolean;
  base: HTMLCanvasElement;
  alt: HTMLCanvasElement;
  flash: HTMLCanvasElement;
}

function canvas(size = SHEET_SIZE): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

/** Every sprite sheet and boss head, for the loading screen to fetch before the title appears. */
export const SPRITE_ASSET_URLS: readonly string[] = [
  ...Object.values(SHEET_URLS),
  ...Object.values(BOSS_URLS),
  ...Object.values(BOSS_FACES_URLS),
];

/** Runs `use` now when the image is already cached (preloaded), otherwise once it arrives. */
function withImage(url: string, use: (img: HTMLImageElement) => void): void {
  const ready = loadedImage(url);
  if (ready) use(ready);
  else
    loadImage(url)
      .then(use)
      .catch(() => undefined);
}

/** Draws an image onto a fresh canvas, removing a #FF00FF background when the corner pixel is magenta. */
export function keyedCanvas(img: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height);
  if (hasMagentaBackground(data.data)) {
    chromaKey(data.data);
    ctx.putImageData(data, 0, 0);
  }
  return c;
}

function tinted(source: HTMLCanvasElement, color: string, alpha: number): HTMLCanvasElement {
  const c = canvas(source.width);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

function mockSheet(appearance: FighterAppearance): HTMLCanvasElement {
  const c = canvas();
  const ctx = c.getContext('2d');
  if (ctx) drawMannequinSheet(ctx as unknown as Ctx2D, { appearance });
  return c;
}

/** Mirror matches swap the outfit colors on mock sheets (or tint custom art) so P2 stays readable. */
function altAppearance(look: FighterAppearance): FighterAppearance {
  return { ...look, outfitPrimary: look.outfitSecondary, outfitSecondary: look.outfitPrimary };
}

function customUrl(id: CombatantId): string | undefined {
  const folder = id === 'fusion' ? 'kafladidristemarmaris' : id;
  return SHEET_URLS[`../../assets/fighters/${folder}/sheet.png`];
}

export function bossHeadUrl(): string | undefined {
  return Object.values(BOSS_URLS)[0];
}

export function bossFacesUrl(): string | undefined {
  return Object.values(BOSS_FACES_URLS)[0];
}

/** Cuts the 2×2 expressions sheet into one keyed canvas per face. */
export function splitBossFaces(img: HTMLImageElement): Record<BossExpression, HTMLCanvasElement> {
  const cell = Math.floor(img.naturalWidth / 2);
  const faces = {} as Record<BossExpression, HTMLCanvasElement>;
  BOSS_EXPRESSIONS.forEach((expression, i) => {
    const c = canvas(cell);
    c.getContext('2d')?.drawImage(
      img,
      (i % 2) * cell,
      Math.floor(i / 2) * cell,
      cell,
      cell,
      0,
      0,
      cell,
      cell,
    );
    faces[expression] = keyedCanvas(c, cell, cell);
  });
  return faces;
}

export class SpriteBank {
  private sheets = new Map<CombatantId, FighterSheets>();
  private loading = new Set<CombatantId>();
  bossHead: HTMLCanvasElement | null = null;
  /** Per-expression faces from `assets/boss/expressions.png`; preferred over `bossHead` when present. */
  bossFaces: Record<BossExpression, HTMLCanvasElement> | null = null;

  constructor() {
    const facesUrl = bossFacesUrl();
    if (facesUrl)
      withImage(facesUrl, (img) => {
        this.bossFaces = splitBossFaces(img);
      });
    const url = bossHeadUrl();
    if (url)
      withImage(url, (img) => {
        this.bossHead = keyedCanvas(img, img.naturalWidth, img.naturalHeight);
      });
  }

  /** Sheets are generated from the mannequin immediately and swapped for custom art once it loads. */
  get(id: CombatantId): FighterSheets {
    let sheets = this.sheets.get(id);
    if (!sheets) {
      const look = getFighter(id).appearance;
      const base = mockSheet(look);
      sheets = {
        custom: false,
        base,
        alt: mockSheet(altAppearance(look)),
        flash: tinted(base, '#ffffff', 0.75),
      };
      this.sheets.set(id, sheets);
      this.loadCustom(id);
    }
    // A preloaded sheet is keyed synchronously by loadCustom, replacing the mannequin before first use.
    return this.sheets.get(id) ?? sheets;
  }

  private loadCustom(id: CombatantId): void {
    const url = customUrl(id);
    if (!url || this.loading.has(id)) return;
    this.loading.add(id);
    withImage(url, (img) => {
      const base = keyedCanvas(img, SHEET_SIZE, SHEET_SIZE);
      this.sheets.set(id, {
        custom: true,
        base,
        alt: tinted(base, '#3b82f6', 0.28),
        flash: tinted(base, '#ffffff', 0.75),
      });
    });
  }
}
