import { describe, expect, it } from 'vitest';
import { LOGICAL_WIDTH } from '../engine/constants';
import { calloutFor } from './PickupCallout';

const left = LOGICAL_WIDTH * 0.2;
const right = LOGICAL_WIDTH * 0.8;

describe('pickup callout', () => {
  it('names the prize on the half of the arena away from Bia', () => {
    const events = [{ type: 'pickup', pickup: 'double', x: left, y: 0 }] as const;
    expect(calloutFor(events, left, 'en')).toMatchObject({ text: 'Double harpoon', side: 'right' });
    expect(calloutFor(events, right, 'pt')).toMatchObject({ text: 'Arpão duplo', side: 'left' });
  });

  it('calls out golden balloons too', () => {
    expect(calloutFor([{ type: 'star', count: 4 }], left, 'pt')?.text).toBe('Estrela');
    expect(calloutFor([{ type: 'freeze' }], left, 'en')?.text).toBe('Clock');
  });

  it('stays quiet for events that give Bia nothing', () => {
    expect(calloutFor([{ type: 'fire', weapon: 'single' }], left, 'en')).toBeNull();
  });
});
