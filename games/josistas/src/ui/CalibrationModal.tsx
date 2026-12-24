import { useTranslation } from '@shared/i18n';
import { MenuButton, Overlay } from '@shared/ui/kit';
import { useEffect, useRef, useState } from 'react';
import type { SoundEngine } from '../audio/soundEngine';
import { CALIBRATION_LIMIT_MS } from '../engine/constants';
import { josistasText } from '../i18n/text';
import { clampOffset } from '../state/useSaveStore';

const CLICK_SEC = 0.6;
/** The first taps are usually late while the player finds the beat. */
const WARMUP_TAPS = 2;

/** Taps minus the nearest click, in ms; the average is how late the player hears and presses. */
export function measuredOffset(deltasMs: readonly number[]): number | null {
  const used = deltasMs.slice(WARMUP_TAPS);
  if (used.length < 4) return null;
  return clampOffset(Math.round(used.reduce((sum, d) => sum + d, 0) / used.length));
}

/**
 * Audio-offset calibration (spec §11): a ±150 ms slider plus tap-along. A metronome clacks on the
 * AudioContext and each tap is compared with the nearest clack.
 */
export function CalibrationModal({
  sound,
  offsetMs,
  onChange,
  onClose,
}: {
  sound: SoundEngine;
  offsetMs: number;
  onChange: (ms: number) => void;
  onClose: () => void;
}) {
  const t = useTranslation(josistasText).calibration;
  const [deltas, setDeltas] = useState<number[]>([]);
  const clicks = useRef<number[]>([]);
  const hasAudio = !!sound.context;

  useEffect(() => {
    sound.unlock();
    const ctx = sound.context;
    if (!ctx) return;
    const click = () => {
      clicks.current = [...clicks.current.slice(-8), ctx.currentTime];
      sound.blip();
    };
    click();
    const id = window.setInterval(click, CLICK_SEC * 1000);
    return () => window.clearInterval(id);
  }, [sound]);

  const tap = () => {
    const ctx = sound.context;
    if (!ctx || clicks.current.length === 0) return;
    const now = ctx.currentTime;
    const nearest = clicks.current.reduce((best, c) => (Math.abs(now - c) < Math.abs(now - best) ? c : best));
    setDeltas((list) => [...list, Math.round((now - nearest) * 1000)]);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || !/^(Arrow|Key[WASD]$|Space$)/.test(event.code)) return;
      event.preventDefault();
      tap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const measured = measuredOffset(deltas);
  return (
    <Overlay wide>
      <h2 className="font-display text-2xl font-black text-accent-bright italic">{t.title}</h2>
      <p className="max-w-md text-sm text-white/80">{hasAudio ? t.intro : t.noAudio}</p>
      <label className="flex w-full max-w-sm flex-col gap-1 text-sm">
        <span>
          {t.offset}: {offsetMs > 0 ? '+' : ''}
          {offsetMs} ms
        </span>
        <input
          type="range"
          min={-CALIBRATION_LIMIT_MS}
          max={CALIBRATION_LIMIT_MS}
          step={5}
          value={offsetMs}
          onChange={(event) => onChange(Number(event.target.value))}
          className="accent-yellow-500"
        />
      </label>
      {hasAudio && (
        <>
          <button
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              tap();
            }}
            className="size-28 rounded-full border-4 border-accent bg-accent/20 font-display text-2xl font-black text-white active:bg-accent/50"
          >
            {t.tap}
          </button>
          <p className="text-sm text-white/70">
            {t.taps(deltas.length)}
            {measured !== null && ` · ${t.measured(measured)}`}
          </p>
        </>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {measured !== null && (
          <MenuButton
            onClick={() => {
              onChange(measured);
              setDeltas([]);
            }}
          >
            {t.apply}
          </MenuButton>
        )}
        <MenuButton onClick={() => onChange(0)}>{t.reset}</MenuButton>
        <MenuButton primary autoFocus back onClick={onClose}>
          {t.done}
        </MenuButton>
      </div>
    </Overlay>
  );
}
