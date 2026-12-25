import type { CharacterId } from './types';

/**
 * The regular bosses' knockout: a stagger (shaking, flickering, little explosions), a big boom, then
 * an exit in the boss's style, and a short beat for the hero's victory pose before the results.
 * The final boss keeps its own ending (the Axe and the bridge collapse).
 */
export type BossExitStyle = 'blast_off' | 'poof' | 'topple';

export const BOSS_DOWN_STAGGER = 1.1;
export const BOSS_DOWN_EXIT = 1.3;
export const BOSS_DOWN_TIME = 3.2;

const STYLES: Partial<Record<CharacterId, BossExitStyle>> = {
  didigo: 'topple',
  bia: 'blast_off',
  marcelo: 'poof',
  kavis: 'blast_off',
  drica: 'poof',
  mariana: 'topple',
  astephanie: 'poof',
  maris: 'blast_off',
  flaviane: 'topple',
};

export function bossExitStyle(id: CharacterId): BossExitStyle {
  return STYLES[id] ?? 'poof';
}

export type BossExitPose = {
  dx: number;
  dy: number;
  rot: number;
  scale: number;
  alpha: number;
  /** 0..1 white flicker during the stagger. */
  flash: number;
  /** Sink below the floor (topple): clip the sprite at the floor line. */
  clipToFloor: boolean;
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeIn = (u: number) => u * u;
const easeOut = (u: number) => 1 - (1 - u) * (1 - u);

/** Exit progress 0..1 (0 during the stagger, 1 once the boss is gone). */
export function exitProgress(t: number): number {
  return clamp01((t - BOSS_DOWN_STAGGER) / BOSS_DOWN_EXIT);
}

/**
 * Where the boss sprite sits `t` seconds into the knockout, relative to where it went down.
 * `facing` is the boss's facing; it is knocked away from it.
 */
export function bossExitPose(
  style: BossExitStyle,
  t: number,
  facing: number,
  reducedMotion = false,
): BossExitPose {
  const pose: BossExitPose = { dx: 0, dy: 0, rot: 0, scale: 1, alpha: 1, flash: 0, clipToFloor: false };
  if (t < BOSS_DOWN_STAGGER) {
    if (!reducedMotion) {
      const k = 1 - (t / BOSS_DOWN_STAGGER) * 0.4;
      pose.dx = Math.sin(t * 70) * 2.5 * k;
      pose.rot = Math.sin(t * 23) * 0.06 * k;
    }
    pose.flash = Math.floor(t * 14) % 2 === 0 ? 0.75 : 0;
    return pose;
  }
  const u = exitProgress(t);
  const away = -facing || 1;
  if (style === 'blast_off') {
    pose.dx = away * easeIn(u) * 220;
    pose.dy = -(u * 70 + easeIn(u) * 300);
    pose.rot = reducedMotion ? 0 : away * u * 14;
    pose.scale = 1 - 0.8 * u;
    pose.alpha = u < 1 ? 1 : 0;
  } else if (style === 'poof') {
    const swell = clamp01(u / 0.22);
    if (u < 0.22) {
      pose.scale = 1 + 0.3 * easeOut(swell);
      pose.dy = -4 * swell;
    } else {
      const shrink = clamp01((u - 0.22) / 0.18);
      pose.scale = 1.3 * (1 - shrink);
      pose.dy = -4 - shrink * 10;
      pose.alpha = 1 - shrink;
    }
  } else {
    const fall = clamp01(u / 0.4);
    pose.rot = away * (Math.PI / 2) * easeIn(fall);
    const sink = clamp01((u - 0.55) / 0.45);
    pose.dy = easeIn(sink) * 80;
    pose.clipToFloor = sink > 0;
    pose.alpha = u < 1 ? 1 : 0;
  }
  return pose;
}
