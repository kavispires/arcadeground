/**
 * Loads drop-in sprite sheets and track visuals from `games/td-kart/assets/`, falling back to procedural
 * art per sheet. Missing files are simply absent from the glob, so the game always has something to draw.
 */
import { loadedImage, loadImage } from '@shared/preload';
import type { TrackId } from '../engine/types';
import { chromaKey, hasMagentaBackground } from './chroma';
import {
  type Ctx2D,
  paintItemSheet,
  paintObjectSheet,
  paintOfficialSheet,
  paintRacerSheet,
} from './proceduralFallback';
import { type SheetKey, sheetName, sheetPath, sheetSize, trackVisualPath } from './sheets';

const URLS = import.meta.glob(['../../assets/**/*.png', '!../../assets/**/_template/**'], {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Every finished image (templates are excluded from the glob), fetched behind the loading screen. */
export const SPRITE_SHEET_URLS: readonly string[] = Object.values(URLS);

export function customSheetUrl(key: SheetKey): string | undefined {
  return URLS[`../../assets/${sheetPath(key)}`];
}

export function trackVisualUrl(id: TrackId): string | undefined {
  return URLS[`../../assets/${trackVisualPath(id)}`];
}

export interface LoadedSheet {
  canvas: HTMLCanvasElement;
  custom: boolean;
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
  if (key.kind === 'racer') paintRacerSheet(ctx, key.id);
  else if (key.kind === 'items') paintItemSheet(ctx);
  else if (key.kind === 'officials') paintOfficialSheet(ctx);
  else paintObjectSheet(ctx);
  return c;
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
      if (preloaded) {
        sheet = this.customSheet(key, preloaded);
      } else {
        sheet = { canvas: mockSheet(key), custom: false, raw: null };
        this.loadCustom(key);
      }
      this.sheets.set(name, sheet);
    }
    return sheet;
  }

  preload(keys: SheetKey[]): void {
    for (const key of keys) this.get(key);
  }

  private customSheet(key: SheetKey, img: HTMLImageElement): LoadedSheet {
    const { width, height } = sheetSize(key.kind);
    return { canvas: keyedCanvas(img, width, height), custom: true, raw: img };
  }

  private loadCustom(key: SheetKey): void {
    const url = customSheetUrl(key);
    const name = sheetName(key);
    if (!url || this.loading.has(name)) return;
    this.loading.add(name);
    loadImage(url)
      .then((img) => {
        this.sheets.set(name, this.customSheet(key, img));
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
