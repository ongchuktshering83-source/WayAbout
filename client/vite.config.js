import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pageHead } from '../server/src/head.js';

const siteFile = fileURLToPath(new URL('../server/data/site.json', import.meta.url));

/* dev: put the title, description and icon from the admin area's site settings
   into the page (in production the API server does this) */
const siteHead = () => ({
  name: 'wayabout-site-head',
  apply: 'serve',
  transformIndexHtml(html) {
    try { return pageHead(html, JSON.parse(readFileSync(siteFile, 'utf8'))); } catch { return html; }
  }
});

export default defineConfig({
  plugins: [react(), siteHead()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://localhost:5000' }
  }
});
