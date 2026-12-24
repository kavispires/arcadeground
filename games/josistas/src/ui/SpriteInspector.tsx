import { useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import { useEffect, useRef, useState } from 'react';
import { ALL_JOSISTA_IDS } from '../engine/josistas';
import { josistasText } from '../i18n/text';
import { type SheetKey, sheetName, sheetPath, sheetSize } from '../renderer/sheets';
import { getSpriteBank } from '../renderer/spriteBank';

const KEYS: SheetKey[] = [
  ...ALL_JOSISTA_IDS.map((id) => ({ kind: 'character' as const, id })),
  { kind: 'character', id: 'rookie' },
  { kind: 'balls_fx' },
];

function SheetView({ sheetKey, chroma }: { sheetKey: SheetKey; chroma: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loaded = getSpriteBank().get(sheetKey);
  const { width, height } = sheetSize(sheetKey.kind);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(!chroma && loaded.raw ? loaded.raw : loaded.canvas, 0, 0, width, height);
  }, [loaded, chroma, width, height]);
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className="w-full max-w-lg rounded-lg bg-[repeating-conic-gradient(#333_0_25%,#222_0_50%)] bg-[length:16px_16px]"
      role="img"
      aria-label={sheetName(sheetKey)}
    />
  );
}

/** Debug-only: every replaceable sheet, whether it is custom art or the procedural stand-in. */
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
          const custom = getSpriteBank().get(key).custom;
          return (
            <li key={sheetName(key)} className="flex flex-col gap-1 rounded-xl bg-ink-soft/80 p-2">
              <span className="font-mono text-xs">
                {t.sheet}: assets/{sheetPath(key)} ·{' '}
                <span className={custom ? 'text-emerald-300' : 'text-white/60'}>
                  {custom ? t.custom : t.procedural}
                </span>
              </span>
              <SheetView sheetKey={key} chroma={chroma} />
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
