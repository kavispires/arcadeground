/**
 * Escalating rage overlays (spec §6): per-phase tint, steam, jitter, anger vein and a crackling outline,
 * plus the soundtrack tempo for each phase. Pure numbers here; `canvasRenderer` paints them.
 */

export type RageLevel = {
  /** Red tint strength 0..1 (the last final-boss step cycles a rainbow-crimson instead). */
  tint: number;
  rainbow: boolean;
  /** Ear-steam puffs per second. */
  steam: number;
  /** Idle bob speed multiplier. */
  bob: number;
  /** Jitter amplitude in logical px. */
  jitter: number;
  /** Anger vein: never, on wind-ups only, or always. */
  vein: 'none' | 'windup' | 'always';
  outline: boolean;
  tempo: number;
};

const REGULAR: RageLevel[] = [
  { tint: 0, rainbow: false, steam: 0, bob: 1, jitter: 0, vein: 'none', outline: false, tempo: 1 },
  {
    tint: 0.12,
    rainbow: false,
    steam: 0.8,
    bob: 1.35,
    jitter: 0,
    vein: 'windup',
    outline: false,
    tempo: 1.12,
  },
  { tint: 0.25, rainbow: false, steam: 3, bob: 1.7, jitter: 0.8, vein: 'always', outline: true, tempo: 1.25 },
];

const FINAL: RageLevel[] = [
  { tint: 0, rainbow: false, steam: 0, bob: 1, jitter: 0, vein: 'none', outline: false, tempo: 1 },
  { tint: 0.1, rainbow: false, steam: 0.6, bob: 1.2, jitter: 0, vein: 'windup', outline: false, tempo: 1.08 },
  {
    tint: 0.18,
    rainbow: false,
    steam: 1.5,
    bob: 1.4,
    jitter: 0.4,
    vein: 'windup',
    outline: false,
    tempo: 1.16,
  },
  {
    tint: 0.26,
    rainbow: false,
    steam: 2.5,
    bob: 1.6,
    jitter: 0.7,
    vein: 'always',
    outline: true,
    tempo: 1.24,
  },
  { tint: 0.3, rainbow: true, steam: 3.5, bob: 1.8, jitter: 1, vein: 'always', outline: true, tempo: 1.32 },
];

export function rageLevel(phase: number, isFinal: boolean): RageLevel {
  const table = isFinal ? FINAL : REGULAR;
  return table[Math.max(0, Math.min(table.length - 1, phase - 1))];
}

/** Music tempo multiplier for a boss phase. */
export function rageTempo(phase: number, isFinal: boolean): number {
  return rageLevel(phase, isFinal).tempo;
}

/** The tint colour at time `t` (crimson, or a cycling rainbow-crimson for the final step). */
export function rageColor(level: RageLevel, t: number): string {
  if (!level.rainbow) return '#dc2626';
  const hue = (t * 240) % 360;
  return `hsl(${hue < 180 ? hue * 0.2 : hue} 90% 50%)`;
}

/** Pulsing tint alpha. */
export function rageAlpha(level: RageLevel, t: number, reducedMotion: boolean): number {
  if (level.tint <= 0) return 0;
  if (reducedMotion || level.tint < 0.2) return level.tint;
  return level.tint * (0.8 + 0.2 * Math.sin(t * 8));
}
