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
