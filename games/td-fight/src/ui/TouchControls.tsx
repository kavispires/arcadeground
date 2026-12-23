import { useTranslation } from '@shared/i18n';
import { Pause } from 'lucide-react';
import type { PointerEvent, ReactNode } from 'react';
import { type TdFightText, tdFightText } from '../i18n/text';
import type { Control, GameController } from './gameController';

interface PadButtonProps {
  controls: Control[];
  controller: GameController;
  label: string;
  className: string;
  onPress: () => void;
  children?: ReactNode;
}

function PadButton({ controls, controller, label, className, onPress, children }: PadButtonProps) {
  const down = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    onPress();
    for (const control of controls) controller.setTouch(control, true);
  };
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    for (const control of controls) controller.setTouch(control, false);
  };
  return (
    <button
      type="button"
      aria-label={label}
      data-sfx="off"
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(event) => event.preventDefault()}
      className={`flex touch-none items-center justify-center border border-white/15 text-white backdrop-blur-sm select-none ${className}`}
    >
      {children}
    </button>
  );
}

interface Props {
  controller: GameController;
  onPress: () => void;
  onPause: () => void;
  /** Landscape phones float the pads over the screen edges. */
  overlay: boolean;
}

type Direction = 'upLeft' | 'up' | 'upRight' | 'left' | 'right' | 'downLeft' | 'down' | 'downRight';

const DPAD: ([Control[], string, Direction] | null)[] = [
  [['up', 'left'], '↖', 'upLeft'],
  [['up'], '▲', 'up'],
  [['up', 'right'], '↗', 'upRight'],
  [['left'], '◀', 'left'],
  null,
  [['right'], '▶', 'right'],
  [['down', 'left'], '↙', 'downLeft'],
  [['down'], '▼', 'down'],
  [['down', 'right'], '↘', 'downRight'],
];

const FACE: [Control, string, keyof TdFightText['controls'], string][] = [
  ['hp', 'X', 'highPunch', 'col-start-2 row-start-1 bg-sky-500/40'],
  ['lp', 'Y', 'lowPunch', 'col-start-1 row-start-2 bg-emerald-500/40'],
  ['hk', 'A', 'highKick', 'col-start-3 row-start-2 bg-rose-500/40'],
  ['lk', 'B', 'lowKick', 'col-start-2 row-start-3 bg-amber-400/40'],
];

/** SNES-style 8-way D-pad, Y/X/B/A diamond, L (Run) and R (Block) shoulders and pause. */
export function TouchControls({ controller, onPress, onPause, overlay }: Props) {
  const text = useTranslation(tdFightText);
  const t = text.touch;
  const dpad = (
    <div className="grid grid-cols-3 gap-1">
      {DPAD.map((pad, i) =>
        pad === null ? (
          <span key={i} className="size-12" />
        ) : (
          <PadButton
            key={i}
            controls={pad[0]}
            controller={controller}
            label={t[pad[2]]}
            onPress={onPress}
            className={`size-12 rounded-xl bg-white/10 active:bg-white/30 ${pad[0].length > 1 ? 'text-xs opacity-70' : 'text-lg'}`}
          >
            {pad[1]}
          </PadButton>
        ),
      )}
    </div>
  );
  const buttons = (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <PadButton
          controls={['run']}
          controller={controller}
          label={t.run}
          onPress={onPress}
          className="h-9 w-16 rounded-lg bg-white/10 text-xs font-black active:bg-white/30"
        >
          {t.runPad}
        </PadButton>
        <PadButton
          controls={['block']}
          controller={controller}
          label={t.block}
          onPress={onPress}
          className="h-9 w-20 rounded-lg bg-cyan-500/30 text-xs font-black active:bg-cyan-500/60"
        >
          {t.blockPad}
        </PadButton>
      </div>
      <div className="grid grid-cols-3 grid-rows-3 gap-0.5">
        {FACE.map(([control, letter, label, cls]) => (
          <PadButton
            key={control}
            controls={[control]}
            controller={controller}
            label={text.controls[label]}
            onPress={onPress}
            className={`size-[3.25rem] rounded-full text-lg font-black active:brightness-150 ${cls}`}
          >
            <span className="flex flex-col items-center leading-none">
              {letter}
              <span className="text-[8px] opacity-80">{control.toUpperCase()}</span>
            </span>
          </PadButton>
        ))}
      </div>
    </div>
  );
  const pause = (
    <button
      type="button"
      aria-label={t.pause}
      onClick={onPause}
      className="flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white"
    >
      <Pause className="size-4" aria-hidden="true" />
    </button>
  );
  if (overlay) {
    return (
      <>
        <div className="fixed bottom-2 left-2 z-20 opacity-80">{dpad}</div>
        <div className="fixed right-2 bottom-2 z-20 opacity-80">{buttons}</div>
        <div className="fixed top-2 left-1/2 z-20 -translate-x-1/2">{pause}</div>
      </>
    );
  }
  return (
    <div className="flex w-full items-end justify-between gap-2 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {dpad}
      <div className="self-center">{pause}</div>
      {buttons}
    </div>
  );
}
