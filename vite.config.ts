import { defineConfig } from 'vite';

// Static single-page app. Content JSON files in /content are bundled at build
// time, so the deployed site makes no runtime requests for data.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    sourcemap: false,
  },
  server: { host: true },
});
