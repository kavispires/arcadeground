/** The chase camera shared by the floor and every billboard, so sprites stay glued to the road. No DOM. */
import { CAM_DIST, CAM_HEIGHT, FOCAL_LEN, HORIZON_Y, VIEW_WIDTH } from '../engine/constants';

export type Camera = {
  x: number;
  y: number;
  angle: number;
  /** Forward and right unit vectors. */
  fx: number;
  fy: number;
  rx: number;
  ry: number;
  height: number;
  focal: number;
};

export function makeCamera(): Camera {
  return { x: 0, y: 0, angle: 0, fx: 1, fy: 0, rx: 0, ry: 1, height: CAM_HEIGHT, focal: FOCAL_LEN };
}

/** Places the camera CAM_DIST behind (`tx`, `ty`) looking along `angle`. */
export function aimCamera(cam: Camera, tx: number, ty: number, angle: number): Camera {
  cam.angle = angle;
  cam.fx = Math.cos(angle);
  cam.fy = Math.sin(angle);
  cam.rx = -cam.fy;
  cam.ry = cam.fx;
  cam.x = tx - cam.fx * CAM_DIST;
  cam.y = ty - cam.fy * CAM_DIST;
  return cam;
}

export type Projected = { sx: number; sy: number; scale: number; depth: number };

/**
 * Projects a world point at height `z` into the 384x216 view. `scale` is screen px per world unit.
 * Returns false when it is behind the near plane.
 */
export function project(cam: Camera, x: number, y: number, z: number, out: Projected): boolean {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const depth = dx * cam.fx + dy * cam.fy;
  if (depth < 8) return false;
  const side = dx * cam.rx + dy * cam.ry;
  const scale = cam.focal / depth;
  out.sx = VIEW_WIDTH / 2 + side * scale;
  // Floor row r samples depth H*F/(r+0.5); inverting that keeps billboards on the same texels.
  out.sy = HORIZON_Y + (cam.height - z) * scale - 0.5;
  out.scale = scale;
  out.depth = depth;
  return true;
}

export function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}
