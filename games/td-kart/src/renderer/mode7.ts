/**
 * The Mode 7 floor: one preallocated 384x176 ImageData filled with a per-row affine walk through the
 * course texture. Each row costs two multiplies to set up; pixels only add a step (no per-pixel trig).
 */
import { FLOOR_HEIGHT, MAX_DRAW_DEPTH, VIEW_WIDTH } from '../engine/constants';
import type { Camera } from './camera';
import { mix32 } from './color';
import type { FloorTexture } from './trackBake';

export class Mode7Floor {
  readonly image: ImageData;
  private readonly buf: Uint32Array;
  private readonly fog = new Float32Array(FLOOR_HEIGHT);
  private rowFog = new Uint32Array(FLOOR_HEIGHT);
  private fogColor = -1;

  constructor() {
    this.image = new ImageData(VIEW_WIDTH, FLOOR_HEIGHT);
    this.buf = new Uint32Array(this.image.data.buffer);
  }

  /** `fogColor` is an ABGR word; `rainbowShift` cycles the rainbow road palette. */
  render(cam: Camera, tex: FloorTexture, fogColor: number, rainbowShift: number): ImageData {
    const { buf } = this;
    const W = VIEW_WIDTH;
    const size = tex.size;
    const pixels = tex.pixels;
    const rainbow = tex.rainbow;
    const pal = tex.rainbowPalette;
    const outside = tex.outside;
    if (fogColor !== this.fogColor) this.prepareFog(cam, fogColor);
    const shift = rainbowShift & 7;
    for (let r = 0; r < FLOOR_HEIGHT; r++) {
      const d = (cam.height * cam.focal) / (r + 0.5);
      const row = r * W;
      if (d > MAX_DRAW_DEPTH) {
        buf.fill(this.rowFog[r], row, row + W);
        continue;
      }
      const step = d / cam.focal;
      const sx = cam.rx * step;
      const sy = cam.ry * step;
      let wx = cam.x + cam.fx * d - sx * (W / 2 - 0.5);
      let wy = cam.y + cam.fy * d - sy * (W / 2 - 0.5);
      const fogT = this.fog[r];
      for (let c = 0; c < W; c++) {
        const tx = wx | 0;
        const ty = wy | 0;
        let col: number;
        if (wx < 0 || wy < 0 || tx >= size || ty >= size) {
          col = outside;
        } else {
          const i = ty * size + tx;
          if (rainbow !== null && rainbow[i] !== 0) col = pal[(rainbow[i] - 1 + shift) & 7];
          else col = pixels[i];
        }
        buf[row + c] = fogT > 0 ? mix32(col, fogColor, fogT) : col;
        wx += sx;
        wy += sy;
      }
    }
    return this.image;
  }

  /** Far rows fade towards the horizon colour so the floor meets the sky softly. */
  private prepareFog(cam: Camera, fogColor: number): void {
    this.fogColor = fogColor;
    for (let r = 0; r < FLOOR_HEIGHT; r++) {
      const d = (cam.height * cam.focal) / (r + 0.5);
      const t = Math.min(1, Math.max(0, (d - 420) / (MAX_DRAW_DEPTH - 420)));
      this.fog[r] = Math.round(t * t * 0.85 * 16) / 16;
      this.rowFog[r] = fogColor;
    }
  }
}
