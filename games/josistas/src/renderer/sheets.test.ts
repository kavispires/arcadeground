import { describe, expect, it } from 'vitest';
import type { SeatPose } from '../engine/types';
import {
  characterFormatInfo,
  characterSheetFormat,
  frameCell,
  portraitFrame,
  SEAT_POSES,
  seatFrame,
  sheetSize,
} from './sheets';

const FULL = characterFormatInfo('full').views;
const FRONT_SIDE = characterFormatInfo('front_side').views;
const LEGACY = characterFormatInfo('legacy').views;

describe('character sheet layout', () => {
  it('is a 1024 × 1536 sheet: front rows, side rows, back rows', () => {
    expect(sheetSize('character')).toEqual({ width: 1024, height: 1536 });
    expect(frameCell('character', seatFrame(3, 'lift', FULL).index)).toEqual({ col: 0, row: 3 });
    expect(frameCell('character', seatFrame(0, 'hands_up', FULL).index)).toEqual({ col: 1, row: 5 });
  });

  it('tells the formats apart by size', () => {
    expect(characterSheetFormat(1024, 1536)).toBe('full');
    expect(characterSheetFormat(1024, 1024)).toBe('front_side');
    expect(characterSheetFormat(512, 256)).toBe('legacy');
    expect(characterFormatInfo('front_side').rows).toBe(4);
    expect(characterFormatInfo('legacy').rows).toBe(2);
  });
});

describe('seatFrame', () => {
  it.each(SEAT_POSES.map((pose, i) => [pose, i] as const))(
    '%s: front for North, side for East / West',
    (pose, i) => {
      expect(seatFrame(2, pose, FULL)).toEqual({ index: i, mirror: false });
      expect(seatFrame(3, pose, FULL)).toEqual({ index: 8 + i, mirror: false });
      expect(seatFrame(1, pose, FULL)).toEqual({ index: 8 + i, mirror: true });
    },
  );

  it('South plays with its back to the camera and turns around for oops and cheer', () => {
    const back: SeatPose[] = ['bob_1', 'bob_2', 'pass_right', 'pass_left', 'lift', 'hands_up'];
    back.forEach((pose, i) => {
      expect(seatFrame(0, pose, FULL)).toEqual({ index: 16 + i, mirror: false });
    });
    expect(seatFrame(0, 'oops', FULL)).toEqual({ index: 6, mirror: false });
    expect(seatFrame(0, 'cheer', FULL)).toEqual({ index: 7, mirror: false });
  });

  it('a 1024 × 1024 sheet keeps South in the front view and the side seats in profile', () => {
    expect(seatFrame(0, 'bob_1', FRONT_SIDE)).toEqual({ index: 0, mirror: false });
    expect(seatFrame(0, 'pass_left', FRONT_SIDE)).toEqual({ index: 3, mirror: false });
    expect(seatFrame(1, 'bob_1', FRONT_SIDE)).toEqual({ index: 8, mirror: true });
  });

  it('a legacy sheet uses the front view everywhere, mirroring West', () => {
    expect(seatFrame(0, 'bob_1', LEGACY)).toEqual({ index: 0, mirror: false });
    expect(seatFrame(1, 'cheer', LEGACY)).toEqual({ index: 7, mirror: false });
    expect(seatFrame(3, 'cheer', LEGACY)).toEqual({ index: 7, mirror: true });
  });
});

describe('portrait cell', () => {
  it('sits in row 6, cell 3; the collect moment uses the front cheer', () => {
    expect(frameCell('character', portraitFrame(FULL))).toEqual({ col: 2, row: 5 });
    expect(seatFrame(0, 'cheer', FULL)).toEqual({ index: 7, mirror: false });
  });

  it('falls back to a cropped front pose when a sheet lacks it', () => {
    expect(portraitFrame(FRONT_SIDE)).toBe(0);
    expect(portraitFrame(LEGACY, 'cheer')).toBe(7);
    expect(portraitFrame({ ...FULL, portrait: false })).toBe(0);
  });
});
