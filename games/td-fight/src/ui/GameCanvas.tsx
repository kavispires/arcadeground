import { useTranslation } from '@shared/i18n';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { SoundEngine } from '../audio/soundEngine';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { toHudSnapshot } from '../engine/simulation';
import type { GameEvent, HudSnapshot } from '../engine/types';
import { tdFightText } from '../i18n/text';
import { renderMatch } from '../renderer/canvasRenderer';
import { Vfx } from '../renderer/vfx';
import type { GameController } from './gameController';
import { spriteBank } from './spriteBank';

interface Props {
  controller: GameController;
  sound: SoundEngine;
  showHitboxes: boolean;
  exaggeratedBlood: boolean;
  mirror: boolean;
  onHud: (hud: HudSnapshot) => void;
  onEvents: (events: GameEvent[]) => void;
  onPauseKey: () => void;
  /** Rendered in the 480×270 logical space, scaled with the canvas. */
  hud?: ReactNode;
  /** Full-size overlays (menus) above the canvas. */
  children?: ReactNode;
}

/** Owns the rAF loop, keyboard listeners and sizing for one match. */
export function GameCanvas({
  controller,
  sound,
  showHitboxes,
  exaggeratedBlood,
  mirror,
  onHud,
  onEvents,
  onPauseKey,
  hud,
  children,
}: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(1);
  const arenaLabel = useTranslation(tdFightText).fight.arena;
  const live = useRef({ onHud, onEvents, onPauseKey, showHitboxes, exaggeratedBlood, mirror });
  live.current = { onHud, onEvents, onPauseKey, showHitboxes, exaggeratedBlood, mirror };

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const vfx = new Vfx();
    const bank = spriteBank();

    let k = 1;
    const resize = () => {
      const box = frame.getBoundingClientRect();
      const width = Math.max(160, Math.min(box.width, (box.height * VIEW_WIDTH) / VIEW_HEIGHT));
      k = width / VIEW_WIDTH;
      const dpr = window.devicePixelRatio || 1;
      canvas.style.width = `${Math.floor(width)}px`;
      canvas.style.height = `${Math.floor(width * (VIEW_HEIGHT / VIEW_WIDTH))}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(width * (VIEW_HEIGHT / VIEW_WIDTH) * dpr);
      setScale(k);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    resize();

    let lastHudKey = '';
    let lastFrame = controller.state.frame;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (controller.advance(dt)) live.current.onPauseKey();
      vfx.setBloodEnabled(live.current.exaggeratedBlood);
      const events = controller.drainEvents();
      if (events.length) {
        vfx.handle(events);
        sound.play(events);
        live.current.onEvents(events);
      }
      const steps = Math.min(4, controller.state.frame - lastFrame);
      lastFrame = controller.state.frame;
      for (let i = 0; i < steps; i++) vfx.tick();
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
      renderMatch(ctx, controller.state, bank, vfx, {
        showHitboxes: live.current.showHitboxes,
        mirror: live.current.mirror,
      });
      const snapshot = toHudSnapshot(controller.state);
      const key = JSON.stringify(snapshot);
      if (key !== lastHudKey) {
        lastHudKey = key;
        live.current.onHud(snapshot);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('dialog[open]')) return;
      // Typing fields keep their keys; toggles and buttons only keep Space/Enter (their own activation keys).
      if (target?.closest('input:not([type="checkbox"]):not([type="radio"]), textarea, select')) return;
      if (target?.closest('button, a, input') && (event.code === 'Space' || event.code === 'Enter')) return;
      sound.unlock();
      if (controller.keyDown(event.code, event.repeat)) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => controller.keyUp(event.code);
    const onHidden = () => {
      if (document.hidden && !controller.paused) live.current.onPauseKey();
    };
    const onBlur = () => controller.releaseAll();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [controller, sound]);

  return (
    <div ref={frameRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
      <div className="relative">
        <canvas
          ref={canvasRef}
          className="block rounded-lg shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
          role="img"
          aria-label={arenaLabel}
        />
        <div
          className="pointer-events-none absolute top-0 left-0 origin-top-left"
          style={{ width: VIEW_WIDTH, height: VIEW_HEIGHT, transform: `scale(${scale})` }}
        >
          {hud}
        </div>
        {children}
      </div>
    </div>
  );
}
