/* Admin API for the website content: home page, journey page text, site
   settings, map places, photos & videos, and the admin password. */
import express, { Router } from 'express';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { read, update, write } from '../store.js';
import { requireAdmin, changePassword } from '../auth.js';
import { SCHEMAS, clean } from '../schemas.js';
import { missingPhoto, standIn } from '../photos.js';

const router = Router();
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ASSETS_DIR = path.resolve(HERE, '../../../client/public/assets');
const DATA_DIR = path.resolve(HERE, '../../data');
const KINDS = {
  img: { exts: ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'], max: 25 * 1024 * 1024 },
  video: { exts: ['.mp4', '.webm', '.mov'], max: 200 * 1024 * 1024 }
};
const notFound = res => res.status(404).json({ error: 'Not found' });

router.use(requireAdmin);
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

/* ---------------- schema-driven content ---------------- */
router.get('/content/:key', async (req, res, next) => {
  try {
    const s = SCHEMAS[req.params.key];
    if (!s) return notFound(res);
    const { root, ...info } = s;
    res.json({ ...info, schema: root, value: clean(root, await read(req.params.key, {})) });
  } catch (err) { next(err); }
});

router.put('/content/:key', async (req, res, next) => {
  try {
    const s = SCHEMAS[req.params.key];
    if (!s) return notFound(res);
    const value = clean(s.root, req.body);
    await write(req.params.key, value);
    res.json(value);
  } catch (err) { next(err); }
});

/* ---------------- places (route stops on journey pages) ---------------- */
const KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const REGIONS = ['west', 'central', 'east', 'south'];   // lets the trip planner tick the right regions
const coord = (v, lim) => (v === '' || v == null ? null : Number.isFinite(Number(v)) && Math.abs(Number(v)) <= lim ? Number(v) : NaN);

router.put('/places', async (req, res, next) => {
  try {
    const rows = Array.isArray(req.body) ? req.body.slice(0, 500) : [];
    const errors = {};
    const out = {};
    rows.forEach((r, i) => {
      const key = String(r?.key || '').trim();
      const name = String(r?.name || '').trim().slice(0, 80);
      const lat = coord(r?.lat, 90), lng = coord(r?.lng, 180);
      const region = REGIONS.includes(r?.region) ? r.region : '';
      if (!KEY.test(key)) errors[`row${i}`] = 'Short name: lowercase letters, numbers and hyphens, e.g. punakha';
      else if (out[key]) errors[`row${i}`] = 'Two places have the same short name';
      else if (!name) errors[`row${i}`] = 'Every place needs a name';
      else if (Number.isNaN(lat) || Number.isNaN(lng)) errors[`row${i}`] = 'Latitude must be between -90 and 90, longitude between -180 and 180, or left empty';
      else out[key] = { name, lat, lng, region };
    });
    // a place a journey still uses cannot disappear
    const journeys = await read('journeys');
    const used = new Map();
    journeys.forEach(j => {
      [j.start, ...j.days.map(d => d[2])].filter(Boolean).forEach(k => { if (!used.has(k)) used.set(k, j.title); });
    });
    const missing = [...used].filter(([k]) => !out[k]);
    if (missing.length && !Object.keys(errors).length) {
      errors.places = `Still used by a journey: ${missing.map(([k, t]) => `${k} (${t})`).join(', ')}. Change those journeys first.`;
    }
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please fix the highlighted rows', fields: errors });
    await write('places', out);
    res.json(out);
  } catch (err) { next(err); }
});

/* ---------------- photos & videos ---------------- */
const listKind = async kind => {
  const dir = path.join(ASSETS_DIR, kind);
  const names = await fs.readdir(dir).catch(() => []);
  const out = [];
  for (const f of names) {
    if (!KINDS[kind].exts.includes(path.extname(f).toLowerCase())) continue;
    const st = await fs.stat(path.join(dir, f)).catch(() => null);
    if (st?.isFile()) out.push({ src: `/assets/${kind}/${f}`, type: kind === 'img' ? 'image' : 'video', bytes: st.size, mtime: st.mtimeMs });
  }
  return out;
};

/* every data file that mentions a photo, so in-use files are never deleted */
async function usage() {
  const files = (await fs.readdir(DATA_DIR)).filter(f => f.endsWith('.json') && !['media.json', 'credits.json', 'enquiries.json', 'subscribers.json', 'admin.json'].includes(f));
  const texts = await Promise.all(files.map(f => fs.readFile(path.join(DATA_DIR, f), 'utf8').catch(() => '')));
  // the loading screen shows the original logo before any data arrives
  return `${texts.join('\n')}\n"/assets/img/logo.png"`;
}

router.get('/media', async (req, res, next) => {
  try {
    const [img, video, alts, credits, used] = await Promise.all([listKind('img'), listKind('video'), read('media', {}), read('credits', {}), usage()]);
    const all = [...img, ...video].map(m => ({ ...m, alt: alts[m.src] || '', credit: credits[m.src] || '', used: used.includes(`"${m.src}"`) }));
    res.json(all.sort((a, b) => b.mtime - a.mtime));
  } catch (err) { next(err); }
});

/* photos the site refers to whose file is not in the photo folder, and the
   stand-in visitors see meanwhile; uploading a file with the same name fixes one */
router.get('/media/missing', async (req, res, next) => {
  try {
    const [used, alts, credits] = await Promise.all([usage(), read('media', {}), read('credits', {})]);
    const srcs = [...new Set((used.match(/"\/assets\/img\/[^"/\\]+"/g) || []).map(s => s.slice(1, -1)))].filter(missingPhoto);
    res.json(srcs.map(src => ({ src, alt: alts[src] || '', credit: credits[src] || '', standIn: standIn(src) })));
  } catch (err) { next(err); }
});

const safeName = name => {
  const ext = path.extname(name).toLowerCase();
  const base = path.basename(name, path.extname(name)).toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'file';
  return { base, ext };
};

router.post('/media', express.raw({ type: () => true, limit: '200mb' }), async (req, res, next) => {
  try {
    const { base, ext } = safeName(String(req.query.name || ''));
    const kind = Object.keys(KINDS).find(k => KINDS[k].exts.includes(ext));
    if (!kind) return res.status(400).json({ error: 'Use a photo (JPG, PNG, WebP, GIF, SVG) or a video (MP4, WebM, MOV).' });
    const body = req.body;
    if (!Buffer.isBuffer(body) || !body.length) return res.status(400).json({ error: 'The file is empty.' });
    if (body.length > KINDS[kind].max) return res.status(413).json({ error: `That file is too large (limit ${KINDS[kind].max / 1048576} MB).` });
    const dir = path.join(ASSETS_DIR, kind);
    await fs.mkdir(dir, { recursive: true });
    let name = `${base}${ext}`;
    for (let n = 2; await fs.stat(path.join(dir, name)).then(() => true, () => false); n++) name = `${base}-${n}${ext}`;
    await fs.writeFile(path.join(dir, name), body);
    const src = `/assets/${kind}/${name}`;
    const alt = String(req.query.alt || '').trim().slice(0, 300);
    if (alt) await update('media', m => { m[src] = alt; }, {});
    res.status(201).json({ src, type: kind === 'img' ? 'image' : 'video', bytes: body.length, mtime: Date.now(), alt, used: false });
  } catch (err) { next(err); }
});

const findMedia = async src => {
  const m = /^\/assets\/(img|video)\/([^/\\]+)$/.exec(String(src || ''));
  if (!m) return null;
  const file = path.join(ASSETS_DIR, m[1], m[2]);
  return (await fs.stat(file).catch(() => null))?.isFile() ? file : null;
};

router.put('/media/alt', async (req, res, next) => {
  try {
    const src = String(req.body?.src || '');
    if (!(await findMedia(src))) return notFound(res);
    const alt = String(req.body?.alt || '').trim().slice(0, 300);
    await update('media', m => { if (alt) m[src] = alt; else delete m[src]; }, {});
    // photographer / source credit, shown in the footer of pages using the photo
    let credit;
    if (req.body && 'credit' in req.body) {
      credit = String(req.body.credit || '').trim().slice(0, 200);
      await update('credits', c => { if (credit) c[src] = credit; else delete c[src]; }, {});
    }
    res.json({ src, alt, credit });
  } catch (err) { next(err); }
});

router.delete('/media', async (req, res, next) => {
  try {
    const src = String(req.query.src || '');
    const file = await findMedia(src);
    if (!file) return notFound(res);
    if ((await usage()).includes(`"${src}"`)) return res.status(409).json({ error: 'This file is still used on the website. Replace it everywhere first.' });
    await fs.unlink(file);
    await update('media', m => { delete m[src]; }, {});
    await update('credits', c => { delete c[src]; }, {});
    res.json({ ok: true });
  } catch (err) { next(err); }
});

/* ---------------- admin password ---------------- */
router.post('/password', changePassword);

export default router;
