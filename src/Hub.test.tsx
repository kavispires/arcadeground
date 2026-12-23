import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { LANGUAGE_STORAGE_KEY } from '@shared/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { games } from './games';
import { Hub } from './Hub';

afterEach(() => localStorage.clear());

describe('Hub', () => {
  it('switches every card to Portuguese with the flag and remembers it', () => {
    const { unmount } = render(<Hub />);
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Português (Brasil)' }));

    const tdFight = screen.getByRole('link', { name: /^TD Fight\b/ });
    expect(within(tdFight).getByText('Um jogador')).toBeVisible();
    expect(within(tdFight).getByText('Jogar')).toBeVisible();
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('pt');
    expect(document.documentElement.lang).toBe('pt-BR');

    unmount();
    render(<Hub />);
    expect(screen.getByRole('button', { name: 'Português (Brasil)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('Inspirado em Super Pang')).toBeVisible();
  });

  it('distinguishes the remakes from their inspirations', () => {
    render(<Hub />);

    const biaPop = screen.getByRole('link', { name: /^Bia Pop!/ });
    expect(within(biaPop).getByText('Inspired by Super Pang')).toBeVisible();
    expect(biaPop).toHaveAttribute('href', '/games/bia-pop/');
  });

  it('shows the TD Fight poster on a single-player card', () => {
    const { container } = render(<Hub />);

    const tdFight = screen.getByRole('link', { name: /^TD Fight\b/ });
    expect(container.querySelector('img[src="/td-fight/poster.jpg"]')).not.toBeNull();
    expect(tdFight).toContainElement(container.querySelector('img[src="/td-fight/poster.jpg"]'));
    expect(within(tdFight).getByText('Single player')).toBeVisible();
    expect(within(tdFight).getByText(/^A single-player fighting ladder:/)).toBeVisible();
    expect(within(tdFight).queryByText('Local 2P')).toBeNull();
  });

  it('lists TD Fight first', () => {
    render(<Hub />);
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('TD Fight');
  });

  it('registers every game folder and links each visible one', () => {
    const folders = readdirSync(resolve(import.meta.dirname, '../games'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(games.map((game) => game.id).sort()).toEqual(folders);

    render(<Hub />);
    for (const game of games) {
      const link = screen.queryByRole('link', { name: new RegExp(game.title) });
      if (game.hidden) expect(link).toBeNull();
      else expect(link).toHaveAttribute('href', `/games/${game.id}/`);
    }
  });

  it('keeps Hotline Pizza off the selection page', () => {
    render(<Hub />);
    expect(screen.queryByText('Hotline Pizza')).toBeNull();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
  });
});
