// @vitest-environment jsdom
import { LANGUAGE_STORAGE_KEY } from '@shared/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { initialSave, useSaveStore } from './state/useSaveStore';

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
  useSaveStore.setState({ ...initialSave });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('first launch', () => {
  it('asks "Who are you?", then starts the picked Josista alone as Captain', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Who are you?' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Kavis' }));

    const { roster } = useSaveStore.getState();
    expect(roster.starterId).toBe('kavis');
    expect(roster.captainId).toBe('kavis');
    expect(roster.activeSquadIds).toEqual(['kavis']);
    expect(screen.getByText('Captain: Kavis')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /National League/ }));
    expect(screen.getByRole('button', { name: /Stage 1/ }).hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: /Stage 2/ }).hasAttribute('disabled')).toBe(true);
  });
});
