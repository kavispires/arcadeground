import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import type { SeatOccupant, SeatPose } from '../engine/types';
import { CHAR_CELL as CELL, portraitFrame } from '../renderer/sheets';
import { getSpriteBank } from '../renderer/spriteBank';

/**
 * A Josista's menu portrait: the sheet's `portrait` bust (custom art or the procedural stand-in), or a seated
 * front pose (`pose`) on sheets without one; a dark silhouette when locked.
 */
export function Portrait({
  id,
  pose = 'bob_1',
  size = 72,
  locked = false,
  className,
}: {
  id: SeatOccupant;
  pose?: SeatPose;
  size?: number;
  locked?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { canvas: sheet, views } = getSpriteBank().get({ kind: 'character', id });
    const index = portraitFrame(views, pose);
    ctx.clearRect(0, 0, CELL, CELL);
    ctx.drawImage(sheet, (index % 4) * CELL, Math.floor(index / 4) * CELL, CELL, CELL, 0, 0, CELL, CELL);
    if (locked) {
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#0b0814';
      ctx.fillRect(0, 0, CELL, CELL);
      ctx.globalCompositeOperation = 'source-over';
    }
  }, [id, pose, locked]);
  return (
    <canvas
      ref={ref}
      width={CELL}
      height={CELL}
      aria-hidden
      className={clsx('shrink-0', className)}
      style={{ width: size, height: size }}
    />
  );
}
