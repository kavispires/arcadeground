import clsx from 'clsx';
import { Download, Pause, Play } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import bossExpressionsTemplateUrl from '../../assets/boss/big_head_expressions_template.png?url';
import bossTemplateUrl from '../../assets/boss/big_head_template.png?url';
import { BOSS_NAME } from '../engine/boss';
import { FIGHTER_IDS, FIGHTERS } from '../engine/fighters';
import { CORE_MOVES, FRAME_LABELS } from '../engine/moves';
import type { FighterId } from '../engine/types';
import { CELL, type Ctx2D, FOOT_X, FOOT_Y, JUMP_FOOT_Y } from '../renderer/mockMannequin';
import { keyedCanvas, SHEET_SIZE } from '../renderer/spriteLoader';
import { drawTemplateSheet } from '../renderer/template';
import { MenuButton } from './Menus';
import { spriteBank } from './spriteBank';

const LOOPS: Record<string, number[]> = {
  Idle: [0, 1],
  Walk: [2, 3],
  Punch: [0, 8, 9, 0],
  Kick: [0, 11, 12, 0],
  Special: [0, 13, 10, 0],
  'All 16': Array.from({ length: 16 }, (_, i) => i),
};

type Source = { kind: 'fighter'; id: FighterId } | { kind: 'template' } | { kind: 'file'; name: string };

function templateCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SHEET_SIZE;
  c.height = SHEET_SIZE;
  const ctx = c.getContext('2d');
  if (ctx) drawTemplateSheet(ctx as unknown as Ctx2D);
  return c;
}

/** Load a 512×512 sheet (or a built-in mock), key out magenta, scrub frames and check foot alignment. */
export function SpriteInspector({ onClose }: { onClose: () => void }) {
  const [source, setSource] = useState<Source>({ kind: 'fighter', id: 'kavis' });
  const [fileImage, setFileImage] = useState<HTMLImageElement | null>(null);
  const [chroma, setChroma] = useState(true);
  const [frame, setFrame] = useState(0);
  const [loop, setLoop] = useState<string | null>(null);
  const [showLines, setShowLines] = useState(true);
  const [showBoxes, setShowBoxes] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const viewRef = useRef<HTMLCanvasElement>(null);
  const sheetRef = useRef<HTMLCanvasElement>(null);
  const templateUrl = useMemo(() => templateCanvas().toDataURL('image/png'), []);

  const sheet = useMemo<HTMLCanvasElement | HTMLImageElement | null>(() => {
    if (source.kind === 'fighter') return spriteBank().get(source.id).base;
    if (source.kind === 'template') return templateCanvas();
    if (!fileImage) return null;
    if (chroma) return keyedCanvas(fileImage, SHEET_SIZE, SHEET_SIZE);
    return fileImage;
  }, [source, fileImage, chroma]);

  useEffect(() => {
    if (!loop) return;
    const frames = LOOPS[loop];
    let i = 0;
    const timer = window.setInterval(
      () => {
        i = (i + 1) % frames.length;
        setFrame(frames[i]);
      },
      loop === 'All 16' ? 400 : 180,
    );
    setFrame(frames[0]);
    return () => window.clearInterval(timer);
  }, [loop]);

  useEffect(() => {
    const c = viewRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const zoom = 3;
    c.width = CELL * zoom;
    c.height = CELL * zoom;
    ctx.imageSmoothingEnabled = false;
    // Checkerboard shows transparency.
    for (let y = 0; y < CELL; y += 8)
      for (let x = 0; x < CELL; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? '#2a2540' : '#1f1b30';
        ctx.fillRect(x * zoom, y * zoom, 8 * zoom, 8 * zoom);
      }
    if (sheet) {
      ctx.drawImage(
        sheet,
        (frame % 4) * CELL,
        Math.floor(frame / 4) * CELL,
        CELL,
        CELL,
        0,
        0,
        CELL * zoom,
        CELL * zoom,
      );
    }
    ctx.save();
    ctx.scale(zoom, zoom);
    if (showLines) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1 / zoom;
      ctx.beginPath();
      ctx.moveTo(0, FOOT_Y);
      ctx.lineTo(CELL, FOOT_Y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(239,68,68,0.45)';
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(FOOT_X, 0);
      ctx.lineTo(FOOT_X, CELL);
      if (frame === 6) {
        ctx.moveTo(0, JUMP_FOOT_Y);
        ctx.lineTo(CELL, JUMP_FOOT_Y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (showBoxes) {
      const crouch = frame === 5;
      const h = crouch ? 62 : 92;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1 / zoom;
      ctx.strokeRect(FOOT_X - 17, FOOT_Y - h, 34, h);
      const sample: Record<number, keyof typeof CORE_MOVES> = {
        8: 'lp',
        9: 'hp',
        10: 'uppercut',
        11: 'lk',
        12: 'hk',
      };
      const move = sample[frame];
      if (move) {
        const box = CORE_MOVES[move].hitbox;
        ctx.strokeStyle = '#f43f5e';
        ctx.strokeRect(FOOT_X + box.x, FOOT_Y + box.y, box.w, box.h);
      }
    }
    ctx.restore();
  }, [sheet, frame, showLines, showBoxes]);

  useEffect(() => {
    const c = sheetRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    c.width = SHEET_SIZE;
    c.height = SHEET_SIZE;
    ctx.clearRect(0, 0, SHEET_SIZE, SHEET_SIZE);
    if (sheet) ctx.drawImage(sheet, 0, 0, SHEET_SIZE, SHEET_SIZE);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect((frame % 4) * CELL + 1.5, Math.floor(frame / 4) * CELL + 1.5, CELL - 3, CELL - 3);
  }, [sheet, frame]);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setWarning(
        img.naturalWidth !== SHEET_SIZE || img.naturalHeight !== SHEET_SIZE
          ? `This image is ${img.naturalWidth}×${img.naturalHeight}; sheets must be 512×512 (it is scaled here).`
          : null,
      );
      setFileImage(img);
      setSource({ kind: 'file', name: file.name });
    };
    img.src = url;
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-4 py-6 pb-20 text-white">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-3xl font-black text-yellow-300">Sprite Inspector</h2>
        <MenuButton back onClick={onClose}>
          Back
        </MenuButton>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
        <label className="flex items-center gap-2">
          Sheet
          <select
            className="rounded-lg border border-white/20 bg-ink px-2 py-1"
            value={source.kind === 'fighter' ? source.id : source.kind}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'template') setSource({ kind: 'template' });
              else if (value === 'file') return;
              else setSource({ kind: 'fighter', id: value as FighterId });
            }}
          >
            {FIGHTER_IDS.map((id) => (
              <option key={id} value={id}>
                {FIGHTERS[id].name}
                {spriteBank().get(id).custom ? ' (custom)' : ' (mock)'}
              </option>
            ))}
            <option value="template">Humanoid template</option>
            {source.kind === 'file' && <option value="file">{source.name}</option>}
          </select>
        </label>
        <label className="cursor-pointer rounded-lg border border-white/20 bg-white/10 px-3 py-1 hover:bg-white/20">
          Load PNG…
          <input
            type="file"
            accept="image/png"
            className="sr-only"
            onChange={(event) => onFile(event.target.files?.[0])}
          />
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={chroma}
            onChange={(event) => setChroma(event.target.checked)}
            className="accent-yellow-400"
          />
          Key out #FF00FF
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={showLines}
            onChange={(event) => setShowLines(event.target.checked)}
            className="accent-yellow-400"
          />
          Foot line (y = 114)
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={showBoxes}
            onChange={(event) => setShowBoxes(event.target.checked)}
            className="accent-yellow-400"
          />
          Sample boxes
        </label>
        <a
          href={templateUrl}
          download="humanoid_template_4x4.png"
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-yellow-300/50 px-3 py-1 text-yellow-200 hover:bg-yellow-300/10"
        >
          <Download className="size-4" aria-hidden="true" /> Fighter template PNG
        </a>
        <a
          href={bossTemplateUrl}
          download="big_head_template.png"
          className="inline-flex items-center gap-1.5 rounded-lg border border-yellow-300/50 px-3 py-1 text-yellow-200 hover:bg-yellow-300/10"
        >
          <Download className="size-4" aria-hidden="true" /> {BOSS_NAME} template PNG
        </a>
        <a
          href={bossExpressionsTemplateUrl}
          download="big_head_expressions_template.png"
          className="inline-flex items-center gap-1.5 rounded-lg border border-yellow-300/50 px-3 py-1 text-yellow-200 hover:bg-yellow-300/10"
        >
          <Download className="size-4" aria-hidden="true" /> {BOSS_NAME} expressions PNG
        </a>
      </div>
      {warning && <p className="rounded-lg bg-amber-500/20 px-3 py-2 text-sm text-amber-200">{warning}</p>}
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="flex flex-col items-center gap-2">
          <canvas
            ref={viewRef}
            className="rounded-xl ring-1 ring-white/10"
            style={{ width: 384, height: 384 }}
          />
          <div className="font-mono text-sm">
            Frame {frame} · {FRAME_LABELS[frame]}
          </div>
          <input
            type="range"
            min={0}
            max={15}
            value={frame}
            aria-label="Frame"
            onChange={(event) => {
              setLoop(null);
              setFrame(Number(event.target.value));
            }}
            className="w-80 accent-yellow-400"
          />
          <div className="flex flex-wrap justify-center gap-1.5">
            {Object.keys(LOOPS).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setLoop(loop === name ? null : name)}
                className={clsx(
                  'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-sm',
                  loop === name ? 'border-yellow-300 bg-yellow-300/20' : 'border-white/20 hover:bg-white/10',
                )}
              >
                {loop === name ? (
                  <Pause className="size-3.5" aria-hidden="true" />
                ) : (
                  <Play className="size-3.5" aria-hidden="true" />
                )}
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <canvas
            ref={sheetRef}
            className="w-full max-w-[512px] cursor-pointer rounded-xl bg-[repeating-conic-gradient(#2a2540_0_25%,#1f1b30_0_50%)] bg-[length:16px_16px] ring-1 ring-white/10"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const col = Math.floor(((event.clientX - rect.left) / rect.width) * 4);
              const row = Math.floor(((event.clientY - rect.top) / rect.height) * 4);
              setLoop(null);
              setFrame(Math.max(0, Math.min(15, row * 4 + col)));
            }}
          />
          <p className="text-sm text-white/60">
            Save fighter sheets as <code>games/td-fight/assets/fighters/&lt;id&gt;/sheet.png</code> and
            reload. Facing right, feet on the red line, 128×128 cells.
          </p>
          <p className="text-sm text-white/60">
            {BOSS_NAME} is a front-facing head. For expressions, draw a 512×512 sheet of four 256×256 faces
            (normal, evil, hurt, defeated, left to right then top to bottom) and save it as{' '}
            <code>games/td-fight/assets/boss/expressions.png</code>. Without it, the single centered{' '}
            <code>games/td-fight/assets/boss/head.png</code> is used for every moment. The red guides mark the
            hitbox and center; remove them and keep the background transparent (or #FF00FF).
          </p>
        </div>
      </div>
    </main>
  );
}
