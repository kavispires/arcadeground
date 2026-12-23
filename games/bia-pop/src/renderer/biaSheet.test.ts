import { describe, expect, it } from 'vitest';
import { createInitialState } from '../engine/simulation';
import { BIA_COLUMNS, BIA_FRAMES, BIA_ROWS, biaFrame } from './biaSheet';

const name = (index: number) => BIA_FRAMES[index];

describe("Bia's sprite frames", () => {
  const player = () => createInitialState({ mode: 'tour', seed: 'bia' }).player;

  it('fills the 4×3 sheet', () => {
    expect(BIA_FRAMES).toHaveLength(BIA_COLUMNS * BIA_ROWS);
  });

  it('cycles four run frames and cheers when a stage is cleared', () => {
    const bia = player();
    bia.state = 'run';
    const frames = new Set([0, 0.1, 0.2, 0.3].map((time) => name(biaFrame(bia, 'playing', 0, time))));
    expect(frames).toEqual(new Set(['run 1', 'run 2', 'run 3', 'run 4']));
    expect(name(biaFrame(bia, 'stage_clear', 0, 0))).toBe('cheer');
  });

  it('shows the shoot pose right after firing, even while running', () => {
    const bia = player();
    bia.state = 'run';
    bia.shootLockTimer = 0.05;
    expect(name(biaFrame(bia, 'playing', 0, 0))).toBe('shoot');
  });
});
