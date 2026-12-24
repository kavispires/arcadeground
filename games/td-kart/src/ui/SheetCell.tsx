import clsx from 'clsx';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { frameCell, SHEET_LAYOUTS, type SheetKey } from '../renderer/sheets';
import { getSpriteBank } from '../renderer/spriteBank';

const bank = getSpriteBank();
const subscribe = (fn: () => void) => bank.subscribe(fn);
const version = () => bank.version;

/** One cell of a sprite sheet (custom PNG or procedural mock), e.g. a portrait, item icon or dog official. */
export function SheetCell({
  sheet,
  frame,
  className,
  flip,
  label,
}: {
  sheet: SheetKey;
  frame: string;
  className?: string;
  flip?: boolean;
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const v = useSyncExternalStore(subscribe, version, version);
  const racerId = sheet.kind === 'racer' ? sheet.id : null;
  const kind = sheet.kind;
  const cell = SHEET_LAYOUTS[kind].cell;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || v < 0) return;
    const key: SheetKey = racerId
      ? { kind: 'racer', id: racerId }
      : { kind: kind === 'racer' ? 'items' : kind };
    const { canvas } = bank.get(key);
    const { col, row } = frameCell(key.kind, frame);
    ctx.clearRect(0, 0, cell, cell);
    ctx.drawImage(canvas, col * cell, row * cell, cell, cell, 0, 0, cell, cell);
  }, [racerId, kind, cell, frame, v]);
  return (
    <canvas
      ref={ref}
      width={cell}
      height={cell}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={clsx('pixelated', flip && '-scale-x-100', className)}
    />
  );
}
