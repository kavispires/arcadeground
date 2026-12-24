import { useTranslation } from '@shared/i18n';
import { type ReactNode, useEffect, useRef } from 'react';
import type { SoundEngine } from '../audio/sound';
import { toHudSnapshot } from '../engine/simulation';
import type { GameEvent, HudSnapshot } from '../engine/types';
import { kabumText } from '../i18n/text';
import { CanvasRenderer } from '../renderer/canvasRenderer';
import { fitStage } from '../renderer/layout';
import { getSpriteBank } from '../renderer/spriteBank';
import type { GameController } from './gameController';

interface Props {
  controller: GameController;
  sound: SoundEngine;
  onHud: (hud: HudSnapshot) => void;
  onEvents: (events: GameEvent[]) => void;
  /** The status bar above the stage. */
  header?: ReactNode;
  /** Overlays positioned over the stage. */
  children?: ReactNode;
}

const sameBombers = (a: HudSnapshot['bombers'], b: HudSnapshot['bombers']) =>
  a.length === b.length &&
  a.every((x, i) => {
    const y = b[i];
    return (
      x.alive === y.alive &&
      x.trophies === y.trophies &&
      x.coins === y.coins &&
      x.respawnIn === y.respawnIn &&
      x.hp === y.hp &&
      x.bombs === y.bombs &&
      x.activeBombs === y.activeBombs &&
      x.range === y.range &&
      x.speed === y.speed &&
      x.bombKind === y.bombKind &&
      x.powers.join() === y.powers.join() &&
      x.curse === y.curse &&
      x.curseSeconds === y.curseSeconds &&
      x.vestSeconds === y.vestSeconds
    );
  });

const sameHud = (a: HudSnapshot | null, b: HudSnapshot) =>
  !!a &&
  (Object.keys(b) as (keyof HudSnapshot)[]).every((key) => {
    if (key === 'bombers') return sameBombers(a.bombers, b.bombers);
    return a[key] === b[key];
  });

/** Owns the requestAnimationFrame loop, keyboard listeners and stage sizing for one match. */
export function GameCanvas({ controller, sound, onHud, onEvents, header, children }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const t = useTranslation(kabumText).hud;
  const callbacks = useRef({ onHud, onEvents });
  callbacks.current = { onHud, onEvents };

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;
    const bank = getSpriteBank();
    const renderer = new CanvasRenderer(canvas, bank);
    const { state } = controller;
    bank.preload([
      ...state.bombers.map((b) => ({ kind: 'character' as const, id: b.characterId })),
      { kind: 'powerups' },
      { kind: 'bombs' },
      { kind: 'tiles', theme: state.arena },
    ]);
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    renderer.reducedMotion = motionQuery.matches;
    const onMotion = () => {
      renderer.reducedMotion = motionQuery.matches;
    };
    motionQuery.addEventListener('change', onMotion);

    let lastSize = '';
    const resize = () => {
      const box = frame.getBoundingClientRect();
      const header = columnRef.current?.firstElementChild?.getBoundingClientRect().height ?? 0;
      const { width, height } = fitStage(Math.max(160, box.width), Math.max(120, box.height - header));
      const size = `${width}:${window.devicePixelRatio}`;
      if (size === lastSize) return;
      lastSize = size;
      if (columnRef.current) columnRef.current.style.width = `${width}px`;
      renderer.resize(width, height, window.devicePixelRatio || 1);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    // The HUD bar mounts after the first snapshot, so refit when its height changes.
    const headerEl = columnRef.current?.firstElementChild;
    if (headerEl) observer.observe(headerEl);
    resize();

    let lastHud: HudSnapshot | null = null;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const alpha = controller.advance(dt);
      const events = controller.drainEvents();
      if (events.length) {
        renderer.handleEvents(events, controller.state);
        sound.play(events);
        callbacks.current.onEvents(events);
      }
      const hud = toHudSnapshot(controller.state);
      renderer.update(dt, controller.paused);
      renderer.render({ state: controller.state, hud, alpha });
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
      if (target?.closest('dialog')) return;
      if (target?.closest('button, input, select, textarea, a')) {
        if (event.code === 'Space' || event.code === 'Enter') return;
      }
      sound.unlock();
      if (controller.keyDown(event.code, event.repeat)) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => controller.keyUp(event.code);
    const onHidden = () => {
      if (document.hidden) controller.pause();
    };
    const onBlur = () => controller.releaseAll();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onHidden);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      motionQuery.removeEventListener('change', onMotion);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [controller, sound]);

  return (
    <div ref={frameRef} className="flex min-h-0 w-full flex-1 flex-col items-center justify-center">
      <div
        ref={columnRef}
        className="flex max-w-full flex-col overflow-hidden rounded-xl shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
      >
        <div>{header}</div>
        <div className="relative">
          <canvas ref={canvasRef} className="block" role="img" aria-label={t.arena} />
          {children}
        </div>
      </div>
    </div>
  );
}
