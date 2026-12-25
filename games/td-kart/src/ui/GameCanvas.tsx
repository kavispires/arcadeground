import { useTranslation } from '@shared/i18n';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';
import type { SoundEngine } from '../audio/sound';
import { musicRate } from '../audio/soundtrack';
import { BASE_TOP_SPEED, ROULETTE_TIME, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { hudSnapshot, humanKart, trackOf } from '../engine/simulation';
import type { GameEvent, HudSnapshot } from '../engine/types';
import { tdKartText } from '../i18n/text';
import { RaceRenderer } from '../renderer/canvasRenderer';
import { drawMinimap } from '../renderer/minimap';
import type { GameController } from './gameController';

interface Props {
  controller: GameController;
  sound: SoundEngine;
  onHud: (hud: HudSnapshot) => void;
  onEvents: (events: GameEvent[]) => void;
  minimapRef: RefObject<HTMLCanvasElement | null>;
  /** HUD, officials and menus positioned over the stage. */
  children?: ReactNode;
}

const sameHud = (a: HudSnapshot | null, b: HudSnapshot) =>
  !!a && (Object.keys(b) as (keyof HudSnapshot)[]).every((key) => a[key] === b[key]);

/** Fits a 16:9 stage into the frame, in whole CSS pixels. */
function fitStage(width: number, height: number): { width: number; height: number } {
  const w = Math.floor(Math.min(width, (height * VIEW_WIDTH) / VIEW_HEIGHT));
  return { width: w, height: Math.floor((w * VIEW_HEIGHT) / VIEW_WIDTH) };
}

/**
 * Owns the requestAnimationFrame loop for one race: fixed-step engine ticks, the Mode 7 render at the
 * 384x216 logical resolution (scaled up crisp by CSS), the minimap, sounds, keyboard listeners and
 * the HUD snapshot (only pushed to React when something changed).
 */
export function GameCanvas({ controller, sound, onHud, onEvents, minimapRef, children }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const t = useTranslation(tdKartText).race;
  const callbacks = useRef({ onHud, onEvents });
  callbacks.current = { onHud, onEvents };

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    const stage = stageRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !frame || !stage || !ctx) return;
    const renderer = new RaceRenderer();
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const opts = { reducedMotion: motionQuery.matches };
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

    const track = trackOf(controller.state);
    let lastHud: HudSnapshot | null = null;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const { state } = controller;
      const alpha = controller.advance(dt);
      const events = controller.drainEvents();
      if (events.length) {
        renderer.onEvents(state, events, opts);
        sound.play(events);
        callbacks.current.onEvents(events);
      }
      renderer.render(ctx, state, alpha, controller.paused ? 0 : dt, opts);
      const mini = minimapRef.current?.getContext('2d');
      if (mini) drawMinimap(mini, state, track);
      const hud = hudSnapshot(state);
      const human = humanKart(state);
      if (controller.paused && state.phase === 'fusion') sound.cutFusion();
      sound.setEngine(
        controller.paused || state.phase === 'finished' || state.phase === 'fusion' || !human
          ? null
          : Math.abs(human.speed) / BASE_TOP_SPEED,
      );
      sound.setRoulette(
        controller.paused || !human || human.rouletteTimer <= 0 ? null : human.rouletteTimer / ROULETTE_TIME,
      );
      sound.setAlarm(!controller.paused && hud.paoWarning);
      sound.setRocket(!controller.paused && state.phase === 'racing' && !!human && human.rojaoTimer > 0);
      sound.setMusicRate(musicRate(hud));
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
      sound.setEngine(null);
      sound.setRoulette(null);
      sound.setAlarm(false);
      sound.setRocket(false);
      sound.setMusicRate(1);
      motionQuery.removeEventListener('change', onMotion);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [controller, sound, minimapRef]);

  return (
    <div ref={frameRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
      <div
        ref={stageRef}
        className="@container relative overflow-hidden rounded-xl bg-black shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
      >
        <canvas
          ref={canvasRef}
          width={VIEW_WIDTH}
          height={VIEW_HEIGHT}
          className="pixelated block size-full"
          role="img"
          aria-label={t.canvas}
        />
        {children}
      </div>
    </div>
  );
}
