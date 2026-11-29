import { defineConfig } from 'astro/config';

export default defineConfig({
  outDir: '../../demo/dist/astro',
  base: '/astro',
  build: { format: 'directory' },
  vite: {
    server: {
      fs: { allow: ['../..'] },
    },
  },
});
