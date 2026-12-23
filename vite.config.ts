import { defineConfig } from 'vite';
import { offline } from './offline/plugin.mjs';
import { sharePicture } from './scripts/lib/share.mjs';

/**
 * GitHub Pages serves project sites under `https://<user>.github.io/<repo>/`,
 * not at domain root. In production we use relative `base` so built asset URLs
 * resolve correctly for any repo name without editing config. Dev server keeps
 * `base: '/'` so `npm run dev` behaves normally.
 */
export default defineConfig(({ command, isSsrBuild }) => ({
  root: '.',
  publicDir: 'public',
  plugins: isSsrBuild === true ? [] : [offline(), sharePicture()],
  base: command === 'serve' ? '/' : './',
  build: {
    outDir: 'dist',
    sourcemap: true,
    // The engine hardly ever changes, so a new version of the game downloads without it.
    // Tools such as `npm run balance` build without it.
    ...(isSsrBuild === true ? {} : { rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } } }),
    chunkSizeWarningLimit: 2000,
  },
  server: {
    port: 5173,
  },
}));
