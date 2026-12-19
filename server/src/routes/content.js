import { Router } from 'express';
import { read } from '../store.js';
import { withPhotos } from '../photos.js';

const router = Router();

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);

router.get('/journeys', async (req, res, next) => {
  try {
    const journeys = await read('journeys');
    res.json(withPhotos(journeys.filter(j => j.published !== false).sort(byOrder)));
  } catch (err) { next(err); }
});

router.get('/journeys/:slug', async (req, res, next) => {
  try {
    const journeys = (await read('journeys')).filter(j => j.published !== false).sort(byOrder);
    const idx = journeys.findIndex(j => j.slug === req.params.slug);
    if (idx < 0) return res.status(404).json({ error: 'Journey not found' });
    const nextJ = journeys[(idx + 1) % journeys.length];
    res.json(withPhotos({ ...journeys[idx], next: { slug: nextJ.slug, title: nextJ.title, img: nextJ.img, themeLabel: nextJ.themeLabel } }));
  } catch (err) { next(err); }
});

router.get('/places', async (req, res, next) => {
  try { res.json(withPhotos(await read('places', {}))); } catch (err) { next(err); }
});

/* company details and policy values shown in the footer and legal pages */
router.get('/settings', async (req, res, next) => {
  try { res.json(await read('settings', {})); } catch (err) { next(err); }
});

/* editable policy pages (terms, privacy, refunds) and footer text */
router.get('/pages', async (req, res, next) => {
  try { res.json(await read('pages', {})); } catch (err) { next(err); }
});

router.get('/footer', async (req, res, next) => {
  try { res.json(await read('footer', {})); } catch (err) { next(err); }
});

/* editable website text: home page, journey page labels, site settings */
const CONTENT = ['home', 'tour', 'site', 'booking'];
router.get('/content/:key', async (req, res, next) => {
  try {
    if (!CONTENT.includes(req.params.key)) return res.status(404).json({ error: 'Not found' });
    res.json(withPhotos(await read(req.params.key, {})));
  } catch (err) { next(err); }
});

/* photographer credits, keyed by file path */
router.get('/credits', async (req, res, next) => {
  try { res.json(await read('credits', {})); } catch (err) { next(err); }
});

/* photo descriptions (alt text), keyed by file path */
router.get('/media', async (req, res, next) => {
  try { res.json(await read('media', {})); } catch (err) { next(err); }
});

export default router;
