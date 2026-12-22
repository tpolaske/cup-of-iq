import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

// With a custom domain (cupofiq.com), Vite base stays '/' (design.md §1).
export default defineConfig({
  base: '/',
  build: {
    target: 'es2019',
    // Three pages: the chooser at /, the toddler game at /dino/, puzzle mode at
    // /puzzle/. Each page's folder name is its URL; sources stay under src/.
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        dino: resolve(__dirname, 'dino/index.html'),
        puzzle: resolve(__dirname, 'puzzle/index.html'),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // TZ pinned so DST-boundary dayNumber tests are deterministic — CI runs UTC
    // otherwise (design.md §1, swarm.md ARCH-3).
    env: { TZ: 'America/New_York' },
  },
});
