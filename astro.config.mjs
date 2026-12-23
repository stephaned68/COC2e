// astro.config.mjs
import { defineConfig } from 'astro/config';

export default defineConfig({
  compressHTML: false,
  build: {
    inlineStylesheets: 'never',
  },
  vite: {
    build: {
      cssMinify: false,
    },
  },
});
