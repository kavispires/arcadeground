import type { BallColour } from '../engine/types';

/** League ball paint: plain white, and the six goal colours (also used by the HUD slots and results). */
export const WHITE_BALL = '#f1f5f9';
export const BALL_HEX: Record<BallColour, string> = {
  yellow: '#facc15',
  green: '#22c55e',
  blue: '#3b82f6',
  red: '#ef4444',
  purple: '#a855f7',
  orange: '#f97316',
};
