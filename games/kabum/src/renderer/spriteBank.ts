/**
 * Loads drop-in sprite sheets from `games/kabum/assets/` and falls back to procedural art per sheet.
 * Missing files are simply absent from the glob, so the game always has something to draw.
 */
import { loadedImage, loadImage } from '@shared/preload';
import { CHARACTERS } from '../engine/characters';
import type { CharacterId } from '../engine/types';
import { chromaKey, hasMagentaBackground } from './chroma';
import {
  paintBombSheet,
  paintCharacterSheet,
  paintFlameSheet,
  paintPowerupSheet,
  paintTileSheet,
  sheetSize,
} from './mockSheets';
import type { Ctx2D } from './procedural';
import { CELL, FLAME_FRAMES, SHEET_LAYOUTS, type SheetKey, sheetName, sheetPath } from './sheets';

const URLS = import.meta.glob('../../assets/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Every finished sheet (templates excluded), for the loading screen to fetch before the title appears. */
export const SPRITE_SHEET_URLS: readonly string[] = Object.entries(URLS)
  .filter(([path]) => !path.includes('/_template/'))
  .map(([, url]) => url);

/** URL of the custom sheet for `key`, or undefined when the artist hasn't dropped one in yet. */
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

/** Procedural sheet for `key`. */
export function mockSheet(key: SheetKey, flameColor?: string): HTMLCanvasElement {
  const { width, height } = sheetSize(key.kind);
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d') as Ctx2D | null;
  if (!ctx) return c;
  switch (key.kind) {
    case 'character':
      paintCharacterSheet(ctx, key.id);
      break;
    case 'powerups':
      paintPowerupSheet(ctx);
      break;
    case 'bombs':
      paintBombSheet(ctx);
      break;
    case 'flames_fx':
      paintFlameSheet(ctx, flameColor);
      break;
    case 'tiles':
      paintTileSheet(ctx, key.theme);
      break;
  }
  return c;
}

/** Custom flame art is recoloured with a soft tint on the 9 flame cells so every bomber's blast reads. */
function tintFlames(source: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = makeCanvas(source.width, source.height);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(source, 0, 0);
  const cols = SHEET_LAYOUTS.flames_fx.cols;
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = color;
  FLAME_FRAMES.forEach((frame, i) => {
    if (!frame.startsWith('flame_')) return;
    ctx.fillRect((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL, CELL);
  });
  return c;
}

export class SpriteBank {
  private sheets = new Map<string, LoadedSheet>();
  private flames = new Map<CharacterId, HTMLCanvasElement>();
  private loading = new Set<string>();
  private listeners = new Set<() => void>();
  /** Bumps whenever a custom sheet finishes loading. */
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

  /** The FX sheet with flames in a character's colour. */
  flameSheet(characterId: CharacterId): HTMLCanvasElement {
    const base = this.get({ kind: 'flames_fx' });
    let sheet = this.flames.get(characterId);
    if (!sheet) {
      const color = CHARACTERS[characterId].color;
      sheet = base.custom ? tintFlames(base.canvas, color) : mockSheet({ kind: 'flames_fx' }, color);
      this.flames.set(characterId, sheet);
    }
    return sheet;
  }

  /** Warms every sheet the match needs so the first frames don't hitch. */
  preload(keys: SheetKey[]): void {
    for (const key of keys) this.get(key);
  }

  private customSheet(key: SheetKey, img: HTMLImageElement): LoadedSheet {
    const { width, height } = sheetSize(key.kind);
    const opaque = SHEET_LAYOUTS[key.kind].opaque;
    return { canvas: keyedCanvas(img, width, height, !opaque), custom: true, raw: img };
  }

  /** Custom art that wasn't preloaded (e.g. added while the dev server runs) swaps in when it arrives. */
  private loadCustom(key: SheetKey): void {
    const url = customSheetUrl(key);
    const name = sheetName(key);
    if (!url || this.loading.has(name)) return;
    this.loading.add(name);
    loadImage(url)
      .then((img) => {
        this.sheets.set(name, this.customSheet(key, img));
        if (key.kind === 'flames_fx') this.flames.clear();
        this.version += 1;
        for (const fn of this.listeners) fn();
      })
      .catch(() => undefined);
  }
}

let shared: SpriteBank | null = null;

/** One bank per page, created lazily (needs `document`). */
export function getSpriteBank(): SpriteBank {
  shared ??= new SpriteBank();
  return shared;
}
