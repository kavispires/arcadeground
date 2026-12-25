/** The Rank Curve (spec §6): fight slots 1..8 scale boss tempo; slot 9 (final boss) is the baseline. */
import type { RankScaling } from './types';

type Row = readonly [speed: number, cooldown: number, opening: number, telegraph: number];

const CURVE: readonly Row[] = [
  [0.84, 1.25, 1.25, 1.15],
  [0.88, 1.18, 1.19, 1.11],
  [0.92, 1.11, 1.13, 1.07],
  [0.96, 1.04, 1.07, 1.03],
  [1.0, 0.98, 1.01, 1.0],
  [1.04, 0.92, 0.95, 0.96],
  [1.08, 0.86, 0.9, 0.93],
  [1.12, 0.8, 0.85, 0.9],
];

export const BASELINE_SCALING: RankScaling = {
  slot: 9,
  speedMult: 1,
  cooldownMult: 1,
  openingMult: 1,
  telegraphMult: 1,
  extraBurstP2: 0,
  extraBurstP3: 0,
};

/** Slots outside 1..8 (the final boss, replays from tests) get the baseline. */
export function rankScaling(slot: number): RankScaling {
  const row = Number.isInteger(slot) ? CURVE[slot - 1] : undefined;
  if (!row) return { ...BASELINE_SCALING, slot };
  const [speedMult, cooldownMult, openingMult, telegraphMult] = row;
  return {
    slot,
    speedMult,
    cooldownMult,
    openingMult,
    telegraphMult,
    extraBurstP2: slot >= 7 ? 1 : 0,
    extraBurstP3: slot >= 6 ? 1 : 0,
  };
}

/** Extra projectiles to add to a burst in the given phase. */
export function extraBurst(scaling: RankScaling, phase: number): number {
  if (phase === 2) return scaling.extraBurstP2;
  if (phase >= 3) return scaling.extraBurstP3;
  return 0;
}
