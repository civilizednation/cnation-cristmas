import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// GitHub Pages serves this project under /cnation-cristmas/.
export default defineConfig({
  base: '/cnation-cristmas/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        demo: resolve(import.meta.dirname, 'demo.html'),
        compare: resolve(import.meta.dirname, 'compare.html'),
      },
    },
  },
});
