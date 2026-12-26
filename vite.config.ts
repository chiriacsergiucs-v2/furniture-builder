import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { loadEnv, type Plugin } from 'vite';
import { contentSecurityPolicy } from './csp';
import { licences } from './licences';

/** Libraries in a chunk of their own (ADR-222): the 3D engine, its React renderer, IndexedDB and the account backend. */
const VENDOR_CHUNKS: [RegExp, string][] = [
  [/[\\/]node_modules[\\/]three[\\/]/, 'three'],
  [/[\\/]node_modules[\\/]@react-three[\\/]/, 'react-three'],
  [/[\\/]node_modules[\\/]dexie[\\/]/, 'dexie'],
  [/[\\/]node_modules[\\/]@supabase[\\/]/, 'supabase'],
];

/** The CSP meta tag (ADR-131), first in <head>, with this build's backend origin. */
const csp = (mode: string): Plugin => ({
  name: 'furniture-builder-csp',
  transformIndexHtml: (html) =>
    html.replace(
      '<meta charset="UTF-8" />',
      `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(
        loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL,
      )}" />`,
    ),
});

/** The deployed base path (GitHub Pages project site). */
const BASE = process.env.BASE_PATH ?? '/furniture-builder/';

/**
 * `--mode android` (ADR-322): the same app for the Android shell, in `dist-android`. It is served from the APK's assets
 * at the root and is offline by itself, so it has no service worker. The shell keeps the page clear of the system bars,
 * so the page does not ask to draw under them.
 */
const android = (): Plugin => ({
  name: 'furniture-builder-android',
  transformIndexHtml: (html) => html.replace(', viewport-fit=cover', ''),
});

export default defineConfig(({ mode }) => ({
  base: mode === 'android' ? '/' : BASE,
  plugins: [
    react(),
    csp(mode),
    licences(),
    mode === 'android' && android(),
    VitePWA({
      disable: mode === 'android',
      registerType: 'prompt',
      // The install icons are fetched when the app is installed: not precached, to stay within the budget (ADR-234).
      includeManifestIcons: false,
      manifest: {
        name: 'Furniture Builder',
        short_name: 'Furniture',
        description: 'Parametric furniture designer with 3D preview and cut list. Works offline.',
        display: 'standalone',
        theme_color: '#22272a',
        background_color: '#eef0ee',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // The licence notices too (A24-022), so their link works offline.
        globPatterns: ['**/*.{js,css,html,svg,woff2,txt}', 'apple-touch-icon.png'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  // three.js is ~1 MB and lazy-loaded on demand (ADR-013).
  build: {
    outDir: mode === 'android' ? 'dist-android' : 'dist',
    chunkSizeWarningLimit: 1100,
    // Named chunks for the large libraries (ADR-222), so a static import cannot pull them into `index` unnoticed
    // (tests/bundle-boundary.test.ts).
    rollupOptions: {
      output: {
        manualChunks: (id: string) => VENDOR_CHUNKS.find(([re]) => re.test(id))?.[1],
        // The lazy Russian dictionary (ADR-229) is its own chunk; name it so only the entry is called `index-*`.
        chunkFileNames: (chunk) =>
          chunk.facadeModuleId?.endsWith('/packages/i18n/src/ru/index.ts')
            ? 'assets/i18n-ru-[hash].js'
            : // A library's own `index` module (the account backend's, in a build with its variables) gets another name.
              chunk.name === 'index'
              ? 'assets/vendor-[hash].js'
              : 'assets/[name]-[hash].js',
        // Only the modules named above go in those chunks: their shared dependencies (React, the i18n tables) stay
        // where Rollup would put them, or `index` would import the 3D chunks statically.
        onlyExplicitManualChunks: true,
      },
    },
  },
  // Find-it tests (tests/find-it, ADR-108) walk the whole app in jsdom and need longer than the default 5 s.
  test: {
    environment: 'node',
    // Vitest 4 forces Vite's `base` to '/' for its own server, so `import.meta.env.BASE_URL` would lose the deployed path.
    env: { BASE_URL: BASE },
    setupFiles: ['tests/setup-print.ts'],
    testTimeout: 30000,
    // Find-it files run as their own project without per-file isolation (G-371: about half the find-it CPU). Each test
    // still starts from the bare app with fresh modules, storage and URL (`renderApp`, ADR-108), and the find-it setup
    // restores spies and stubbed globals after each test, so nothing carries from one file to the next.
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['tests/**/*.test.{ts,tsx}', 'packages/*/tests/**/*.test.{ts,tsx}'],
          exclude: ['tests/find-it/**', '**/node_modules/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'find-it',
          include: ['tests/find-it/**/*.test.tsx'],
          environment: 'jsdom',
          isolate: false,
        },
      },
    ],
  },
}));
