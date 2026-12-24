import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PointerEvent, ReactNode } from 'react';
import { tdKartText } from '../i18n/text';
import type { Control, GameController } from './gameController';

function PadButton({
  control,
  controller,
  label,
  className,
  onPress,
  children,
}: {
  control: Control;
  controller: GameController;
  label: string;
  className: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const down = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    onPress();
    controller.setTouch(control, true);
  };
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    controller.setTouch(control, false);
  };
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(event) => event.preventDefault()}
      className={clsx(
        'flex touch-none items-center justify-center rounded-full border border-white/20 bg-white/10 font-display font-black tracking-wider text-white backdrop-blur-sm select-none active:bg-white/30',
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * On-screen steering (◀ ▶) plus ITEM, HOP, BRAKE and (with auto-gas off) GAS. Auto-gas is on by default
 * and toggles right here.
 */
export function TouchControls({
  controller,
  autoGas,
  onAutoGas,
  onPress,
  overlay,
}: {
  controller: GameController;
  autoGas: boolean;
  onAutoGas: (on: boolean) => void;
  onPress: () => void;
  /** Landscape phones float the pads over the screen edges instead of stacking them below. */
  overlay: boolean;
}) {
  const t = useTranslation(tdKartText).touch;
  const steer = (
    <div className="flex gap-2">
      <PadButton
        control="left"
        controller={controller}
        label={t.left}
        onPress={onPress}
        className="size-18 rounded-2xl"
      >
        <ChevronLeft className="size-9" aria-hidden="true" />
      </PadButton>
      <PadButton
        control="right"
        controller={controller}
        label={t.right}
        onPress={onPress}
        className="size-18 rounded-2xl"
      >
        <ChevronRight className="size-9" aria-hidden="true" />
      </PadButton>
    </div>
  );
  const buttons = (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-end gap-2">
        <PadButton
          control="drift"
          controller={controller}
          label={t.drift}
          onPress={onPress}
          className="size-14 text-[11px]"
        >
          HOP
        </PadButton>
        <PadButton
          control="item"
          controller={controller}
          label={t.item}
          onPress={onPress}
          className="size-18 border-accent/60 bg-accent/35 text-sm active:bg-accent/60"
        >
          ITEM
        </PadButton>
      </div>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-[11px] text-white/85">
          <input
            type="checkbox"
            checked={autoGas}
            onChange={(event) => onAutoGas(event.currentTarget.checked)}
            className="accent-accent"
          />
          {t.autoGas}
        </label>
        <PadButton
          control="brake"
          controller={controller}
          label={t.brake}
          onPress={onPress}
          className="size-14 text-[10px]"
        >
          BRAKE
        </PadButton>
        {!autoGas && (
          <PadButton
            control="gas"
            controller={controller}
            label={t.gas}
            onPress={onPress}
            className="size-16 border-lime-300/60 bg-lime-400/30 text-xs active:bg-lime-400/60"
          >
            GAS
          </PadButton>
        )}
      </div>
    </div>
  );
  if (overlay) {
    return (
      <>
        <div className="pointer-events-auto fixed bottom-3 left-3 z-20 opacity-85">{steer}</div>
        <div className="pointer-events-auto fixed right-3 bottom-3 z-20 opacity-85">{buttons}</div>
      </>
    );
  }
  return (
    <div className="flex w-full items-end justify-between px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {steer}
      {buttons}
    </div>
  );
}
