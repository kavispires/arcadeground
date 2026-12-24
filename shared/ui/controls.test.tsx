import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setControls } from '../controls';
import { ButtonPrompt } from './controls';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('ButtonPrompt', () => {
  it("names the selected controller's button as a glyph, never a bare letter", () => {
    setControls('xbox');
    render(
      <ButtonPrompt binding={{ keyboard: ['Space'], xbox: ['A'], touch: ['BOMB'] }}>next round</ButtonPrompt>,
    );
    const button = screen.getByRole('img', { name: 'Xbox A' });
    expect(button.classList.contains('rounded-full')).toBe(true);
    expect(button.querySelector('span')?.style.color).toBe('rgb(127, 216, 88)');

    act(() => setControls('keyboard'));
    expect(screen.getByText('Space').tagName).toBe('KBD');
    expect(screen.queryByRole('img', { name: 'Xbox A' })).toBeNull();
  });

  it('shows just the text when the scheme has no binding', () => {
    setControls('touch');
    render(<ButtonPrompt binding={{ keyboard: ['Esc'], xbox: ['Menu'], touch: [] }}>Pause</ButtonPrompt>);
    expect(screen.getByText('Pause').parentElement?.childElementCount).toBe(1);
  });
});
