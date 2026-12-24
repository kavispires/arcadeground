import { useTranslation } from '@shared/i18n';
import { MenuButton } from '@shared/ui/kit';
import { Download } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ARENA_IDS, ARENAS } from '../engine/arenas';
import { CHARACTER_IDS, CHARACTERS } from '../engine/characters';
import { kabumText } from '../i18n/text';
import { paintTemplate, sheetSize } from '../renderer/mockSheets';
import type { Ctx2D } from '../renderer/procedural';
import { CELL, FOOT_X, FOOT_Y, SHEET_LAYOUTS, type SheetKey, sheetName, sheetPath } from '../renderer/sheets';
import { getSpriteBank, keyedCanvas } from '../renderer/spriteBank';
import { useSpriteBankVersion } from './SpriteFrame';

const SHEETS: { key: SheetKey; label: string }[] = [
  ...[...CHARACTER_IDS, 'kafladidristemarmaris' as const].map((id) => ({
    key: { kind: 'character', id } as SheetKey,
    label: CHARACTERS[id].name,
  })),
  { key: { kind: 'powerups' }, label: 'Power-ups' },
  { key: { kind: 'bombs' }, label: 'Bombs & entities' },
  { key: { kind: 'flames_fx' }, label: 'Flames, coins & FX' },
  ...ARENA_IDS.map((theme) => ({
    key: { kind: 'tiles', theme } as SheetKey,
    label: `Tiles · ${ARENAS[theme].name}`,
  })),
];

function templateUrl(key: SheetKey): string {
  const { width, height } = sheetSize(key.kind);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d') as Ctx2D | null;
  if (ctx) paintTemplate(ctx, key.kind, key.kind === 'tiles' ? key.theme : undefined);
  return c.toDataURL('image/png');
}

function checker(ctx: Ctx2D, w: number, h: number, step: number): void {
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) {
      ctx.fillStyle = (x / step + y / step) % 2 === 0 ? '#2a2540' : '#1f1b30';
      ctx.fillRect(x, y, step, step);
    }
}

/**
 * Debug-only sheet viewer: the live sheet (custom art or procedural fallback) with frame labels, a
 * zoomed cell with the foot line, local-file previews with the magenta key, and template downloads.
 */
export function SpriteInspector({ onClose }: { onClose: () => void }) {
  const t = useTranslation(kabumText).inspector;
  const [index, setIndex] = useState(0);
  const [frame, setFrame] = useState(0);
  const [labels, setLabels] = useState(true);
  const [chroma, setChroma] = useState(true);
  const [file, setFile] = useState<{ name: string; image: HTMLImageElement } | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const sheetRef = useRef<HTMLCanvasElement>(null);
  const cellRef = useRef<HTMLCanvasElement>(null);
  const bankVersion = useSpriteBankVersion();
  const { key, label } = SHEETS[index];
  const layout = SHEET_LAYOUTS[key.kind];
  const { width, height } = sheetSize(key.kind);
  const loaded = getSpriteBank().get(key);
  const template = useMemo(() => templateUrl(key), [key]);

  const source = useMemo<CanvasImageSource>(() => {
    void bankVersion;
    if (!file) return getSpriteBank().get(key).canvas;
    return chroma && !layout.opaque ? keyedCanvas(file.image, width, height, true) : file.image;
  }, [file, chroma, key, layout.opaque, width, height, bankVersion]);

  useEffect(() => {
    const c = sheetRef.current;
    const ctx = c?.getContext('2d') as Ctx2D | null | undefined;
    if (!c || !ctx) return;
    c.width = width;
    c.height = height;
    checker(ctx, width, height, 16);
    ctx.drawImage(source, 0, 0, width, height);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    layout.frames.forEach((name, i) => {
      const x = (i % layout.cols) * CELL;
      const y = Math.floor(i / layout.cols) * CELL;
      ctx.strokeStyle = i === frame ? '#facc15' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = i === frame ? 3 : 1;
      ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
      if (labels) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(x + 3, y + 3, ctx.measureText(name).width + 6, 15);
        ctx.fillStyle = '#fff';
        ctx.fillText(name, x + 6, y + 5);
      }
    });
  }, [source, width, height, layout, frame, labels]);

  useEffect(() => {
    const c = cellRef.current;
    const ctx = c?.getContext('2d') as Ctx2D | null | undefined;
    if (!c || !ctx) return;
    const zoom = 2;
    c.width = CELL * zoom;
    c.height = CELL * zoom;
    ctx.imageSmoothingEnabled = false;
    checker(ctx, c.width, c.height, 16);
    const sx = (frame % layout.cols) * CELL;
    const sy = Math.floor(frame / layout.cols) * CELL;
    ctx.drawImage(source, sx, sy, CELL, CELL, 0, 0, CELL * zoom, CELL * zoom);
    if (key.kind === 'character') {
      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, FOOT_Y * zoom + 0.5);
      ctx.lineTo(c.width, FOOT_Y * zoom + 0.5);
      ctx.stroke();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(239,68,68,0.5)';
      ctx.beginPath();
      ctx.moveTo(FOOT_X * zoom + 0.5, 0);
      ctx.lineTo(FOOT_X * zoom + 0.5, c.height);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [source, frame, layout, key.kind]);

  const onFile = (picked: File | undefined) => {
    if (!picked) return;
    const img = new Image();
    img.onload = () => {
      setWarning(
        img.naturalWidth !== width || img.naturalHeight !== height
          ? t.wrongSize(img.naturalWidth, img.naturalHeight, `${width}×${height}`)
          : null,
      );
      setFile({ name: picked.name, image: img });
    };
    img.src = URL.createObjectURL(picked);
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-4 py-6 pb-20 text-white">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-3xl font-black text-accent-bright">{t.title}</h2>
        <MenuButton back onClick={onClose}>
          {t.close}
        </MenuButton>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
        <label className="flex items-center gap-2">
          {t.sheet}
          <select
            className="rounded-lg border border-white/20 bg-ink px-2 py-1"
            value={index}
            onChange={(event) => {
              setIndex(Number(event.target.value));
              setFrame(0);
              setFile(null);
              setWarning(null);
            }}
          >
            {SHEETS.map((sheet, i) => (
              <option key={sheetName(sheet.key)} value={i}>
                {sheet.label}
              </option>
            ))}
          </select>
        </label>
        <span className="text-white/60">
          {t.source}: {file ? file.name : loaded.custom ? t.custom : t.mock}
        </span>
        <label className="cursor-pointer rounded-lg border border-white/20 bg-white/10 px-3 py-1 hover:bg-white/20">
          {t.preview}
          <input
            type="file"
            accept="image/png"
            className="sr-only"
            onChange={(event) => {
              onFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        {file && (
          <button
            type="button"
            className="rounded-lg border border-white/20 px-3 py-1 hover:bg-white/10"
            onClick={() => {
              setFile(null);
              setWarning(null);
            }}
          >
            {t.clearPreview}
          </button>
        )}
        {!layout.opaque && (
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={chroma}
              onChange={(event) => setChroma(event.target.checked)}
              className="accent-orange-500"
            />
            {t.chroma}
          </label>
        )}
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={labels}
            onChange={(event) => setLabels(event.target.checked)}
            className="accent-orange-500"
          />
          {t.labels}
        </label>
        <a
          href={template}
          download={sheetPath(key).replaceAll('/', '_').replace('.png', '_template.png')}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-accent/60 px-3 py-1 text-accent-bright hover:bg-accent/10"
        >
          <Download className="size-4" aria-hidden="true" /> {t.template}
        </a>
      </div>
      {warning && <p className="rounded-lg bg-amber-500/20 px-3 py-2 text-sm text-amber-200">{warning}</p>}
      {!loaded.custom && !file && <p className="text-sm text-white/60">{t.noCustom}</p>}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex flex-col items-center gap-2">
          <canvas
            ref={cellRef}
            className="rounded-xl ring-1 ring-white/10"
            style={{ width: 256, height: 256 }}
          />
          <p className="font-mono text-sm">
            {t.frame} {frame} · {layout.frames[frame]}
          </p>
          <p className="max-w-64 text-center text-xs text-white/60">{label}</p>
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <canvas
            ref={sheetRef}
            className="w-full max-w-[512px] cursor-pointer rounded-xl ring-1 ring-white/10"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const col = Math.floor(((event.clientX - rect.left) / rect.width) * layout.cols);
              const row = Math.floor(((event.clientY - rect.top) / rect.height) * layout.rows);
              setFrame(Math.max(0, Math.min(layout.frames.length - 1, row * layout.cols + col)));
            }}
          />
          <p className="text-sm text-white/60">{t.drop(`games/kabum/assets/${sheetPath(key)}`)}</p>
        </div>
      </div>
    </main>
  );
}
