import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { games } from './games';
import { Hub } from './Hub';

describe('Hub', () => {
  it('distinguishes the remakes from their inspirations', () => {
    render(<Hub />);

    const popRush = screen.getByRole('link', { name: /^Pop Rush\b/ });
    expect(within(popRush).getByText('Inspired by Super Pang')).toBeVisible();
    expect(popRush).toHaveAttribute('href', '/games/pop-rush/');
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

  it('lists every game folder with a link to its page', () => {
    const folders = readdirSync(resolve(import.meta.dirname, '../games'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(games.map((game) => game.id).sort()).toEqual(folders);

    render(<Hub />);
    for (const game of games) {
      expect(screen.getByRole('link', { name: new RegExp(game.title) })).toHaveAttribute(
        'href',
        `/games/${game.id}/`,
      );
    }
  });
});
