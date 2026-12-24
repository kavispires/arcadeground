import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { PointerEvent, ReactNode } from 'react';
import type { HudSnapshot } from '../engine/types';
import { kabumText } from '../i18n/text';
import type { Control, GameController } from './gameController';

interface PadButtonProps {
  control: Control;
  controller: GameController;
  label: string;
  className: string;
  onPress: () => void;
  children: ReactNode;
}

function PadButton({ control, controller, label, className, onPress, children }: PadButtonProps) {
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
        'flex touch-none items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white backdrop-blur-sm select-none active:bg-white/25',
        className,
      )}
    >
      {children}
    </button>
  );
}

interface Props {
  controller: GameController;
  hud: HudSnapshot | null;
  onPress: () => void;
  /** Landscape phones float the pads over the screen edges instead of stacking them below. */
  overlay: boolean;
}

const ROUND = 'rounded-full font-display font-black tracking-widest';

/**
 * On-screen D-pad plus BOMB, ACT and SP. DET only appears while the player holds both Remote Control
 * and Line Bomb (the one case where SP lays a line instead of detonating).
 */
export function TouchControls({ controller, hud, onPress, overlay }: Props) {
  const t = useTranslation(kabumText).touch;
  const powers = hud?.bombers.find((b) => b.isHuman)?.powers ?? [];
  const showDetonate = powers.includes('remote_control') && powers.includes('line_bomb');
  const pads: [Control, string, string, ReactNode][] = [
    ['up', t.up, '[grid-area:up]', <ArrowUp key="up" className="size-6" />],
    ['left', t.left, '[grid-area:left]', <ArrowLeft key="left" className="size-7" />],
    ['down', t.down, '[grid-area:down]', <ArrowDown key="down" className="size-6" />],
    ['right', t.right, '[grid-area:right]', <ArrowRight key="right" className="size-7" />],
  ];
  const pad = (
    <div
      className="grid grid-cols-3 grid-rows-3 gap-1"
      style={{ gridTemplateAreas: '". up ." "left . right" ". down ."' }}
    >
      {pads.map(([control, label, area, icon]) => (
        <PadButton
          key={control}
          control={control}
          controller={controller}
          label={label}
          onPress={onPress}
          className={`size-13 ${area}`}
        >
          {icon}
        </PadButton>
      ))}
    </div>
  );
  const buttons = (
    <div
      className="grid grid-cols-2 grid-rows-2 items-center gap-2"
      style={{ gridTemplateAreas: '"sp bomb" "act bomb"' }}
    >
      <PadButton
        control="bomb"
        controller={controller}
        label={t.bomb}
        onPress={onPress}
        className={clsx(
          ROUND,
          'size-22 border-accent/60 bg-accent/35 text-sm [grid-area:bomb] active:bg-accent/60',
        )}
      >
        {t.bombLabel}
      </PadButton>
      <PadButton
        control="action"
        controller={controller}
        label={t.action}
        onPress={onPress}
        className={clsx(ROUND, 'size-14 text-xs [grid-area:act]')}
      >
        {t.actionLabel}
      </PadButton>
      <div className="relative [grid-area:sp]">
        <PadButton
          control="special"
          controller={controller}
          label={t.special}
          onPress={onPress}
          className={clsx(ROUND, 'size-14 text-xs')}
        >
          {t.specialLabel}
        </PadButton>
        {showDetonate && (
          <PadButton
            control="detonate"
            controller={controller}
            label={t.detonate}
            onPress={onPress}
            className={clsx(
              ROUND,
              'absolute top-1 -left-14 size-12 border-rose-400/60 bg-rose-500/35 text-[10px] active:bg-rose-500/60',
            )}
          >
            {t.detonateLabel}
          </PadButton>
        )}
      </div>
    </div>
  );
  if (overlay) {
    return (
      <>
        <div className="pointer-events-auto fixed bottom-3 left-3 z-20 opacity-80">{pad}</div>
        <div className="pointer-events-auto fixed right-3 bottom-3 z-20 opacity-80">{buttons}</div>
      </>
    );
  }
  return (
    <div className="flex w-full items-end justify-between px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {pad}
      {buttons}
    </div>
  );
}
