import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pageHead, routeMeta } from '../server/src/head.js';

const dataFile = name => fileURLToPath(new URL(`../server/data/${name}.json`, import.meta.url));
const readData = (name, fallback) => { try { return JSON.parse(readFileSync(dataFile(name), 'utf8')); } catch { return fallback; } };

/* dev: each page's title, description and preview image, as the API server
   does in production */
const siteHead = () => ({
  name: 'wayabout-site-head',
  apply: 'serve',
  transformIndexHtml(html, ctx) {
    try {
      const pathname = new URL(ctx.originalUrl || '/', 'http://localhost').pathname;
      const data = { site: readData('site', {}), journeys: readData('journeys', []), pages: readData('pages', {}), home: readData('home', {}) };
      return pageHead(html, data.site, routeMeta(pathname, data), 'http://localhost:5173', pathname);
    } catch { return html; }
  }
});

export default defineConfig({
  plugins: [react(), siteHead()],
  server: {
    port: 5173,
    strictPort: true,
    // changeOrigin off: the API then sees localhost:5173, so links in emails point at the site
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: false },
      '/sitemap.xml': { target: 'http://localhost:5000', changeOrigin: false },
      '/robots.txt': { target: 'http://localhost:5000', changeOrigin: false }
    }
  }
});
