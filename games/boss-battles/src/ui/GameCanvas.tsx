import { useTranslation } from '@shared/i18n';
import { type ReactNode, useEffect, useRef } from 'react';
import type { SoundEngine } from '../audio/soundEngine';
import { musicRate } from '../audio/soundtrack';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { hudSnapshot } from '../engine/simulation';
import type { GameEvent, HudSnapshot } from '../engine/types';
import { bossBattlesText } from '../i18n/text';
import { BattleRenderer } from '../renderer/canvasRenderer';
import type { GameController } from './gameController';

/** Backing-store scale over the 480x360 (4:3) logical canvas, so vector art and text stay sharp. */
const RES = 2;

interface Props {
  controller: GameController;
  sound: SoundEngine;
  onHud: (hud: HudSnapshot) => void;
  onEvents: (events: GameEvent[]) => void;
  children?: ReactNode;
}

const sameHud = (a: HudSnapshot | null, b: HudSnapshot) =>
  !!a && (Object.keys(b) as (keyof HudSnapshot)[]).every((key) => a[key] === b[key]);

export function fitStage(width: number, height: number): { width: number; height: number } {
  const w = Math.floor(Math.min(width, (height * VIEW_WIDTH) / VIEW_HEIGHT));
  return { width: w, height: Math.floor((w * VIEW_HEIGHT) / VIEW_WIDTH) };
}

/**
 * Owns the requestAnimationFrame loop for one fight: fixed-step engine ticks, the layered render on the
 * 480x360 (4:3) logical canvas, sounds, keyboard listeners and the HUD snapshot (pushed to React only when
 * something changed).
 */
export function GameCanvas({ controller, sound, onHud, onEvents, children }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const t = useTranslation(bossBattlesText).hud;
  const callbacks = useRef({ onHud, onEvents });
  callbacks.current = { onHud, onEvents };

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    const stage = stageRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !frame || !stage || !ctx) return;
    const renderer = new BattleRenderer();
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const opts = { reducedMotion: motionQuery.matches, paused: false };
    const onMotion = () => {
      opts.reducedMotion = motionQuery.matches;
    };
    motionQuery.addEventListener('change', onMotion);

    const resize = () => {
      const box = frame.getBoundingClientRect();
      const { width, height } = fitStage(Math.max(160, box.width), Math.max(90, box.height));
      stage.style.width = `${width}px`;
      stage.style.height = `${height}px`;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    resize();

    let lastHud: HudSnapshot | null = null;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const { state } = controller;
      controller.advance(dt);
      const events = controller.drainEvents();
      if (events.length) {
        renderer.onEvents(events, state, opts.reducedMotion);
        sound.play(events);
        callbacks.current.onEvents(events);
      }
      opts.paused = controller.paused;
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      renderer.render(ctx, state, controller.paused ? 0 : dt, opts);
      const hud = hudSnapshot(state);
      sound.setMusicRate(controller.paused ? 1 : musicRate(hud));
      if (!sameHud(lastHud, hud)) {
        lastHud = hud;
        callbacks.current.onHud(hud);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('dialog, input, select, textarea')) return;
      if (target?.closest('button, a') && (event.code === 'Space' || event.code === 'Enter')) return;
      sound.unlock();
      if (controller.keyDown(event.code, event.repeat)) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => controller.keyUp(event.code);
    const onHidden = () => {
      if (document.hidden && !controller.paused) controller.togglePause();
    };
    const onBlur = () => controller.releaseAll();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onHidden);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      sound.setMusicRate(1);
      motionQuery.removeEventListener('change', onMotion);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [controller, sound]);

  return (
    <div ref={frameRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
      <div
        ref={stageRef}
        className="@container relative overflow-hidden rounded-xl bg-black shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
      >
        <canvas
          ref={canvasRef}
          width={VIEW_WIDTH * RES}
          height={VIEW_HEIGHT * RES}
          className="block size-full"
          role="img"
          aria-label={t.canvas}
        />
        {children}
      </div>
    </div>
  );
}
