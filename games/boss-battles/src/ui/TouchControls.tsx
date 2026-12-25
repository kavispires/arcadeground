import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { type PointerEvent, type ReactNode, useState } from 'react';
import { bossBattlesText } from '../i18n/text';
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

/** On-screen D-pad (left, right, up, duck) plus JUMP, SPIN, a RUN toggle and FIRE. */
export function TouchControls({
  controller,
  onPress,
  overlay,
}: {
  controller: GameController;
  onPress: () => void;
  /** Landscape phones float the pads over the screen edges instead of stacking them below. */
  overlay: boolean;
}) {
  const t = useTranslation(bossBattlesText).touch;
  const [run, setRun] = useState(controller.touchRun);
  const pad = 'size-14 rounded-xl';
  const dpad = (
    <div className="grid grid-cols-3 grid-rows-3 gap-1">
      <PadButton
        control="up"
        controller={controller}
        label={t.up}
        onPress={onPress}
        className={clsx(pad, 'col-start-2')}
      >
        <ChevronUp className="size-7" aria-hidden="true" />
      </PadButton>
      <PadButton
        control="left"
        controller={controller}
        label={t.left}
        onPress={onPress}
        className={clsx(pad, 'col-start-1 row-start-2')}
      >
        <ChevronLeft className="size-8" aria-hidden="true" />
      </PadButton>
      <PadButton
        control="right"
        controller={controller}
        label={t.right}
        onPress={onPress}
        className={clsx(pad, 'col-start-3 row-start-2')}
      >
        <ChevronRight className="size-8" aria-hidden="true" />
      </PadButton>
      <PadButton
        control="down"
        controller={controller}
        label={t.down}
        onPress={onPress}
        className={clsx(pad, 'col-start-2 row-start-3')}
      >
        <ChevronDown className="size-7" aria-hidden="true" />
      </PadButton>
    </div>
  );
  const buttons = (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-end gap-2">
        <button
          type="button"
          aria-pressed={run}
          aria-label={t.run}
          onPointerDown={(event) => {
            event.preventDefault();
            onPress();
            controller.touchRun = !controller.touchRun;
            setRun(controller.touchRun);
          }}
          className={clsx(
            'flex size-12 touch-none items-center justify-center rounded-full border font-display text-[10px] font-black text-white select-none',
            run ? 'border-amber-300 bg-amber-400/50' : 'border-white/20 bg-white/10',
          )}
        >
          RUN
        </button>
        <PadButton
          control="fire"
          controller={controller}
          label={t.fire}
          onPress={onPress}
          className="size-16 border-amber-300/60 bg-amber-400/30 text-xs active:bg-amber-400/60"
        >
          FIRE
        </PadButton>
      </div>
      <div className="flex items-end gap-2">
        <PadButton
          control="spin"
          controller={controller}
          label={t.spin}
          onPress={onPress}
          className="size-16 text-xs"
        >
          SPIN
        </PadButton>
        <PadButton
          control="jump"
          controller={controller}
          label={t.jump}
          onPress={onPress}
          className="size-20 border-accent/60 bg-accent/35 text-sm active:bg-accent/60"
        >
          JUMP
        </PadButton>
      </div>
    </div>
  );
  if (overlay) {
    return (
      <>
        <div className="pointer-events-auto fixed bottom-2 left-2 z-20 opacity-85">{dpad}</div>
        <div className="pointer-events-auto fixed right-2 bottom-2 z-20 opacity-85">{buttons}</div>
      </>
    );
  }
  return (
    <div className="flex w-full items-end justify-between px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {dpad}
      {buttons}
    </div>
  );
}
