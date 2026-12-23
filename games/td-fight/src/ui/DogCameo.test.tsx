// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DogCameoView } from './DogCameo';
import { DOGS } from './dogCameos';

afterEach(cleanup);

describe('DogCameoView orientation', () => {
  it('faces the right on the left side and flips to face inward on the right', () => {
    const { rerender } = render(
      <DogCameoView cameo={{ key: 1, dog: DOGS[0], side: 'left' }} paused={false} onDone={() => undefined} />,
    );
    const cameo = screen.getByRole('img', { name: `${DOGS[0].name} barks` });
    expect(cameo.querySelector('img')?.classList.contains('-scale-x-100')).toBe(false);

    rerender(
      <DogCameoView
        cameo={{ key: 2, dog: DOGS[0], side: 'right' }}
        paused={false}
        onDone={() => undefined}
      />,
    );
    expect(cameo.querySelector('img')?.classList.contains('-scale-x-100')).toBe(true);
  });
});
