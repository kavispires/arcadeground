import { useEffect, useRef, useState } from 'react';
import { FRAME } from '../engine/moves';
import type { CombatantId } from '../engine/types';
import { CELL, FOOT_X } from '../renderer/mockMannequin';
import { spriteBank } from './spriteBank';

interface Props {
  id: CombatantId;
  locked?: boolean;
  size?: number;
  frame?: number;
  flip?: boolean;
  /** Fight-style idle: alternates the idle frames and gently sways, like a fighter waiting to start. */
  breathe?: boolean;
  className?: string;
}

/** A fighter cell from their sheet (mock or custom), or a dark silhouette when locked. */
export function Portrait({
  id,
  locked = false,
  size = 96,
  frame: frameProp = 0,
  flip = false,
  breathe = false,
  className = '',
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [idleB, setIdleB] = useState(false);
  useEffect(() => {
    if (!breathe) return;
    // Same cadence as the in-game idle (22 ticks at 60 Hz).
    const timer = window.setInterval(() => setIdleB((b) => !b), 367);
    return () => window.clearInterval(timer);
  }, [breathe]);
  const frame = breathe ? (idleB ? FRAME.idleB : FRAME.idleA) : frameProp;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      ctx.setTransform(dpr * (size / CELL), 0, 0, dpr * (size / CELL), 0, 0);
      ctx.clearRect(0, 0, CELL, CELL);
      ctx.save();
      if (flip) {
        ctx.translate(FOOT_X * 2, 0);
        ctx.scale(-1, 1);
      }
      const sheet = spriteBank().get(id).base;
      ctx.drawImage(sheet, (frame % 4) * CELL, Math.floor(frame / 4) * CELL, CELL, CELL, 0, 0, CELL, CELL);
      ctx.restore();
      if (locked) {
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = '#0b0814';
        ctx.fillRect(0, 0, CELL, CELL);
        ctx.globalCompositeOperation = 'source-over';
      }
    };
    draw();
    // Custom art may finish loading after the first paint.
    const timer = window.setTimeout(draw, 600);
    return () => window.clearTimeout(timer);
  }, [id, locked, size, frame, flip]);
  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className={
        breathe ? `origin-bottom animate-[breathe_1.47s_ease-in-out_infinite] ${className}` : className
      }
    />
  );
}
