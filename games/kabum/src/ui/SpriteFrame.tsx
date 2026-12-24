import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { CharacterId, PowerUpType } from '../engine/types';
import { CELL, cellOrigin, PORTRAIT_CROP, type SheetKey } from '../renderer/sheets';
import { getSpriteBank } from '../renderer/spriteBank';

const subscribe = (fn: () => void) => getSpriteBank().subscribe(fn);
const version = () => getSpriteBank().version;

/** Re-renders when custom art finishes loading. */
export function useSpriteBankVersion(): number {
  return useSyncExternalStore(subscribe, version, version);
}

interface Props {
  sheet: SheetKey;
  frame: string;
  size: number;
  /** Source rectangle inside the cell (defaults to the whole cell). */
  crop?: { sx: number; sy: number; size: number };
  flip?: boolean;
  className?: string;
  label?: string;
}

/** One cell of a sprite sheet (custom art or the procedural fallback) drawn into a small canvas. */
export function SpriteFrame({ sheet, frame, size, crop, flip, className, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bankVersion = useSpriteBankVersion();
  const sheetId = JSON.stringify(sheet);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    void bankVersion;
    const key = JSON.parse(sheetId) as SheetKey;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const { sx, sy } = cellOrigin(key.kind, frame);
    const area = crop ?? { sx: 0, sy: 0, size: CELL };
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    if (flip) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      getSpriteBank().get(key).canvas,
      sx + area.sx,
      sy + area.sy,
      area.size,
      area.size,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    ctx.restore();
  }, [sheetId, frame, size, crop, flip, bankVersion]);
  return (
    <canvas
      ref={ref}
      className={className}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

export function Portrait({ id, size, className }: { id: CharacterId; size: number; className?: string }) {
  return (
    <SpriteFrame
      sheet={{ kind: 'character', id }}
      frame="idle_down"
      size={size}
      crop={PORTRAIT_CROP}
      className={className}
    />
  );
}

export function PowerUpIcon({
  type,
  size,
  className,
}: {
  type: PowerUpType;
  size: number;
  className?: string;
}) {
  return <SpriteFrame sheet={{ kind: 'powerups' }} frame={type} size={size} className={className} />;
}
