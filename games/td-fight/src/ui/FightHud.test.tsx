// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SpecialCallouts } from './FightHud';

afterEach(cleanup);

describe('SpecialCallouts', () => {
  it("splashes each special name on its attacker's side under the combo counter", () => {
    render(
      <SpecialCallouts
        paused={false}
        onDone={() => undefined}
        callouts={[
          { key: 1, slot: 0, moveId: 'mariana_impatient_kick' },
          { key: 2, slot: 1, moveId: 'didigo_volt_bolt' },
        ]}
      />,
    );
    const [left, right] = screen.getAllByRole('status');
    expect(left.textContent).toBe('Impatient Kick!');
    expect(left.dataset.side).toBe('left');
    expect(left.className).toContain('top-[108px]');
    expect(right.textContent).toBe('Volt Bolt!');
    expect(right.dataset.side).toBe('right');
  });
});
