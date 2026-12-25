import { useTranslation } from '@shared/i18n';
import { MenuButton, Overlay } from '@shared/ui/kit';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CHARACTER_IDS, CHARACTERS } from '../engine/characters';
import { bossBattlesText } from '../i18n/text';
import { SHEET_LAYOUTS, type SheetKey, sheetPath, sheetSize } from '../renderer/sheets';
import { getSpriteBank } from '../renderer/spriteBank';

const ENTRIES: { label: string; sheet: SheetKey }[] = [
  ...CHARACTER_IDS.map((id) => ({
    label: `Hero · ${CHARACTERS[id].name}`,
    sheet: { kind: 'hero', id } as SheetKey,
  })),
  ...CHARACTER_IDS.map((id) => ({
    label: `Boss · ${CHARACTERS[id].name}`,
    sheet: { kind: 'boss', id } as SheetKey,
  })),
  { label: 'Items & FX', sheet: { kind: 'items' } },
  { label: 'Props (platforms & zones)', sheet: { kind: 'props' } },
];

const bank = getSpriteBank();
const subscribe = (fn: () => void) => bank.subscribe(fn);
const version = () => bank.version;

function checker(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  for (let y = 0; y < h; y += 16)
    for (let x = 0; x < w; x += 16) {
      ctx.fillStyle = (x / 16 + y / 16) % 2 === 0 ? '#2a2540' : '#1f1b30';
      ctx.fillRect(x, y, 16, 16);
    }
}

/** Debug-only viewer of every live sheet (custom PNG or procedural art) with frame labels. */
export function SpriteInspector({ onClose }: { onClose: () => void }) {
  const t = useTranslation(bossBattlesText).inspector;
  const [index, setIndex] = useState(0);
  const ref = useRef<HTMLCanvasElement>(null);
  const v = useSyncExternalStore(subscribe, version, version);
  const entry = ENTRIES[index];
  const custom = bank.get(entry.sheet).custom;

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || v < 0) return;
    const layout = SHEET_LAYOUTS[entry.sheet.kind];
    const { width, height } = sheetSize(entry.sheet.kind);
    c.width = width;
    c.height = height;
    checker(ctx, width, height);
    ctx.drawImage(bank.get(entry.sheet).canvas, 0, 0);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    const cell = layout.cell;
    layout.frames.forEach((name, i) => {
      const x = (i % layout.cols) * cell;
      const y = Math.floor(i / layout.cols) * cell;
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(x + 3, y + 3, ctx.measureText(name).width + 6, 15);
      ctx.fillStyle = '#fff';
      ctx.fillText(name, x + 6, y + 5);
    });
  }, [entry, v]);

  return (
    <Overlay wide>
      <h2 className="font-display text-2xl font-black text-accent-bright">{t.title}</h2>
      <label className="flex items-center gap-2 text-sm">
        <select
          value={index}
          onChange={(event) => setIndex(Number(event.currentTarget.value))}
          className="rounded-md border border-white/20 bg-black/60 px-2 py-1"
        >
          {ENTRIES.map((e, i) => (
            <option key={e.label} value={i}>
              {e.label}
            </option>
          ))}
        </select>
        <span className={custom ? 'text-green-400' : 'text-white/60'}>{custom ? t.custom : t.mock}</span>
      </label>
      <code className="text-xs text-white/60">games/boss-battles/assets/{sheetPath(entry.sheet)}</code>
      <div className="max-h-[60dvh] w-full overflow-auto">
        <canvas ref={ref} className="mx-auto max-h-[62dvh] max-w-full" />
      </div>
      <MenuButton primary autoFocus back onClick={onClose}>
        {t.back}
      </MenuButton>
    </Overlay>
  );
}
