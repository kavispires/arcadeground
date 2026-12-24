/**
 * A pooled, depth-sorted queue of camera-facing sprites. Everything is projected with the same camera as
 * the floor, so billboards stay locked to their texels while the view turns.
 */
import { VIEW_WIDTH } from '../engine/constants';
import type { Ctx2D } from './proceduralFallback';
import { CELL, FOOT_X, FOOT_Y } from './sheets';

export type Billboard = {
  depth: number;
  /** 0 = sheet cell, 1 = custom painter. */
  kind: 0 | 1;
  sheet: CanvasImageSource | null;
  col: number;
  row: number;
  /** Screen position of the sprite's foot and its drawn cell size in px. */
  sx: number;
  sy: number;
  size: number;
  flip: boolean;
  alpha: number;
  rotation: number;
  paint: ((ctx: Ctx2D, b: Billboard) => void) | null;
  /** Free payload for custom painters. */
  a: number;
  b: number;
  tag: string;
};

function blank(): Billboard {
  return {
    depth: 0,
    kind: 0,
    sheet: null,
    col: 0,
    row: 0,
    sx: 0,
    sy: 0,
    size: 0,
    flip: false,
    alpha: 1,
    rotation: 0,
    paint: null,
    a: 0,
    b: 0,
    tag: '',
  };
}

const byDepth = (x: Billboard, y: Billboard) => y.depth - x.depth;

export class BillboardQueue {
  private pool: Billboard[] = [];
  private used = 0;
  private list: Billboard[] = [];

  begin(): void {
    this.used = 0;
    this.list.length = 0;
  }

  private next(): Billboard {
    let b = this.pool[this.used];
    if (!b) {
      b = blank();
      this.pool.push(b);
    }
    this.used++;
    b.alpha = 1;
    b.rotation = 0;
    b.flip = false;
    b.paint = null;
    b.sheet = null;
    b.tag = '';
    this.list.push(b);
    return b;
  }

  /** Queues one cell of a sheet. Off-screen sprites are dropped. */
  cell(
    sheet: CanvasImageSource,
    col: number,
    row: number,
    sx: number,
    sy: number,
    size: number,
    depth: number,
    flip = false,
  ): Billboard | null {
    if (sx + size < 0 || sx - size > VIEW_WIDTH || size < 1) return null;
    const b = this.next();
    b.kind = 0;
    b.sheet = sheet;
    b.col = col;
    b.row = row;
    b.sx = sx;
    b.sy = sy;
    b.size = size;
    b.depth = depth;
    b.flip = flip;
    return b;
  }

  custom(sx: number, sy: number, size: number, depth: number, paint: (ctx: Ctx2D, b: Billboard) => void) {
    if (sx + size < -20 || sx - size > VIEW_WIDTH + 20) return null;
    const b = this.next();
    b.kind = 1;
    b.sx = sx;
    b.sy = sy;
    b.size = size;
    b.depth = depth;
    b.paint = paint;
    return b;
  }

  draw(ctx: Ctx2D): void {
    this.list.sort(byDepth);
    for (const b of this.list) {
      if (b.alpha <= 0) continue;
      ctx.globalAlpha = b.alpha;
      if (b.kind === 1 && b.paint) {
        b.paint(ctx, b);
      } else if (b.sheet) {
        const k = b.size / CELL;
        const dx = b.sx - FOOT_X * k;
        const dy = b.sy - FOOT_Y * k;
        if (b.flip || b.rotation !== 0) {
          ctx.save();
          ctx.translate(b.sx, b.sy - (FOOT_Y - CELL / 2) * k);
          if (b.rotation !== 0) ctx.rotate(b.rotation);
          if (b.flip) ctx.scale(-1, 1);
          ctx.drawImage(
            b.sheet,
            b.col * CELL,
            b.row * CELL,
            CELL,
            CELL,
            -b.size / 2,
            -b.size / 2,
            b.size,
            b.size,
          );
          ctx.restore();
        } else {
          ctx.drawImage(b.sheet, b.col * CELL, b.row * CELL, CELL, CELL, dx, dy, b.size, b.size);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}
