import { defineConfig } from 'vite';

// Builds the drop-in widget into dist/ next to the showcase page:
//   dist/santa-walker.js   – drop-in <script> (mounts itself, exposes window.SantaWalker)
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: 'src/walker-auto.js',
      name: 'SantaWalker',
      formats: ['iife'],
      fileName: () => 'santa-walker.js',
    },
  },
});
