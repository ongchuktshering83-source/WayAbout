/* sitemap.xml and robots.txt, built from the published journeys */
import { Router } from 'express';
import { read } from '../store.js';

const router = Router();
const origin = req => (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

router.get('/sitemap.xml', async (req, res, next) => {
  try {
    const o = origin(req);
    const journeys = (await read('journeys')).filter(j => j.published !== false);
    const urls = [
      { loc: `${o}/`, priority: '1.0' },
      ...journeys.map(j => ({ loc: `${o}/tour/${j.slug}`, priority: '0.9' })),
      ...['terms', 'privacy', 'refunds'].map(p => ({ loc: `${o}/${p}`, priority: '0.3' }))
    ];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${xml(u.loc)}</loc><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`);
  } catch (err) { next(err); }
});

router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /checkout
Disallow: /payment
Disallow: /dashboard
Disallow: /vault
Disallow: /invoice/

Sitemap: ${origin(req)}/sitemap.xml
`);
});

export default router;
