import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const root = import.meta.dirname;
const gameIds = readdirSync(resolve(root, 'games'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const { version: appVersion } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
  version: string;
};

export default defineConfig({
  // GitHub Pages serves the site from its own domain, https://fliperama.kavispires.com/ (see public/CNAME).
  base: '/',
  // Shown in the hub footer; the pre-commit hook bumps the patch on every commit (see README › Versioning).
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  plugins: [
    react(),
    tailwindcss(),
    // Installable app: the manifest covers the hub and every game page; the service worker caches the
    // built site so installed games also open offline.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'TD Fliperama',
        short_name: 'TD Fliperama',
        description: 'Solo remakes of arcade and action games, built with Copilot just for fun.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'any',
        background_color: '#0b1020',
        theme_color: '#0b1020',
        categories: ['games', 'entertainment'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,webp,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: null,
      },
    }),
  ],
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
        test: { name: 'kabum', include: ['games/kabum/src/**/*.test.{ts,tsx}'], environment: 'node' },
      },
      {
        extends: true,
        test: { name: 'josistas', include: ['games/josistas/src/**/*.test.{ts,tsx}'], environment: 'node' },
      },
      {
        extends: true,
        test: { name: 'td-kart', include: ['games/td-kart/src/**/*.test.{ts,tsx}'], environment: 'node' },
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
      {
        extends: true,
        test: {
          name: 'boss-battles',
          include: ['games/boss-battles/src/**/*.test.{ts,tsx}'],
          environment: 'node',
        },
      },
    ],
  },
});
