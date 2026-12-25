import { useLanguage, useTranslation } from '@shared/i18n';
import { FACE_COLORS } from '@shared/ui/controls';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { PointerEvent, ReactNode } from 'react';
import { COLLECT_BUTTON, MOVE_BUTTONS } from '../engine/moves';
import type { PlayerInput } from '../engine/types';
import { MOVE_NAMES } from '../i18n/content';
import { josistasText } from '../i18n/text';
import type { ButtonMove } from './controlBindings';
import type { GameController } from './gameController';

/** Presses on pointerdown (captured, so sliding off doesn't drop it) and lets go on pointerup (Sip's end). */
function pointerHandlers(controller: GameController, input: PlayerInput) {
  return {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      controller.press(input);
    },
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      controller.release(input);
    },
    onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      controller.release(input);
    },
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
  };
}

/** Optional on-screen D-pad (Settings); swipes on the stage always work. */
export function TouchDpad({ controller }: { controller: GameController }) {
  const t = useTranslation(josistasText);
  const pads: [PlayerInput, string, string, ReactNode][] = [
    ['up', t.controls.lift, '[grid-area:up]', <ArrowUp key="up" className="size-6" />],
    ['left', t.controls.pass, '[grid-area:left]', <ArrowLeft key="left" className="size-6" />],
    ['down', t.controls.drop, '[grid-area:down]', <ArrowDown key="down" className="size-6" />],
    ['right', t.controls.pass, '[grid-area:right]', <ArrowRight key="right" className="size-6" />],
  ];
  return (
    <fieldset
      aria-label={t.touch.dpad}
      className="m-0 grid shrink-0 grid-cols-3 grid-rows-3 gap-1 self-center border-0 p-0"
      style={{ gridTemplateAreas: '". up ." "left . right" ". down ."' }}
    >
      {pads.map(([dir, label, area, icon]) => (
        <button
          key={dir}
          type="button"
          aria-label={label}
          {...pointerHandlers(controller, dir)}
          className={`flex size-12 touch-none items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white select-none active:bg-accent/40 ${area}`}
        >
          {icon}
        </button>
      ))}
    </fieldset>
  );
}

/** Xbox diamond: Y top, X left, B right, A bottom. */
const FACE_LAYOUT: [ButtonMove | 'collect', string][] = [
  ['across', 'col-start-2 row-start-1'],
  ['sip', 'col-start-1 row-start-2'],
  ['slam', 'col-start-3 row-start-2'],
  ['collect', 'col-start-2 row-start-3'],
];

/** The four face buttons, A / B / X / Y in the Xbox diamond: three moves plus A to collect colour balls. */
export function TouchFaceButtons({ controller }: { controller: GameController }) {
  const t = useTranslation(josistasText);
  const names = MOVE_NAMES[useLanguage()];
  return (
    <fieldset
      aria-label={t.touch.buttons}
      className="m-0 grid shrink-0 grid-cols-3 grid-rows-3 gap-0.5 self-center border-0 p-0"
    >
      {FACE_LAYOUT.map(([move, cell]) => {
        const button = move === 'collect' ? COLLECT_BUTTON : MOVE_BUTTONS[move];
        const label = move === 'collect' ? t.controls.collect : names[move];
        return (
          <button
            key={move}
            type="button"
            aria-label={`${button}: ${label}`}
            {...pointerHandlers(controller, button)}
            className={`flex size-12 touch-none flex-col items-center justify-center rounded-full border border-white/25 bg-[#17171b]/85 leading-none shadow-[inset_0_-3px_0_rgba(0,0,0,0.6)] select-none active:brightness-150 ${cell}`}
          >
            <span aria-hidden="true" className="text-lg font-black" style={{ color: FACE_COLORS[button] }}>
              {button}
            </span>
            <span aria-hidden="true" className="max-w-11 truncate text-[8px] text-white/75 uppercase">
              {label}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}
