import { useControls } from '@shared/controls';
import { type Language, useLanguage, useTranslation } from '@shared/i18n';
import { type ReactNode, type PointerEvent as ReactPointerEvent, useEffect, useRef } from 'react';
import type { SoundEngine } from '../audio/soundEngine';
import { CANVAS_HEIGHT, CANVAS_WIDTH, LANDING_CIRCLES, SEAT_ANCHORS } from '../engine/constants';
import type { BossFoul, GameEvent, InputDir, JosistaId } from '../engine/types';
import { FOUL_NAMES, MODIFIER_NAMES, MOVE_NAMES, VARIANT_NAMES } from '../i18n/content';
import { type JosistasText, josistasText } from '../i18n/text';
import { BALL_HEX } from '../renderer/ballColours';
import { collectBallCentre, type Fx, type RenderView, renderFrame } from '../renderer/canvasRenderer';
import { getSpriteBank } from '../renderer/spriteBank';
import { FACE_KEYS } from './controlBindings';
import { type GameController, swipeDirection } from './gameController';

interface Props {
  controller: GameController;
  sound: SoundEngine;
  bench: readonly JosistaId[];
  pureEar: boolean;
  onEvents: (events: GameEvent[]) => void;
  /** HUD bar above the stage. */
  header?: ReactNode;
  /** Overlays over the stage. */
  children?: ReactNode;
}

const FX_LIFE_MS = 600;

/** Turns engine events into short-lived canvas effects at the player's (South) seat. */
function effectsFor(event: GameEvent, now: number): Fx[] {
  const south = SEAT_ANCHORS[0];
  const at = { x: south.x, y: south.y - 75, born: now, life: FX_LIFE_MS };
  if (event.type === 'judged') {
    if (event.saved === 'frost') return [{ ...at, kind: 'frost' }];
    if (event.judgment === 'perfect') return [{ ...at, kind: 'spark' }];
    if (event.judgment === 'good') return [{ ...at, kind: 'ring' }];
    return [{ ...at, kind: 'puff' }];
  }
  if (event.type === 'fumble') return [{ ...at, kind: 'flag', life: 1000 }];
  if (event.type === 'hold_blocked') return [{ ...at, kind: 'puff', color: '#f87171' }];
  if (event.type === 'collect_fumble') return [{ ...at, kind: 'puff', color: '#f87171' }];
  if (event.type === 'colour_collected') {
    const held = collectBallCentre();
    return [{ x: held.x, y: held.y, born: now, life: 700, kind: 'sparkle', color: BALL_HEX[event.colour] }];
  }
  if (event.type === 'colour_spawn' || event.type === 'colour_lost') {
    const north = LANDING_CIRCLES[2];
    const kind = event.type === 'colour_spawn' ? 'ring' : 'fade';
    return [{ x: north.x, y: north.y, born: now, life: 800, kind, color: BALL_HEX[event.colour] }];
  }
  if (event.type === 'cue' && event.cue.type === 'boss_foul')
    return [{ x: CANVAS_WIDTH / 2, y: 60, born: now, life: 900, kind: 'bolt' }];
  return [];
}

/**
 * Owns the requestAnimationFrame loop, keyboard and swipe input and stage sizing for one match. The song
 * clock lives in the controller; this only reads it, renders and forwards events.
 */
export function GameCanvas({ controller, sound, bench, pureEar, onEvents, header, children }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const text = useTranslation(josistasText);
  const language = useLanguage();
  const faceKeys = useControls() === 'keyboard' ? FACE_KEYS : null;
  const options = useRef({ bench, pureEar, onEvents, labels: labelsFor(text, language), faceKeys });
  options.current = { bench, pureEar, onEvents, labels: labelsFor(text, language), faceKeys };
  const swipe = useRef<{ id: number; x: number; y: number; fired: InputDir | null } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;
    const ctx = canvas.getContext('2d');
    const bank = getSpriteBank();
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    const onMotion = () => {
      reducedMotion = motionQuery.matches;
    };
    motionQuery.addEventListener('change', onMotion);

    let scale = 1;
    const resize = () => {
      const box = frame.getBoundingClientRect();
      const headerHeight = columnRef.current?.firstElementChild?.getBoundingClientRect().height ?? 0;
      const width = Math.max(
        240,
        Math.min(box.width, ((box.height - headerHeight) * CANVAS_WIDTH) / CANVAS_HEIGHT),
      );
      const dpr = window.devicePixelRatio || 1;
      scale = (width / CANVAS_WIDTH) * dpr;
      canvas.width = Math.round(CANVAS_WIDTH * scale);
      canvas.height = Math.round(CANVAS_HEIGHT * scale);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${(width * CANVAS_HEIGHT) / CANVAS_WIDTH}px`;
      if (columnRef.current) columnRef.current.style.width = `${width}px`;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    resize();

    let fx: Fx[] = [];
    let bpmFlash: RenderView['bpmFlash'] = null;
    let d20: RenderView['d20'] = null;
    let bossFoul: { foul: BossFoul; at: number } | null = null;
    let raf = 0;
    const loop = (now: number) => {
      controller.tick(now);
      const events = controller.drainEvents();
      if (events.length) {
        for (const event of events) {
          fx.push(...effectsFor(event, now));
          if (event.type === 'd20') d20 = { roll: event.roll, saved: event.saved, at: now };
          if (event.type === 'cue' && event.cue.type === 'd20_roll')
            d20 = { roll: event.cue.roll, saved: true, at: now, pick: event.cue.pick };
          if (event.type === 'cue' && event.cue.type === 'tempo_warning')
            bpmFlash = { up: event.cue.toBpm > event.cue.fromBpm, at: now };
          if (event.type === 'cue' && event.cue.type === 'boss_foul')
            bossFoul = { foul: event.cue.foul, at: now };
        }
        sound.play(events);
        options.current.onEvents(events);
      }
      if (!controller.paused) fx = fx.filter((f) => now - f.born < f.life);
      if (ctx) {
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        renderFrame(ctx, bank, {
          match: controller.match,
          beat: controller.match.beat,
          now,
          bench: options.current.bench,
          pureEar: options.current.pureEar,
          reducedMotion,
          fx,
          bpmFlash,
          d20,
          bossFoul,
          labels: options.current.labels,
          faceKeys: options.current.faceKeys,
        });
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
      if (document.hidden && !controller.paused && !controller.finished) controller.togglePause();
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

  // One swipe per gesture: fire as soon as the drag passes the threshold, then wait for the next touch.
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') return;
    sound.unlock();
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY, fired: null };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.fired || s.id !== event.pointerId) return;
    const dir = swipeDirection(event.clientX - s.x, event.clientY - s.y);
    if (!dir) return;
    s.fired = dir;
    controller.press(dir);
  };
  // Lifting the finger lets go of the swiped direction (a Sip ends on it).
  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (s && s.id === event.pointerId && s.fired) controller.release(s.fired);
    if (!s || s.id === event.pointerId) swipe.current = null;
  };

  return (
    <div ref={frameRef} className="flex min-h-0 w-full min-w-0 flex-1 flex-col items-center justify-center">
      <div
        ref={columnRef}
        className="flex max-w-full flex-col overflow-hidden rounded-xl shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-accent/30"
      >
        <div>{header}</div>
        <div
          className="relative touch-none select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <canvas ref={canvasRef} className="block" role="img" aria-label={text.hud.arena} />
          {children}
        </div>
      </div>
    </div>
  );
}

function labelsFor(text: JosistasText, language: Language): RenderView['labels'] {
  return {
    hold: text.hud.hold,
    reverse: text.hud.reverse,
    boss: FOUL_NAMES[language],
    hum: MODIFIER_NAMES[language].boca_fechada,
    sip: text.hud.sip,
    release: text.hud.release,
    picks: { ...MOVE_NAMES[language], ...VARIANT_NAMES[language] },
  };
}
