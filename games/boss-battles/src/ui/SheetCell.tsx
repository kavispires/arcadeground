import clsx from 'clsx';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { CELL, frameCell, type SheetKey } from '../renderer/sheets';
import { getSpriteBank } from '../renderer/spriteBank';

const bank = getSpriteBank();
const subscribe = (fn: () => void) => bank.subscribe(fn);
const version = () => bank.version;

/** One cell of a sprite sheet (custom PNG or procedural art), e.g. a hero portrait on the swap picker. */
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
  const kind = sheet.kind;
  const id = sheet.kind === 'items' || sheet.kind === 'props' ? null : sheet.id;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || v < 0) return;
    const key: SheetKey =
      kind === 'items' || kind === 'props' || !id
        ? { kind: kind === 'props' ? 'props' : 'items' }
        : { kind, id };
    const { canvas } = bank.get(key);
    const { col, row } = frameCell(key.kind, frame);
    ctx.clearRect(0, 0, CELL, CELL);
    ctx.drawImage(canvas, col * CELL, row * CELL, CELL, CELL, 0, 0, CELL, CELL);
  }, [kind, id, frame, v]);
  return (
    <canvas
      ref={ref}
      width={CELL}
      height={CELL}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={clsx(flip && '-scale-x-100', className)}
    />
  );
}
