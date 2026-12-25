import { useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import { useEffect, useRef, useState } from 'react';
import { ALL_JOSISTA_IDS } from '../engine/josistas';
import { josistasText } from '../i18n/text';
import {
  BACK_POSES,
  BALL_FX_FRAMES,
  COLLECT_BALL_ANCHOR,
  characterFormatInfo,
  characterSheetFormat,
  poseIndex,
  SEAT_POSES,
  SHEET_LAYOUTS,
  type SheetKey,
  sheetName,
  sheetPath,
  sheetSize,
} from '../renderer/sheets';
import { getSpriteBank, type LoadedSheet } from '../renderer/spriteBank';

const KEYS: SheetKey[] = [
  ...ALL_JOSISTA_IDS.map((id) => ({ kind: 'character' as const, id })),
  { kind: 'character', id: 'rookie' },
  { kind: 'balls_fx' },
];

/** Frame names of a character sheet, row by row (front, side, back), then the portrait and the spare cell. */
const CHARACTER_NAMES: readonly string[] = [
  ...SEAT_POSES,
  ...SEAT_POSES,
  ...BACK_POSES,
  'portrait',
  'spare (not used)',
];

/** Draws `rows` rows of a sheet (from `firstRow`) with each frame's name on it. */
function SheetView({
  sheetKey,
  loaded,
  chroma,
  firstRow,
  rows,
  label,
}: {
  sheetKey: SheetKey;
  loaded: LoadedSheet;
  chroma: boolean;
  firstRow: number;
  rows: number;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { cols, cell } = SHEET_LAYOUTS[sheetKey.kind];
  const { width } = sheetSize(sheetKey.kind);
  const height = rows * cell;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    const raw = !chroma && loaded.raw;
    if (raw) {
      // The unkeyed image, cut by its own format's rows (older formats lack the later views).
      const totalRows =
        sheetKey.kind === 'character'
          ? characterFormatInfo(characterSheetFormat(raw.naturalWidth, raw.naturalHeight)).rows
          : SHEET_LAYOUTS[sheetKey.kind].rows;
      const h = raw.naturalHeight / totalRows;
      const shown = Math.min(rows, totalRows - firstRow);
      if (shown > 0)
        ctx.drawImage(raw, 0, firstRow * h, raw.naturalWidth, shown * h, 0, 0, width, shown * cell);
    } else {
      ctx.drawImage(loaded.canvas, 0, firstRow * cell, width, height, 0, 0, width, height);
    }
    const names = sheetKey.kind === 'character' ? CHARACTER_NAMES : BALL_FX_FRAMES;
    ctx.font = `bold ${cell / 10}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (let i = 0; i < rows * cols; i++) {
      const index = firstRow * cols + i;
      const x = (i % cols) * cell;
      const y = Math.floor(i / cols) * cell;
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText(names[index], x + cell / 2, y + cell - 4);
      if (sheetKey.kind === 'character' && index === poseIndex('cheer')) {
        // Where the game draws a colour ball South just collected.
        ctx.strokeStyle = 'rgba(253,224,71,0.9)';
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(x + COLLECT_BALL_ANCHOR.x, y + COLLECT_BALL_ANCHOR.y, COLLECT_BALL_ANCHOR.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }, [loaded, chroma, width, height, cell, cols, firstRow, rows, sheetKey.kind]);
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="text-xs text-white/70">{label}</figcaption>
      <canvas
        ref={ref}
        width={width}
        height={height}
        className="w-full max-w-lg rounded-lg bg-[repeating-conic-gradient(#333_0_25%,#222_0_50%)] bg-[length:16px_16px]"
        role="img"
        aria-label={`${sheetName(sheetKey)} · ${label}`}
      />
    </figure>
  );
}

/** Debug-only: every replaceable sheet (character sheets in front, side and back views), custom art or the procedural stand-in. */
export function SpriteInspector({ onClose }: { onClose: () => void }) {
  const t = useTranslation(josistasText).inspector;
  const [chroma, setChroma] = useState(true);
  return (
    <Screen>
      <h1 className="font-display text-3xl font-black text-accent-bright italic">{t.title}</h1>
      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={chroma}
          onChange={(event) => setChroma(event.target.checked)}
          className="accent-yellow-500"
        />
        {t.chroma}
      </label>
      <ul className="grid w-full gap-4 md:grid-cols-2">
        {KEYS.map((key) => {
          const loaded = getSpriteBank().get(key);
          const character = key.kind === 'character';
          return (
            <li key={sheetName(key)} className="flex flex-col gap-2 rounded-xl bg-ink-soft/80 p-2">
              <span className="font-mono text-xs">
                {t.sheet}: assets/{sheetPath(key)} ·{' '}
                <span className={loaded.custom ? 'text-emerald-300' : 'text-white/60'}>
                  {loaded.custom ? t.custom : t.procedural}
                </span>
              </span>
              {character ? (
                <>
                  <SheetView
                    sheetKey={key}
                    loaded={loaded}
                    chroma={chroma}
                    firstRow={0}
                    rows={2}
                    label={t.front}
                  />
                  {loaded.views.side ? (
                    <SheetView
                      sheetKey={key}
                      loaded={loaded}
                      chroma={chroma}
                      firstRow={2}
                      rows={2}
                      label={t.side}
                    />
                  ) : (
                    <span className="text-xs text-amber-300">{t.noSide}</span>
                  )}
                  {loaded.views.back ? (
                    <SheetView
                      sheetKey={key}
                      loaded={loaded}
                      chroma={chroma}
                      firstRow={4}
                      rows={2}
                      label={t.backView}
                    />
                  ) : (
                    <span className="text-xs text-amber-300">{t.noBack}</span>
                  )}
                  {!loaded.views.portrait && <span className="text-xs text-amber-300">{t.noPortrait}</span>}
                </>
              ) : (
                <SheetView
                  sheetKey={key}
                  loaded={loaded}
                  chroma={chroma}
                  firstRow={0}
                  rows={4}
                  label={sheetName(key)}
                />
              )}
            </li>
          );
        })}
      </ul>
      <MenuButton back autoFocus onClick={onClose}>
        {t.back}
      </MenuButton>
    </Screen>
  );
}
