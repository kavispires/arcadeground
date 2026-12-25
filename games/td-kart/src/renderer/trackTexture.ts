/**
 * Floor textures per course, cached. A custom `assets/tracks/<id>/visual.png` (or `.jpg`) replaces the baked art.
 */
import { loadedImage } from '@shared/preload';
import { WORLD_SIZE } from '../engine/constants';
import { getTrack } from '../engine/tracks';
import type { TrackId } from '../engine/types';
import { trackVisualUrl } from './spriteBank';
import { buildTexture, type FloorTexture } from './trackBake';

export type { FloorTexture };

const cache = new Map<TrackId, FloorTexture>();

export function floorTexture(id: TrackId): FloorTexture {
  let tex = cache.get(id);
  if (!tex) {
    tex = buildTexture(getTrack(id), customPixels(id));
    cache.set(id, tex);
  }
  return tex;
}

function customPixels(id: TrackId): Uint32Array | null {
  const url = trackVisualUrl(id);
  const img = url ? loadedImage(url) : undefined;
  if (!img) return null;
  const c = document.createElement('canvas');
  c.width = WORLD_SIZE;
  c.height = WORLD_SIZE;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, WORLD_SIZE, WORLD_SIZE);
  return new Uint32Array(ctx.getImageData(0, 0, WORLD_SIZE, WORLD_SIZE).data.buffer);
}
