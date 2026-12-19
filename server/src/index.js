/* Wayabout Bhutan — API server
   Dev:  Vite serves the React app on :5173 and proxies /api here.
   Prod: `npm run build` then `npm start` — this server also serves client/dist. */
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import content from './routes/content.js';
import forms from './routes/forms.js';
import admin from './routes/admin.js';
import manage, { ASSETS_DIR } from './routes/manage.js';
import bookings, { adminBookings } from './routes/bookings.js';
import seo from './routes/seo.js';
import { vaultReady } from './vault.js';
import { smtpReady } from './mail.js';
import { read } from './store.js';
import { pageHead, routeMeta } from './head.js';
import { withPhotos } from './photos.js';
import { adminEnabled } from './auth.js';

// In dev (`--dev`) PORT is ignored: tools that launch the dev setup often set
// PORT for the Vite server, and the API must not take that port.
const DEV = process.argv.includes('--dev');
const PORT = Number(process.env.API_PORT) || (DEV ? 0 : Number(process.env.PORT)) || 5000;
const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: process.env.CORS_ORIGIN || ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', content);
app.use('/api', forms);
app.use('/api', bookings);
app.use('/api/admin', admin);
app.use('/api/admin', manage);
app.use('/api/admin', adminBookings);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

/* sitemap.xml and robots.txt for search engines */
app.use(seo);

/* production: serve the built React app with SPA fallback */
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(dist)) {
  // photos and videos uploaded in the admin area after the build
  app.use('/assets', express.static(ASSETS_DIR, { maxAge: '1h' }));
  app.use(express.static(dist, { maxAge: '7d', index: false }));
  const shell = readFileSync(path.join(dist, 'index.html'), 'utf8');
  // each page's title, description and preview image, from the admin area's content
  app.get('*', async (req, res, next) => {
    try {
      const [site, journeys, pages, home] = await Promise.all([read('site', {}), read('journeys'), read('pages', {}), read('home', {})]);
      const meta = routeMeta(req.path, { site, journeys: withPhotos(journeys), pages, home });
      const origin = (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      res.type('html').send(pageHead(shell, site, meta, origin, req.path));
    } catch (err) { next(err); }
  });
}

app.use((err, req, res, next) => {   // eslint-disable-line no-unused-vars
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

app.listen(PORT, () => {
  console.log(`Wayabout API listening on http://localhost:${PORT}`);
  if (!adminEnabled()) console.warn('Admin sign-in is disabled: set ADMIN_PASSWORD (12+ characters) in server/.env');
  if (!vaultReady()) console.warn('Online booking and the document vault are off: set VAULT_KEY (64 hex characters) in server/.env');
  if (!smtpReady()) console.log('Emails are kept in the outbox (Admin → Emails), not sent: set SMTP_HOST in server/.env to send them');
});
