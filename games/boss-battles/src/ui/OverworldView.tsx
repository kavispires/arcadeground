import { useControls } from '@shared/controls';
import { connectedGamepad, PAD_START, padDirections, padPressed } from '@shared/gamepad';
import { useLanguage, useTranslation } from '@shared/i18n';
import { type Binding, ControlBadge } from '@shared/ui/controls';
import { MenuButton } from '@shared/ui/kit';
import { Home, Star, Swords, Users } from 'lucide-react';
import { type MouseEvent, useEffect, useRef } from 'react';
import { CHARACTERS } from '../engine/characters';
import { VIEW_WIDTH, WORLD_HEIGHT } from '../engine/constants';
import {
  FINAL_NODE,
  hopNode,
  isNodeCleared,
  isNodeUnlocked,
  NODE_POSITIONS,
  nodeBoss,
} from '../engine/overworld';
import type { CharacterId, SaveData } from '../engine/types';
import { arenaName, themeName } from '../i18n/content';
import { bossBattlesText } from '../i18n/text';
import { drawOverworld } from '../renderer/overworldRenderer';
import { fitStage } from './GameCanvas';

const RES = 2;
const HOP_TIME = 0.32;
const PAD_A = 0;
const PAD_B = 1;
const PAD_VIEW = 8;

/** The map's shortcuts, shown on its buttons in the picked controller's glyphs. */
const FIGHT_BINDING: Binding = { keyboard: ['Enter'], xbox: ['A'], touch: [] };
const SWAP_BINDING: Binding = { keyboard: ['Tab'], xbox: ['View'], touch: [] };
const TITLE_BINDING: Binding = { keyboard: ['Esc'], xbox: ['B'], touch: [] };

/** The shortcut for a map button, drawn inside it after the label (nothing on touch). */
function PadHint({ binding }: { binding: Binding }) {
  const scheme = useControls();
  const first = binding[scheme][0];
  return first ? <ControlBadge scheme={scheme}>{first}</ControlBadge> : null;
}

/**
 * The island map (spec §5): hop between unlocked nodes (←/→, D-pad, or tap a node), fight with
 * Jump / Enter / A, Swap Hero with Tab / View, back to the title with Esc / B.
 */
export function OverworldView({
  save,
  node,
  heroId,
  active,
  onNode,
  onFight,
  onSwap,
  onTitle,
  onHop,
}: {
  save: SaveData;
  node: number;
  heroId: CharacterId;
  /** False while an overlay (swap picker, settings) owns the input. */
  active: boolean;
  onNode: (node: number) => void;
  onFight: (node: number) => void;
  onSwap: () => void;
  onTitle: () => void;
  onHop: () => void;
}) {
  const t = useTranslation(bossBattlesText).overworld;
  const language = useLanguage();
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({ save, node, heroId, active, onNode, onFight, onSwap, onTitle, onHop });
  live.current = { save, node, heroId, active, onNode, onFight, onSwap, onTitle, onHop };

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    const stage = stageRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !frame || !stage || !ctx) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const resize = () => {
      const box = frame.getBoundingClientRect();
      const { width, height } = fitStage(Math.max(160, box.width), Math.max(90, box.height));
      stage.style.width = `${width}px`;
      stage.style.height = `${height}px`;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    resize();

    const start = NODE_POSITIONS[live.current.node] ?? NODE_POSITIONS[0];
    const hero = {
      x: start.x,
      y: start.y,
      fromX: start.x,
      fromY: start.y,
      hop: 0,
      facing: 1 as 1 | -1,
      at: live.current.node,
    };
    const padHeld = new Set<string>(['a', 'start', 'view', 'b']);
    let time = 0;
    let last = performance.now();
    let raf = 0;

    const hop = (dir: -1 | 1) => {
      const { save: s, node: from } = live.current;
      const to = hopNode(s, from, dir);
      if (to !== from) {
        live.current.onNode(to);
        live.current.onHop();
      }
    };
    const fight = () => {
      const { save: s, node: n } = live.current;
      if (isNodeUnlocked(s, n) && hero.hop === 0) live.current.onFight(n);
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      time += dt;
      const target = live.current.node;
      if (target !== hero.at) {
        hero.fromX = hero.x;
        hero.fromY = hero.y;
        hero.at = target;
        hero.hop = 0.0001;
        const to = NODE_POSITIONS[target];
        if (to.x !== hero.x) hero.facing = to.x > hero.x ? 1 : -1;
      }
      const to = NODE_POSITIONS[hero.at];
      if (hero.hop > 0) {
        hero.hop += dt / HOP_TIME;
        if (hero.hop >= 1 || motion.matches) hero.hop = 0;
        const k = hero.hop === 0 ? 1 : hero.hop;
        hero.x = hero.fromX + (to.x - hero.fromX) * k;
        hero.y = hero.fromY + (to.y - hero.fromY) * k;
      } else {
        hero.x = to.x;
        hero.y = to.y;
      }
      // Gamepad.
      if (live.current.active) {
        const pad = connectedGamepad();
        const dirs = padDirections(pad);
        const press = (name: string, down: boolean, fn: () => void) => {
          if (!down) padHeld.delete(name);
          else if (!padHeld.has(name)) {
            padHeld.add(name);
            fn();
          }
        };
        press('left', dirs.left || dirs.down, () => hop(-1));
        press('right', dirs.right || dirs.up, () => hop(1));
        press('a', padPressed(pad, PAD_A), fight);
        press('start', padPressed(pad, PAD_START), fight);
        press('view', padPressed(pad, PAD_VIEW), () => live.current.onSwap());
        press('b', padPressed(pad, PAD_B), () => live.current.onTitle());
      } else {
        for (const k of ['a', 'start', 'view', 'b']) padHeld.add(k);
      }
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      drawOverworld(ctx, {
        save: live.current.save,
        node: hero.at,
        heroX: hero.x,
        heroY: hero.y,
        heroId: live.current.heroId,
        facing: hero.facing,
        hop: hero.hop,
        t: time,
        reducedMotion: motion.matches,
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKey = (event: KeyboardEvent) => {
      if (!live.current.active || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('dialog, input, select, textarea')) return;
      const onButton = !!target?.closest('button, a');
      switch (event.code) {
        case 'ArrowLeft':
        case 'KeyA':
        case 'ArrowDown':
        case 'KeyS':
          hop(-1);
          break;
        case 'ArrowRight':
        case 'KeyD':
        case 'ArrowUp':
        case 'KeyW':
          hop(1);
          break;
        case 'Space':
        case 'KeyZ':
        case 'Enter':
          if (onButton && event.code !== 'KeyZ') return;
          if (!event.repeat) fight();
          break;
        case 'Tab':
          if (!event.repeat) live.current.onSwap();
          break;
        case 'Escape':
          live.current.onTitle();
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const onCanvasClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * WORLD_HEIGHT;
    const hit = NODE_POSITIONS.findIndex((p) => Math.hypot(p.x - x, p.y - 8 - y) < 18);
    if (hit < 0 || !isNodeUnlocked(save, hit)) return;
    if (hit === node) onFight(hit);
    else {
      onNode(hit);
      onHop();
    }
  };

  const boss = nodeBoss(save, node);
  const unlocked = isNodeUnlocked(save, node);
  const cleared = isNodeCleared(save, node);
  const info = boss ? CHARACTERS[boss] : null;

  return (
    <main className="flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4">
      <div ref={frameRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
        <div
          ref={stageRef}
          className="@container relative overflow-hidden rounded-xl bg-black shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
        >
          <canvas
            ref={canvasRef}
            width={VIEW_WIDTH * RES}
            height={WORLD_HEIGHT * RES}
            className="block size-full cursor-pointer"
            role="img"
            aria-label={t.canvas}
            onClick={onCanvasClick}
          />
          <div className="pointer-events-none absolute top-[1.5cqw] left-[1.5cqw] rounded-lg bg-black/60 px-[1.5cqw] py-[1cqw] text-[clamp(9px,2.2cqw,15px)] leading-tight">
            <p className="font-display font-black text-accent-bright">
              {node === FINAL_NODE ? t.castle : t.node(node + 1)}
            </p>
            {info && boss && (
              <p className="font-black" style={{ color: info.color }}>
                {info.name}
                <span className="font-normal text-white/75">
                  {' · '}
                  {themeName(boss, language)} · {arenaName(info.arena, language)}
                </span>
              </p>
            )}
            <p className="flex items-center gap-1 text-white/75">
              {!unlocked ? (node === FINAL_NODE ? t.castleLocked : t.locked) : cleared ? t.cleared : null}
              {boss && save.noHitBossIds.includes(boss) && (
                <span className="inline-flex items-center gap-0.5 text-amber-300">
                  <Star className="size-[1em] fill-current" aria-hidden="true" /> {t.noHit}
                </span>
              )}
            </p>
          </div>
          <p className="pointer-events-none absolute right-[1.5cqw] bottom-[1.5cqw] rounded bg-black/55 px-2 py-0.5 text-[clamp(8px,1.8cqw,12px)] text-white/80">
            {t.playingAs(CHARACTERS[heroId].name)}
          </p>
        </div>
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-2">
        <MenuButton primary autoFocus disabled={!unlocked} onClick={() => onFight(node)}>
          <span className="inline-flex items-center gap-2">
            <Swords className="size-5" aria-hidden="true" /> {t.enter}
            <PadHint binding={FIGHT_BINDING} />
          </span>
        </MenuButton>
        <MenuButton onClick={onSwap}>
          <span className="inline-flex items-center gap-2">
            <Users className="size-4" aria-hidden="true" /> {t.swapHero}
            <PadHint binding={SWAP_BINDING} />
          </span>
        </MenuButton>
        <MenuButton back onClick={onTitle}>
          <span className="inline-flex items-center gap-2">
            <Home className="size-4" aria-hidden="true" /> {t.title}
            <PadHint binding={TITLE_BINDING} />
          </span>
        </MenuButton>
      </nav>
      <p className="text-center text-xs text-white/60 [@media(max-height:520px)]:hidden">{t.hint}</p>
    </main>
  );
}
