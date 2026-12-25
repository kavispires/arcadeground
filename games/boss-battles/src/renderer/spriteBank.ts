/**
 * Loads drop-in sprite sheets from `games/boss-battles/assets/`, falling back to procedural art per
 * sheet. Missing files are simply absent from the glob, so the game always has something to draw.
 */
import { loadedImage, loadImage } from '@shared/preload';
import { chromaKey, hasMagentaBackground } from './chroma';
import { type Ctx2D, paintBossSheet, paintHeroSheet, paintItemSheet } from './proceduralFallback';
import { paintPropsSheet } from './propsArt';
import { CELL, GRID, SHEET_LAYOUTS, type SheetKey, sheetName, sheetPath, sheetSize } from './sheets';

const URLS = import.meta.glob(['../../assets/**/*.{png,jpg}', '!../../assets/**/_template/**'], {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Every finished image (templates are excluded from the glob), fetched behind the loading screen. */
export const SPRITE_SHEET_URLS: readonly string[] = Object.values(URLS);

/** URL of a drop-in PNG at a path under `assets/` (undefined when the file isn't there). */
export function customAssetUrl(path: string): string | undefined {
  return URLS[`../../assets/${path}`];
}

export function customSheetUrl(key: SheetKey): string | undefined {
  return URLS[`../../assets/${sheetPath(key)}`];
}

export interface LoadedSheet {
  canvas: HTMLCanvasElement;
  custom: boolean;
  /** Per frame: whether the drop-in PNG painted that cell (empty or missing cells show procedural art). */
  customCells: readonly boolean[];
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

/** Draws an image onto a sheet-sized canvas, removing a #FF00FF background when the corner pixel is magenta. */
export function keyedCanvas(img: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const c = makeCanvas(width, height);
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

export function mockSheet(key: SheetKey): HTMLCanvasElement {
  const { width, height } = sheetSize(key.kind);
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d') as Ctx2D | null;
  if (!ctx) return c;
  if (key.kind === 'hero') paintHeroSheet(ctx, key.id);
  else if (key.kind === 'boss') paintBossSheet(ctx, key.id);
  else if (key.kind === 'props') paintPropsSheet(ctx);
  else paintItemSheet(ctx);
  return c;
}

/**
 * A drop-in PNG on a full-size sheet. The image is scaled to the sheet's width; cells it leaves empty (fully
 * transparent, or below a shorter image made before rows were added) keep the procedural art.
 */
export function customSheet(key: SheetKey, img: HTMLImageElement | HTMLCanvasElement): LoadedSheet {
  const { width, height } = sheetSize(key.kind);
  const imgHeight = Math.min(height, Math.round((img.height * width) / img.width));
  const keyed = keyedCanvas(img, width, imgHeight);
  const frames = SHEET_LAYOUTS[key.kind].frames;
  const pixels = keyed
    .getContext('2d', { willReadFrequently: true })
    ?.getImageData(0, 0, width, imgHeight).data;
  const customCells = frames.map((_, i) => {
    const x0 = (i % GRID) * CELL;
    const y0 = Math.floor(i / GRID) * CELL;
    if (!pixels || y0 + CELL > imgHeight) return false;
    for (let y = y0; y < y0 + CELL; y += 2)
      for (let x = x0; x < x0 + CELL; x += 2) if (pixels[(y * width + x) * 4 + 3] > 8) return true;
    return false;
  });
  const canvas = mockSheet(key);
  const ctx = canvas.getContext('2d');
  customCells.forEach((filled, i) => {
    if (!filled || !ctx) return;
    const x = (i % GRID) * CELL;
    const y = Math.floor(i / GRID) * CELL;
    ctx.clearRect(x, y, CELL, CELL);
    ctx.drawImage(keyed, x, y, CELL, CELL, x, y, CELL, CELL);
  });
  return { canvas, custom: true, customCells };
}

export class SpriteBank {
  private sheets = new Map<string, LoadedSheet>();
  private loading = new Set<string>();
  private listeners = new Set<() => void>();
  version = 0;

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  get(key: SheetKey): LoadedSheet {
    const name = sheetName(key);
    let sheet = this.sheets.get(name);
    if (!sheet) {
      const url = customSheetUrl(key);
      const preloaded = url ? loadedImage(url) : undefined;
      if (preloaded) sheet = customSheet(key, preloaded);
      else {
        sheet = { canvas: mockSheet(key), custom: false, customCells: [] };
        this.loadCustom(key);
      }
      this.sheets.set(name, sheet);
    }
    return sheet;
  }

  private loadCustom(key: SheetKey): void {
    const url = customSheetUrl(key);
    const name = sheetName(key);
    if (!url || this.loading.has(name)) return;
    this.loading.add(name);
    loadImage(url)
      .then((img) => {
        this.sheets.set(name, customSheet(key, img));
        this.version += 1;
        for (const fn of this.listeners) fn();
      })
      .catch(() => undefined);
  }
}

let shared: SpriteBank | null = null;

export function getSpriteBank(): SpriteBank {
  shared ??= new SpriteBank();
  return shared;
}
