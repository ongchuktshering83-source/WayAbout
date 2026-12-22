/* Admin API — everything except /login and /me requires the admin cookie. */
import { Router } from 'express';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { read, update } from '../store.js';
import { isSignedIn, login, logout, requireAdmin } from '../auth.js';

const router = Router();
const IMG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../client/public/assets/img');

router.post('/login', login);
router.post('/logout', logout);
router.get('/me', (req, res) => res.json({ signedIn: isSignedIn(req) }));
router.use(requireAdmin);
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

const str = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = v => (v === null || v === '' || v === undefined ? null : Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : NaN);
const notFound = res => res.status(404).json({ error: 'Not found' });

/* ---------------- enquiries ---------------- */
export const STATUSES = ['new', 'contacted', 'quoted', 'booked', 'closed'];

router.get('/enquiries', async (req, res, next) => {
  try {
    const all = await read('enquiries');
    res.json(all.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  } catch (err) { next(err); }
});

router.patch('/enquiries/:id', async (req, res, next) => {
  try {
    const { status, notes } = req.body || {};
    if (status !== undefined && !STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status' });
    const result = await update('enquiries', all => {
      const e = all.find(x => x.id === req.params.id);
      if (!e) return null;
      if (status !== undefined) e.status = status;
      if (notes !== undefined) e.notes = str(notes, 5000);
      e.updatedAt = new Date().toISOString();
      return e;
    });
    return result ? res.json(result) : notFound(res);
  } catch (err) { next(err); }
});

router.delete('/enquiries/:id', async (req, res, next) => {
  try {
    const removed = await update('enquiries', all => {
      const i = all.findIndex(x => x.id === req.params.id);
      if (i < 0) return false;
      all.splice(i, 1);
      return true;
    });
    return removed ? res.json({ ok: true }) : notFound(res);
  } catch (err) { next(err); }
});

/* ---------------- subscribers ---------------- */
router.get('/subscribers', async (req, res, next) => {
  try {
    const all = await read('subscribers');
    res.json(all.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  } catch (err) { next(err); }
});

router.get('/subscribers.csv', async (req, res, next) => {
  try {
    const all = await read('subscribers');
    const cell = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = ['email,subscribed_at', ...all.map(s => `${cell(s.email)},${cell(s.createdAt)}`)].join('\r\n');
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="wayabout-subscribers.csv"');
    res.send(csv);
  } catch (err) { next(err); }
});

router.delete('/subscribers/:id', async (req, res, next) => {
  try {
    const removed = await update('subscribers', all => {
      const i = all.findIndex(x => x.id === req.params.id);
      if (i < 0) return false;
      all.splice(i, 1);
      return true;
    });
    return removed ? res.json({ ok: true }) : notFound(res);
  } catch (err) { next(err); }
});

/* ---------------- company settings ---------------- */
const SETTING_FIELDS = ['brandName', 'legalName', 'licenceNumber', 'registrationNumber', 'address', 'mapUrl', 'email', 'phone',
  'privacyEmail', 'governingLaw', 'retention', 'refundTiming', 'companyCancellation', 'policiesUpdated'];

router.get('/settings', async (req, res, next) => {
  try { res.json(await read('settings', {})); } catch (err) { next(err); }
});

router.put('/settings', async (req, res, next) => {
  try {
    const b = req.body || {};
    const errors = {};
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (str(b.email) && !email.test(str(b.email))) errors.email = 'Not a valid email address';
    // one or more addresses, separated by commas
    if (str(b.privacyEmail) && !str(b.privacyEmail).split(/[,;]\s*/).filter(Boolean).every(a => email.test(a.trim()))) errors.privacyEmail = 'Use valid email addresses, separated by commas';
    if (str(b.mapUrl) && !/^https:\/\/\S+$/i.test(str(b.mapUrl))) errors.mapUrl = 'Paste the full link, starting with https://';
    if (str(b.policiesUpdated) && !/^\d{4}-\d{2}-\d{2}$/.test(str(b.policiesUpdated))) errors.policiesUpdated = 'Use YYYY-MM-DD';
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please fix the highlighted fields', fields: errors });

    const next_ = {};
    SETTING_FIELDS.forEach(k => { next_[k] = str(b[k], 1000); });
    next_.refundSchedule = (Array.isArray(b.refundSchedule) ? b.refundSchedule : [])
      .map(r => ({ period: str(r?.period, 200), refund: str(r?.refund, 200) }))
      .filter(r => r.period || r.refund)
      .slice(0, 20);
    const saved = await update('settings', s => { Object.assign(s, next_); return s; }, {});
    res.json(saved);
  } catch (err) { next(err); }
});

/* ---------------- policy pages (terms, privacy, refunds) ---------------- */
const PAGE_KEYS = ['terms', 'privacy', 'refunds'];
const SECTION_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const toId = t => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'section';
const today = () => new Date().toISOString().slice(0, 10);

router.get('/pages', async (req, res, next) => {
  try { res.json(await read('pages', {})); } catch (err) { next(err); }
});

router.put('/pages/:key', async (req, res, next) => {
  try {
    const { key } = req.params;
    if (!PAGE_KEYS.includes(key)) return notFound(res);
    const b = req.body || {};
    const errors = {};
    const page = {
      title: str(b.title, 120),
      description: str(b.description, 300),
      eyebrow: str(b.eyebrow, 80),
      heading: str(b.heading, 160),
      intro: str(b.intro, 600),
      sections: (Array.isArray(b.sections) ? b.sections : []).slice(0, 40).map(s => {
        const title = str(s?.title, 200);
        return { id: str(s?.id, 40) || toId(title), toc: str(s?.toc, 80), title, body: str(s?.body, 20000) };
      })
    };
    if (!page.title) errors.title = 'Required';
    if (!page.heading) errors.heading = 'Required';
    if (!page.sections.length) errors.sections = 'Add at least one section';
    page.sections.forEach((s, i) => {
      if (!s.title || !s.body) errors[`section${i}`] = 'Every section needs a title and some text';
      else if (!SECTION_ID.test(s.id)) errors[`section${i}`] = 'Link name: lowercase letters, numbers and hyphens only';
      else if (page.sections.findIndex(x => x.id === s.id) !== i) errors[`section${i}`] = 'Two sections have the same link name';
    });
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please fix the highlighted fields', fields: errors });

    const saved = await update('pages', all => { all[key] = page; return page; }, {});
    // policies show a "last updated" date: move it to today unless told not to
    if (b.touchDate !== false) await update('settings', s => { s.policiesUpdated = today(); return s; }, {});
    res.json(saved);
  } catch (err) { next(err); }
});

/* ---------------- footer ---------------- */
router.get('/footer', async (req, res, next) => {
  try { res.json(await read('footer', {})); } catch (err) { next(err); }
});

router.put('/footer', async (req, res, next) => {
  try {
    const b = req.body || {};
    const errors = {};
    const link = /^(\/|https?:\/\/|mailto:|tel:)/i;
    const footer = {
      tagline: str(b.tagline, 200),
      newsletterTitle: str(b.newsletterTitle, 80),
      newsletterNote: str(b.newsletterNote, 400),
      newsletterThanks: str(b.newsletterThanks, 200),
      columns: (Array.isArray(b.columns) ? b.columns : []).slice(0, 6).map(c => (c?.type === 'journeys'
        ? { type: 'journeys', title: str(c.title, 60) }
        : { type: 'links', title: str(c?.title, 60), links: (Array.isArray(c?.links) ? c.links : []).slice(0, 12).map(l => ({ label: str(l?.label, 80), to: str(l?.to, 300) })).filter(l => l.label || l.to) })),
      visitTitle: str(b.visitTitle, 60),
      ctaLabel: str(b.ctaLabel, 60),
      copyright: str(b.copyright, 120),
      greeting: str(b.greeting, 80)
    };
    footer.columns.forEach((c, i) => {
      if (!c.title) errors[`column${i}`] = 'Every column needs a heading';
      else if (c.links?.some(l => !l.label || !link.test(l.to))) errors[`column${i}`] = 'Every link needs a label and an address starting with /, https://, mailto: or tel:';
    });
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please fix the highlighted fields', fields: errors });
    const saved = await update('footer', f => { Object.assign(f, footer); return f; }, {});
    res.json(saved);
  } catch (err) { next(err); }
});

/* ---------------- journeys ---------------- */
const THEMES = ['wellness', 'cultural', 'festival', 'adventure', 'agricultural'];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function cleanJourney(b, places) {
  const errors = {};
  const j = {
    slug: str(b.slug, 80),
    title: str(b.title, 120),
    theme: (Array.isArray(b.theme) ? b.theme : []).filter(t => THEMES.includes(t)),
    themeLabel: str(b.themeLabel, 60),
    duration: str(b.duration, 60),
    nights: Number.parseInt(b.nights, 10),
    concept: str(b.concept, 400),
    intro: str(b.intro, 1000),
    stay: str(b.stay, 300),
    img: str(b.img, 300),
    gallery: (Array.isArray(b.gallery) ? b.gallery : []).map(g => str(g, 300)).filter(Boolean).slice(0, 12),
    metaDescription: str(b.metaDescription, 300),
    baseUsd: num(b.baseUsd),
    baseInr: num(b.baseInr),
    liveExchange: b.liveExchange === true,
    published: b.published !== false,
    order: Number.isFinite(Number(b.order)) ? Number(b.order) : 999,
    tiers: (Array.isArray(b.tiers) ? b.tiers : []).slice(0, 6).map(t => ({
      id: str(t?.id, 40), label: str(t?.label, 120), note: str(t?.note, 200),
      usdPerNight: num(t?.usdPerNight), inrPerNight: num(t?.inrPerNight)
    })),
    days: (Array.isArray(b.days) ? b.days : []).slice(0, 40).map(d => [str(d?.[0], 200), str(d?.[1], 2000), str(d?.[2], 40)])
  };
  if (b.start) j.start = str(b.start, 40);
  // the stay the price estimate (and so the trip planner) starts on; empty = the second tier
  if (b.defaultTier && j.tiers.some(t => t.id === b.defaultTier)) j.defaultTier = str(b.defaultTier, 40);
  // optional sections: tidy them, and leave them out when empty
  const arr = v => (Array.isArray(v) ? v : []);
  if (b.farmhouse && typeof b.farmhouse === 'object' && !Array.isArray(b.farmhouse)) {
    j.farmhouse = { style: str(b.farmhouse.style, 2000), amenities: arr(b.farmhouse.amenities).map(a => str(a, 120)).filter(Boolean).slice(0, 30), dotsho: b.farmhouse.dotsho === true };
  }
  const packing = arr(b.packing).filter(Array.isArray).map(p => [str(p[0], 200), str(p[1], 400)]).filter(p => p[0] || p[1]).slice(0, 40);
  if (packing.length) j.packing = packing;
  const departures = arr(b.departures).filter(d => d && typeof d === 'object')
    .map(d => ({ label: str(d.label, 200), legs: arr(d.legs).filter(Array.isArray).map(l => [str(l[0], 200), str(l[1], 80), str(l[2], 600)]).filter(l => l.some(Boolean)).slice(0, 20) }))
    .filter(d => d.label || d.legs.length).slice(0, 6);
  if (departures.length) j.departures = departures;

  if (!SLUG.test(j.slug)) errors.slug = 'Use lowercase letters, numbers and hyphens, e.g. my-new-journey';
  if (!j.title) errors.title = 'Required';
  if (!j.theme.length) errors.theme = 'Pick at least one theme';
  if (!j.themeLabel) errors.themeLabel = 'Required';
  if (!j.duration) errors.duration = 'Required';
  if (!Number.isInteger(j.nights) || j.nights < 1 || j.nights > 60) errors.nights = 'Whole number from 1 to 60';
  if (!j.concept) errors.concept = 'Required';
  if (!j.stay) errors.stay = 'Required';
  if (!j.img) errors.img = 'Choose a cover photo';
  if (j.gallery.length < 2) errors.gallery = 'Choose at least 2 gallery photos';
  if (Number.isNaN(j.baseUsd) || Number.isNaN(j.baseInr)) errors.price = 'Prices must be positive numbers, or empty for "quoted on request"';
  if (!j.tiers.length || j.tiers.some(t => !t.id || !t.label)) errors.tiers = 'Each tier needs an id and a label';
  if (j.tiers.some(t => Number.isNaN(t.usdPerNight) || Number.isNaN(t.inrPerNight))) errors.tiers = 'Tier prices must be positive numbers, or empty';
  if (!j.days.length) errors.days = 'Add at least one day';
  else if (j.days.some(d => !d[0] || !d[1])) errors.days = 'Every day needs a title and a description';
  else if (j.days.some(d => d[2] && !places[d[2]])) errors.days = 'A day uses a place that is not in the places list';
  if (j.start && !places[j.start]) errors.start = 'That place is not in the places list';
  if (j.packing && j.packing.some(p => !p[0])) errors.extras = 'Every packing item needs a name';
  if (j.departures && j.departures.some(d => !d.label || !d.legs.length)) errors.extras = 'Every way home needs a title and at least one leg';
  return { j, errors };
}

router.get('/journeys', async (req, res, next) => {
  try {
    const all = await read('journeys');
    res.json(all.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
  } catch (err) { next(err); }
});

router.post('/journeys', async (req, res, next) => {
  try {
    const { j, errors } = await cleanJourney(req.body || {}, await read('places', {}));
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please fix the highlighted fields', fields: errors });
    const created = await update('journeys', all => {
      if (all.some(x => x.slug === j.slug)) return null;
      j.order = all.reduce((m, x) => Math.max(m, x.order || 0), 0) + 1;
      all.push(j);
      return j;
    });
    return created ? res.status(201).json(created) : res.status(409).json({ error: 'A journey with that web address already exists', fields: { slug: 'Already in use' } });
  } catch (err) { next(err); }
});

router.put('/journeys/:slug', async (req, res, next) => {
  try {
    const { j, errors } = await cleanJourney(req.body || {}, await read('places', {}));
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please fix the highlighted fields', fields: errors });
    const result = await update('journeys', all => {
      const i = all.findIndex(x => x.slug === req.params.slug);
      if (i < 0) return { status: 404 };
      if (j.slug !== req.params.slug && all.some(x => x.slug === j.slug)) return { status: 409 };
      all[i] = j;
      return { status: 200, j };
    });
    if (result.status === 404) return notFound(res);
    if (result.status === 409) return res.status(409).json({ error: 'A journey with that web address already exists', fields: { slug: 'Already in use' } });
    res.json(result.j);
  } catch (err) { next(err); }
});

router.delete('/journeys/:slug', async (req, res, next) => {
  try {
    const removed = await update('journeys', all => {
      const i = all.findIndex(x => x.slug === req.params.slug);
      if (i < 0) return false;
      all.splice(i, 1);
      return true;
    });
    return removed ? res.json({ ok: true }) : notFound(res);
  } catch (err) { next(err); }
});

/* photos available for journeys (web-sized copies in client/public/assets/img) */
router.get('/images', async (req, res, next) => {
  try {
    const files = await fs.readdir(IMG_DIR).catch(() => []);
    res.json(files.filter(f => /\.(jpe?g|png|webp)$/i.test(f) && !/^(logo|mark)\./.test(f)).sort().map(f => `/assets/img/${f}`));
  } catch (err) { next(err); }
});

export default router;
