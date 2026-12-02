// Build config for the gallery demos (gallery/<slug>/{index.html,main.ts}).
// Separate from the root config so building a gallery demo never rewrites the
// shared root index.html. Usage: node gallery/build.mjs <slug>
import { defineConfig } from 'vite';
import path from 'node:path';

const slug = process.env.GALLERY_DEMO ?? '';

export default defineConfig({
  root: path.resolve(__dirname, slug),
  base: './',
  resolve: { alias: { '@': path.resolve(__dirname, '../src') } },
  build: {
    outDir: path.resolve(__dirname, 'dist', slug),
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: 'main.js', chunkFileNames: '[name].js', assetFileNames: 'index.[ext]' } },
  },
});
