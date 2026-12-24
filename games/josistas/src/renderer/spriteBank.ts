/**
 * Loads drop-in sprite sheets from `games/josistas/assets/` and falls back to procedural art per sheet.
 * Missing files are simply absent from the glob, so the game always has something to draw.
 */
import { loadedImage, loadImage } from '@shared/preload';
import { chromaKey, hasMagentaBackground } from './chroma';
import { type Ctx2D, paintBallFxSheet, paintCharacterSheet } from './proceduralFallback';
import { type SheetKey, sheetName, sheetPath, sheetSize } from './sheets';

const URLS = import.meta.glob('../../assets/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Every finished sheet (templates excluded), for the loading screen to fetch before the title appears. */
export const SPRITE_SHEET_URLS: readonly string[] = Object.entries(URLS)
  .filter(([path]) => !path.includes('/_template/'))
  .map(([, url]) => url);

export function customSheetUrl(key: SheetKey): string | undefined {
  return URLS[`../../assets/${sheetPath(key)}`];
}

export interface LoadedSheet {
  canvas: HTMLCanvasElement;
  custom: boolean;
  /** The unkeyed custom image (for the inspector's chroma toggle). */
  raw: HTMLImageElement | null;
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

/** Draws an image onto a sheet-sized canvas, removing a #FF00FF background when the corner pixel is magenta. */
export function keyedCanvas(
  img: CanvasImageSource,
  width: number,
  height: number,
  applyKey = true,
): HTMLCanvasElement {
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0, width, height);
  if (!applyKey) return c;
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
  if (key.kind === 'character') paintCharacterSheet(ctx, key.id);
  else paintBallFxSheet(ctx);
  return c;
}

export class SpriteBank {
  private sheets = new Map<string, LoadedSheet>();
  private loading = new Set<string>();

  get(key: SheetKey): LoadedSheet {
    const name = sheetName(key);
    let sheet = this.sheets.get(name);
    if (!sheet) {
      const url = customSheetUrl(key);
      const preloaded = url ? loadedImage(url) : undefined;
      if (preloaded) sheet = this.customSheet(key, preloaded);
      else {
        sheet = { canvas: mockSheet(key), custom: false, raw: null };
        this.loadCustom(key);
      }
      this.sheets.set(name, sheet);
    }
    return sheet;
  }

  private customSheet(key: SheetKey, img: HTMLImageElement): LoadedSheet {
    const { width, height } = sheetSize(key.kind);
    return { canvas: keyedCanvas(img, width, height), custom: true, raw: img };
  }

  /** Custom art that wasn't preloaded (e.g. added while the dev server runs) swaps in when it arrives. */
  private loadCustom(key: SheetKey): void {
    const url = customSheetUrl(key);
    const name = sheetName(key);
    if (!url || this.loading.has(name)) return;
    this.loading.add(name);
    loadImage(url)
      .then((img) => this.sheets.set(name, this.customSheet(key, img)))
      .catch(() => undefined);
  }
}

let shared: SpriteBank | null = null;

/** One bank per page, created lazily (needs `document`). */
export function getSpriteBank(): SpriteBank {
  shared ??= new SpriteBank();
  return shared;
}
