import { DOGS, DogPicture } from '@shared/dogs';
import { useLanguage, useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { type RefObject, useEffect, useState, useSyncExternalStore } from 'react';
import type { HudSnapshot, ItemType } from '../engine/types';
import { itemName } from '../i18n/content';
import { tdKartText } from '../i18n/text';
import { MINIMAP_SIZE } from '../renderer/minimap';
import {
  ITEM_FRAMES,
  OFFICIAL_CELL,
  type OfficialFrame,
  RESCUE_LINE_START,
  RESCUE_OFFICIAL_WIDTH_PCT,
} from '../renderer/sheets';
import { getSpriteBank } from '../renderer/spriteBank';
import { SheetCell } from './SheetCell';

/** Arcade callouts stay English in every language. */
export const CALLOUTS = {
  go: 'GO!',
  lap: (lap: number, laps: number) => `LAP ${lap}/${laps}`,
  finalLap: 'FINAL LAP',
  wrongWay: 'WRONG WAY!',
  finish: 'FINISH!',
  warning: 'WARNING!',
};

export type Callout = { id: number; text: string; tone: 'go' | 'lap' | 'final' | 'finish' };

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

/** Race time as M'SS"d (SNES style). */
export function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 100));
  const tenths = total % 10;
  const seconds = Math.floor(total / 10) % 60;
  const minutes = Math.floor(total / 600);
  return `${minutes}'${String(seconds).padStart(2, '0')}"${tenths}`;
}

function ItemSlot({
  item,
  count,
  rolling,
  paused,
}: {
  item: ItemType | null;
  count: number;
  rolling: boolean;
  paused: boolean;
}) {
  const language = useLanguage();
  const t = useTranslation(tdKartText).race;
  const [spin, setSpin] = useState(0);
  useEffect(() => {
    if (!rolling || paused) return;
    const id = window.setInterval(() => setSpin((s) => s + 1), 70);
    return () => window.clearInterval(id);
  }, [rolling, paused]);
  const shown = rolling ? ITEM_FRAMES[spin % ITEM_FRAMES.length] : item;
  return (
    <div
      className="relative aspect-square w-[12cqw] rounded-[1.2cqw] border-[0.5cqw] border-white/80 bg-black/55 p-[0.6cqw] shadow-[0_0_0_0.4cqw_rgba(0,0,0,0.6)]"
      role="img"
      aria-label={`${t.item}: ${rolling ? '…' : item ? itemName(item, language) : t.noItem}`}
    >
      {shown && <SheetCell sheet={{ kind: 'items' }} frame={shown} className="size-full" />}
      {!rolling && item && count > 0 && (
        <span className="absolute -right-[1cqw] -bottom-[1cqw] rounded-full bg-accent px-[0.8cqw] text-[2.6cqw] font-black text-ink">
          ×{count + 1}
        </span>
      )}
    </div>
  );
}

const OUTLINE = '[-webkit-text-stroke:0.45cqw_#1a1022] [paint-order:stroke_fill]';

/** The race HUD over the stage: item slot, time, lap, rank, coins and the minimap. */
export function Hud({
  hud,
  minimapRef,
  callout,
  paused,
  onCalloutDone,
}: {
  hud: HudSnapshot | null;
  minimapRef: RefObject<HTMLCanvasElement | null>;
  callout: Callout | null;
  paused: boolean;
  onCalloutDone: () => void;
}) {
  const t = useTranslation(tdKartText).race;
  return (
    <div
      className="pointer-events-none absolute inset-0 font-display text-white select-none"
      data-paused={paused}
    >
      {hud && hud.phase !== 'countdown' && hud.phase !== 'fusion' && (
        <>
          <div className="absolute top-[3%] left-[2%]">
            <ItemSlot item={hud.item} count={hud.itemCount} rolling={hud.rolling} paused={paused} />
          </div>
          {hud.paoWarning && (
            <div
              className="kart-warning absolute top-[3%] left-[16%] flex items-center rounded-[1.2cqw] border-[0.5cqw] border-black bg-yellow-300 py-[0.3cqw] pr-[1.2cqw] pl-[0.3cqw]"
              role="alert"
            >
              <span className="sr-only">{t.paoWarning}</span>
              <SheetCell sheet={{ kind: 'objects' }} frame="flying_pao_1" className="size-[9cqw]" />
              <span
                aria-hidden="true"
                className="font-display text-[7cqw] leading-none font-black text-red-600 italic"
              >
                !
              </span>
            </div>
          )}
          <div
            className={clsx(
              'absolute top-[2%] right-[2%] text-right leading-none font-black italic',
              OUTLINE,
            )}
          >
            <p className="text-[4.4cqw] tabular-nums">
              <span className="sr-only">{t.time} </span>
              {formatTime(hud.timeMs)}
            </p>
            <p className="mt-[0.6cqw] text-[3.6cqw] text-accent-bright">
              LAP {hud.lap}/{hud.laps}
            </p>
          </div>
          {hud.kartCount > 1 && (
            <p
              className={clsx(
                'absolute bottom-[3%] left-[2.5%] text-[9cqw] leading-none font-black italic',
                hud.rank === 1 ? 'text-yellow-300' : 'text-white',
                OUTLINE,
              )}
            >
              <span className="sr-only">{t.rank(hud.rank, hud.kartCount)}</span>
              <span aria-hidden="true">{ordinal(hud.rank)}</span>
            </p>
          )}
          <p
            className={clsx(
              'absolute bottom-[3%] flex items-center gap-[0.8cqw] text-[3.8cqw] leading-none font-black italic',
              hud.kartCount > 1 ? 'left-[21%]' : 'left-[2.5%]',
              OUTLINE,
            )}
          >
            <span className="sr-only">{t.coins(hud.coins)}</span>
            <SheetCell sheet={{ kind: 'items' }} frame="coin" className="size-[5cqw]" />
            <span className="tabular-nums" aria-hidden="true">
              ×{hud.coins}
            </span>
          </p>
        </>
      )}
      <canvas
        ref={minimapRef}
        width={MINIMAP_SIZE}
        height={MINIMAP_SIZE}
        aria-label={t.minimap}
        role="img"
        className="absolute right-[1.5%] bottom-[2%] w-[19cqw] opacity-90"
      />
      {hud?.bossTelegraph && (
        <p
          className={clsx(
            'kart-warning absolute top-[16%] left-1/2 -translate-x-1/2 text-[5cqw] font-black text-red-400 italic',
            OUTLINE,
          )}
        >
          {CALLOUTS.warning}
        </p>
      )}
      {callout && (
        <p
          key={callout.id}
          role="status"
          onAnimationEnd={onCalloutDone}
          className={clsx(
            'kart-callout absolute inset-x-0 top-[30%] text-center text-[10cqw] leading-none font-black italic',
            callout.tone === 'go' && 'text-lime-300',
            callout.tone === 'final' && 'text-red-400',
            callout.tone === 'lap' && 'text-accent-bright',
            callout.tone === 'finish' && 'text-yellow-300',
            OUTLINE,
          )}
        >
          {callout.text}
        </p>
      )}
    </div>
  );
}

/** Traffic light held by the starter dog: three reds that light up one per second, then green. */
function TrafficLight({ count, go }: { count: number; go: boolean }) {
  const lit = go ? 3 : Math.max(0, 3 - count + 1);
  return (
    <div className="flex flex-col gap-[0.5cqw] rounded-[1cqw] border-[0.4cqw] border-black bg-zinc-800 p-[0.7cqw]">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={clsx(
            'block size-[3.2cqw] rounded-full border-[0.3cqw] border-black',
            go
              ? 'bg-lime-400 shadow-[0_0_1.5cqw_#a3e635]'
              : i < lit
                ? 'bg-red-500 shadow-[0_0_1.5cqw_#ef4444]'
                : 'bg-zinc-600',
          )}
        />
      ))}
    </div>
  );
}

/** Checkered flag drawn in CSS. */
function Flag() {
  return (
    <div className="kart-flag h-[6cqw] w-[9cqw] origin-left border-[0.3cqw] border-black bg-[conic-gradient(#000_25%,#fff_0_50%,#000_0_75%,#fff_0)] bg-size-[3cqw_3cqw]" />
  );
}

const bank = getSpriteBank();
const subscribeBank = (fn: () => void) => bank.subscribe(fn);
const hasOfficialArt = () => bank.get({ kind: 'officials' }).custom;

/** A dog official: the drawn sheet cell when `assets/officials/officials.png` exists, else the shared dog photo. */
function OfficialDog({
  frame,
  dog,
  art,
  flip,
}: {
  frame: OfficialFrame;
  dog: number;
  art: boolean;
  flip?: boolean;
}) {
  return art ? (
    <SheetCell sheet={{ kind: 'officials' }} frame={frame} className="size-full" />
  ) : (
    <DogPicture dog={DOGS[dog]} flip={flip} />
  );
}

/**
 * The four shared dogs as race officials, drawn over the stage: starter with the traffic light, the
 * WRONG WAY! sign, the rescue angler (the canvas draws the fishing line on from its hook) and the finish
 * flag. With the officials sheet, each dog's drawing carries its own traffic light, sign, rod or flag, and
 * the starter shows the live 3-2-1 count beside its drawn light.
 */
export function Officials({
  hud,
  showGo,
  paused,
}: {
  hud: HudSnapshot | null;
  showGo: boolean;
  paused: boolean;
}) {
  const art = useSyncExternalStore(subscribeBank, hasOfficialArt, hasOfficialArt);
  if (!hud) return null;
  const countdown = hud.phase === 'countdown';
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      data-paused={paused}
      aria-hidden="true"
    >
      {(countdown || showGo) && (
        <div className="kart-official absolute top-[4%] left-[30%] flex items-start gap-[0.5cqw]">
          <div className={clsx('aspect-square', art ? 'w-[16cqw]' : 'w-[13cqw]')}>
            <OfficialDog frame="starter" dog={0} art={art} />
          </div>
          {art ? (
            countdown && (
              <span
                key={hud.countdown}
                className="kart-official mt-[3cqw] font-display text-[9cqw] leading-none font-black text-white italic [-webkit-text-stroke:0.4cqw_black]"
              >
                {hud.countdown}
              </span>
            )
          ) : (
            <TrafficLight count={hud.countdown} go={!countdown} />
          )}
        </div>
      )}
      {hud.wrongWay && !hud.finished && (
        <div className="kart-official absolute top-[10%] left-1/2 flex -translate-x-1/2 flex-col items-center">
          {art ? (
            <div className="kart-warning aspect-square w-[22cqw]">
              <OfficialDog frame="wrong_way" dog={1} art />
            </div>
          ) : (
            <>
              <span className="kart-warning rounded-[1cqw] border-[0.5cqw] border-black bg-yellow-300 px-[1.6cqw] py-[0.6cqw] font-display text-[4.6cqw] leading-none font-black text-red-600 italic">
                {CALLOUTS.wrongWay}
              </span>
              <div className="-mt-[0.5cqw] aspect-square w-[13cqw]">
                <OfficialDog frame="wrong_way" dog={1} art={false} />
              </div>
            </>
          )}
        </div>
      )}
      {hud.rescuing && (
        <div
          className="kart-official absolute top-0 aspect-square"
          style={{
            width: `${RESCUE_OFFICIAL_WIDTH_PCT}cqw`,
            left: `calc(50% - ${(RESCUE_OFFICIAL_WIDTH_PCT * RESCUE_LINE_START.x) / OFFICIAL_CELL}cqw)`,
          }}
        >
          <OfficialDog frame="rescue" dog={2} art={art} flip />
        </div>
      )}
      {hud.finished && (
        <div className="kart-official absolute top-[8%] right-[24%] flex items-start">
          <div className={clsx('aspect-square', art ? 'w-[18cqw]' : 'w-[14cqw]')}>
            <OfficialDog frame="finish_flag" dog={3} art={art} />
          </div>
          {!art && <Flag />}
        </div>
      )}
    </div>
  );
}
