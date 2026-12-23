import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const root = import.meta.dirname;
const gameIds = readdirSync(resolve(root, 'games'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

export default defineConfig({
  // GitHub Pages serves the site from https://www.kavispires.com/td-fliperama/.
  base: process.env.GITHUB_PAGES ? '/td-fliperama/' : '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@shared': resolve(root, 'shared'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        hub: resolve(root, 'index.html'),
        ...Object.fromEntries(gameIds.map((id) => [id, resolve(root, 'games', id, 'index.html')])),
      },
    },
  },
  test: {
    restoreMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'hub',
          include: ['src/**/*.test.{ts,tsx}', 'shared/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['src/test-setup.ts'],
        },
      },
      {
        extends: true,
        test: { name: 'bia-pop', include: ['games/bia-pop/src/**/*.test.{ts,tsx}'], environment: 'node' },
      },
      {
        extends: true,
        test: {
          name: 'hotline-pizza',
          include: ['games/hotline-pizza/src/**/*.test.{ts,tsx}'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: { name: 'td-fight', include: ['games/td-fight/src/**/*.test.{ts,tsx}'], environment: 'node' },
      },
    ],
  },
});
