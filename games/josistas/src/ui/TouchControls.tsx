import { useTranslation } from '@shared/i18n';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { PointerEvent, ReactNode } from 'react';
import type { InputDir } from '../engine/types';
import { josistasText } from '../i18n/text';
import type { GameController } from './gameController';

/** Optional on-screen D-pad (Settings); swipes on the stage always work. */
export function TouchControls({ controller }: { controller: GameController }) {
  const t = useTranslation(josistasText);
  const pads: [InputDir, string, string, ReactNode][] = [
    ['up', t.controls.lift, '[grid-area:up]', <ArrowUp key="up" className="size-6" />],
    ['left', t.controls.pass, '[grid-area:left]', <ArrowLeft key="left" className="size-6" />],
    ['down', t.controls.drop, '[grid-area:down]', <ArrowDown key="down" className="size-6" />],
    ['right', t.controls.pass, '[grid-area:right]', <ArrowRight key="right" className="size-6" />],
  ];
  const press = (dir: InputDir) => (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    controller.press(dir);
  };
  const release = (dir: InputDir) => (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    controller.release(dir);
  };
  return (
    <fieldset
      aria-label={t.touch.dpad}
      className="m-0 grid grid-cols-3 grid-rows-3 gap-1 border-0 p-0"
      style={{ gridTemplateAreas: '". up ." "left . right" ". down ."' }}
    >
      {pads.map(([dir, label, area, icon]) => (
        <button
          key={dir}
          type="button"
          aria-label={label}
          onPointerDown={press(dir)}
          onPointerUp={release(dir)}
          onPointerCancel={release(dir)}
          onContextMenu={(event) => event.preventDefault()}
          className={`flex size-14 touch-none items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white select-none active:bg-accent/40 ${area}`}
        >
          {icon}
        </button>
      ))}
    </fieldset>
  );
}
