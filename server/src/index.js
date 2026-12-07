/* Wayabout Bhutan — API server
   Dev:  Vite serves the React app on :5173 and proxies /api here.
   Prod: `npm run build` then `npm start` — this server also serves client/dist. */
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import content from './routes/content.js';
import forms from './routes/forms.js';
import admin from './routes/admin.js';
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
app.use('/api/admin', admin);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

/* production: serve the built React app with SPA fallback */
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '7d', index: false }));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {   // eslint-disable-line no-unused-vars
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

app.listen(PORT, () => {
  console.log(`Wayabout API listening on http://localhost:${PORT}`);
  if (!adminEnabled()) console.warn('Admin sign-in is disabled: set ADMIN_PASSWORD (12+ characters) in server/.env');
});
