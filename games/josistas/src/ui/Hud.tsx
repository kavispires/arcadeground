import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { canCollect, meterFill } from '../engine/colours';
import { ENDLESS_MISSES } from '../engine/constants';
import { bossComposure, currentPerks } from '../engine/match';
import type { BallColour } from '../engine/types';
import { josistasText } from '../i18n/text';
import { BALL_HEX } from '../renderer/ballColours';
import type { GameController } from './gameController';
import { CollectGlyph } from './MoveButton';

interface Snapshot {
  score: number;
  streak: number;
  hype: number;
  composure: number | null;
  misses: number;
  bpm: number;
  /** League colour goal: collected colours (comma-joined so snapshots compare by value), charge, collect (A) prompt. */
  colours: string | null;
  charge: number;
  collectable: boolean;
}

function snapshot(controller: GameController): Snapshot {
  const { match } = controller;
  return {
    score: match.judge.score,
    streak: match.judge.streak,
    hype: match.judge.hype,
    composure: match.stage?.boss ? bossComposure(match) : null,
    misses: match.judge.misses,
    bpm: Math.round(match.chart.tempo.bpmAt(Math.max(0, match.beat))),
    colours: match.colours ? match.colours.collected.join(',') : null,
    charge: match.colours ? Math.round(meterFill(match.colours) * 50) / 50 : 0,
    collectable: !!match.colours && canCollect(match.colours, match.chart, match.beat, currentPerks(match)),
  };
}

/** The stage's 3 target colours: outlined until collected, then filled. */
export function ColourSlots({
  targets,
  collected,
  label,
}: {
  targets: readonly BallColour[];
  collected: readonly BallColour[];
  label: string;
}) {
  const names = useTranslation(josistasText).colourNames;
  return (
    <span
      className="flex items-center gap-1"
      role="img"
      aria-label={`${label}: ${collected.length}/${targets.length}`}
    >
      {targets.map((colour) => {
        const done = collected.includes(colour);
        return (
          <span
            key={colour}
            title={names[colour]}
            data-collected={done}
            className="size-3.5 rounded-full border-2"
            style={{ borderColor: BALL_HEX[colour], background: done ? BALL_HEX[colour] : 'transparent' }}
          />
        );
      })}
    </span>
  );
}

const same = (a: Snapshot, b: Snapshot) =>
  (Object.keys(a) as (keyof Snapshot)[]).every((key) => a[key] === b[key]);

function Meter({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className="flex min-w-16 flex-1 flex-col gap-0.5">
      <span className="text-[10px] tracking-wider text-white/60 uppercase">{label}</span>
      <span className="sr-only">{Math.round(value * 100)}%</span>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className={clsx('h-full transition-[width]', className)} style={{ width: `${value * 100}%` }} />
      </div>
    </div>
  );
}

/** Score, combo, Hype (or the Grand Final's Boss Composure), Endless misses and pause / mute buttons. */
export function Hud({
  controller,
  muted,
  onPause,
  onToggleMute,
}: {
  controller: GameController;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}) {
  const t = useTranslation(josistasText).hud;
  const [hud, setHud] = useState(() => snapshot(controller));
  useEffect(() => {
    let last = snapshot(controller);
    setHud(last);
    const id = window.setInterval(() => {
      const next = snapshot(controller);
      if (!same(last, next)) {
        last = next;
        setHud(next);
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [controller]);
  const endless = controller.match.mode === 'endless';
  const targets = controller.match.colours?.targets ?? [];
  const collected = (hud.colours ? hud.colours.split(',') : []) as BallColour[];
  return (
    <div className="flex items-center gap-3 bg-ink-soft/95 px-3 py-1.5 text-white">
      <div className="flex flex-col leading-none">
        <span className="text-[10px] tracking-wider text-white/60 uppercase">{t.score}</span>
        <span className="font-mono text-lg font-bold text-accent-bright tabular-nums">{hud.score}</span>
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-[10px] tracking-wider text-white/60 uppercase">{t.combo}</span>
        <span className="font-mono text-lg font-bold tabular-nums">{hud.streak}</span>
      </div>
      {hud.colours !== null && (
        <div className="flex flex-col gap-0.5" data-testid="colour-goal">
          <span className="text-[10px] tracking-wider text-white/60 uppercase">{t.colours}</span>
          <div className="flex items-center gap-1.5">
            <ColourSlots targets={targets} collected={collected} label={t.colours} />
            <span
              className={clsx('inline-flex', !hud.collectable && 'invisible')}
              aria-hidden={!hud.collectable}
            >
              <CollectGlyph />
            </span>
          </div>
          <div
            aria-hidden="true"
            title={t.meter}
            className="h-1 w-full overflow-hidden rounded-full bg-white/10"
          >
            <div
              className="h-full bg-white/80 transition-[width]"
              style={{ width: `${hud.charge * 100}%` }}
            />
          </div>
        </div>
      )}
      <Meter label={t.hype} value={hud.hype} className="bg-gradient-to-r from-accent-deep to-accent-bright" />
      {hud.composure !== null && (
        <Meter
          label={t.composure}
          value={hud.composure}
          className="bg-gradient-to-r from-fuchsia-700 to-rose-400"
        />
      )}
      {endless && (
        <span className="font-mono text-xs font-bold text-rose-300">
          {t.misses(hud.misses, ENDLESS_MISSES)}
        </span>
      )}
      <span className="hidden font-mono text-xs text-white/60 sm:inline">{hud.bpm} BPM</span>
      <div className="ml-auto flex gap-1">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? t.unmute : t.mute}
          className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
        >
          {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </button>
        <button
          type="button"
          onClick={onPause}
          aria-label={t.pause}
          className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
        >
          <Pause className="size-5" />
        </button>
      </div>
    </div>
  );
}
