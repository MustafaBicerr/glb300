import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Two pages: the participant site (index.html) and the staff panel (admin.html).
// Content JSON files in /content are bundled at build time. The only runtime
// requests are the same-origin /api calls (see server/).
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      input: { main: resolve(__dirname, 'index.html'), admin: resolve(__dirname, 'admin.html') },
    },
  },
  server: { host: true, proxy: { '/api': 'http://127.0.0.1:3000' } },
});
