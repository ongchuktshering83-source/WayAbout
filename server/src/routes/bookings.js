/* Bookings: checkout → payment → document vault → guest dashboard
   (blueprint §2 pages 7–10, §3B, §10C, §11C).

   Payment: until the Bhutan National Bank card gateway is connected, guests
   pay by international bank transfer. They tell us when they have sent it,
   the team records the payment in the admin, and that does what the
   gateway's PAYMENT_SUCCESS will do later: logs the settlement, confirms the
   booking, sends Template 2 and opens the vault (see recordPayment).

   Guest sign-in is two-step: email + booking reference, then a 6-digit code
   sent to that email. Right after checkout the guest is signed in for that
   one booking only, so nobody can see other bookings by typing someone
   else's email at checkout. */
import express, { Router } from 'express';
import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { read, update } from '../store.js';
import { requireAdmin } from '../auth.js';
import { alertTeam, sendTemplate, siteUrl, smtpReady } from '../mail.js';
import { usdInr } from '../rates.js';
import { addDays, ageOn, money, priceBooking } from '../pricing.js';
import { decryptText, encryptText, guestKey, readFile, removeAll, removeFile, saveFile, sniff, vaultReady } from '../vault.js';

export const STATUS = {
  quote: 'Awaiting quote', payment: 'Awaiting deposit', transfer: 'Transfer reported',
  confirmed: 'Confirmed', paid: 'Paid in full', completed: 'Travelled', cancelled: 'Cancelled'
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const REF = /^WB-[A-Z0-9]{6}$/;
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = iso => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');
const fmtMoney = (n, cur) => (n == null ? 'quoted on request' : `${cur} ${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`);
const MAX_DOC = 8 * 1024 * 1024;

/* ---------------- small in-memory rate limits ---------------- */
const hits = new Map();
function limited(req, bucket, max, windowMs) {
  const k = `${bucket}:${req.ip || req.socket.remoteAddress}`;
  const now = Date.now();
  const h = (hits.get(k) || []).filter(t => now - t < windowMs);
  h.push(now);
  hits.set(k, h);
  return h.length > max;
}

/* ---------------- guest sessions ---------------- */
const COOKIE = 'wb_guest';
const SESSION_MS = 12 * 60 * 60 * 1000;
const sign = s => createHmac('sha256', guestKey()).update(s).digest('base64url');

function readCookie(req) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}
function setSession(res, scope) {
  const body = Buffer.from(JSON.stringify({ ...scope, x: Date.now() + SESSION_MS })).toString('base64url');
  const secure = process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === '1';
  res.setHeader('Set-Cookie', [`${COOKIE}=${body}.${sign(body)}`, 'Path=/api', 'HttpOnly', 'SameSite=Lax',
    `Max-Age=${SESSION_MS / 1000}`, secure ? 'Secure' : ''].filter(Boolean).join('; '));
}
function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/api; HttpOnly; SameSite=Lax; Max-Age=0`);
}
/* { e: email } after the emailed code, or { r: ref } right after checkout */
function session(req) {
  const [body, sig] = readCookie(req).split('.');
  if (!body || !sig || !vaultReady()) return null;
  const a = Buffer.from(sig), b = Buffer.from(sign(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return s.x > Date.now() ? s : null;
  } catch { return null; }
}
const canSee = (s, b) => !!s && (s.e ? s.e === b.lead.email : s.r === b.ref);

/* ---------------- shapes sent to the browser ---------------- */
const mask = n => (n ? `••••${n.slice(-3)}` : '');

function guestView(b) {
  return {
    ref: b.ref, createdAt: b.createdAt, status: b.status, statusLabel: STATUS[b.status],
    journey: b.journey, tier: b.tier, nat: b.nat, currency: b.currency, start: b.start, end: b.end,
    passengers: b.passengers.map(p => ({ name: p.name, dob: p.dob, category: p.category, passport: mask(decryptText(p.passport)) })),
    lead: b.lead, gateway: b.gateway, tickets: b.tickets,
    pricing: b.pricing, quote: b.quote ? { total: b.quote.total, note: b.quote.note } : null,
    payments: b.payments.map(p => ({ at: p.at, amount: p.amount, currency: p.currency, method: p.method })),
    transferReported: b.transferReports.length > 0,
    money: money(b), vaultOpen: b.vaultOpen,
    documents: b.documents.map(d => ({ id: d.id, passenger: d.passenger, kind: d.kind, name: d.name, size: d.size, uploadedAt: d.uploadedAt }))
  };
}

function adminView(b) {
  return {
    ...guestView(b),
    passengers: b.passengers.map(p => ({ name: p.name, dob: p.dob, category: p.category, passport: decryptText(p.passport) })),
    notes: b.notes, quote: b.quote, payments: b.payments, transferReports: b.transferReports,
    documents: b.documents, history: b.history, adminNote: b.adminNote || ''
  };
}

function emailVars(b, req, extra = {}) {
  const m = money(b);
  return {
    name: b.passengers[0]?.name.split(' ')[0] || 'traveller', ref: b.ref, journey: b.journey.title,
    start: fmtDate(b.start), end: fmtDate(b.end), nights: String(b.journey.nights),
    sdf: fmtMoney(b.pricing.sdf, b.currency), total: fmtMoney(m.total, b.currency),
    deposit: fmtMoney(m.deposit, b.currency), paid: fmtMoney(m.paid, b.currency),
    link: `${siteUrl(req)}/dashboard`, ...extra
  };
}

const findBooking = async ref => (await read('bookings')).find(b => b.ref === ref);
const adminLink = (req, ref) => `${siteUrl(req)}/admin/bookings/${ref}`;

/* ============================== public ============================== */
const router = Router();

/* today's USD → INR rate, for journey pages with live conversion */
router.get('/rates', async (req, res, next) => {
  try { const r = await usdInr(); res.set('Cache-Control', 'public, max-age=1800').json({ usdInr: r.inr, at: r.at, source: r.source }); } catch (err) { next(err); }
});

/* checkout: create a booking */
router.post('/bookings', async (req, res, next) => {
  try {
    if (!vaultReady()) return res.status(503).json({ error: 'Online booking is not set up yet. Please use the trip planner and we will be in touch.' });
    if (limited(req, 'book', 10, 60 * 60 * 1000)) return res.status(429).json({ error: 'Too many bookings from here. Please try again later or contact us.' });
    const b = req.body || {};
    const errors = {};

    const journeys = (await read('journeys')).filter(j => j.published !== false);
    const journey = journeys.find(j => j.slug === b.journey);
    if (!journey) errors.journey = 'Please choose a journey.';
    const intl = b.nat !== 'in';
    const start = str(b.start, 10);
    const earliest = addDays(today(), 7), latest = addDays(today(), 730);
    if (!ISO.test(start) || Number.isNaN(Date.parse(start))) errors.start = 'Please choose your arrival date.';
    else if (start < earliest) errors.start = 'Please choose a date at least 7 days from today, so there is time for your visa.';
    else if (start > latest) errors.start = 'We take bookings up to two years ahead.';

    const raw = Array.isArray(b.passengers) ? b.passengers.slice(0, 13) : [];
    if (!raw.length) errors.passengers = 'Please add at least one traveller.';
    if (raw.length > 12) errors.passengers = 'For groups of more than 12, please contact us.';
    const passengers = raw.slice(0, 12).map((p, i) => {
      const name = str(p?.name, 120).replace(/\s+/g, ' ');
      const passport = str(p?.passport, 30).toUpperCase().replace(/[\s-]/g, '');
      const dob = str(p?.dob, 10);
      const age = ISO.test(dob) && ISO.test(start) ? ageOn(dob, start) : NaN;
      if (name.length < 2 || !/\s/.test(name)) errors[`p${i}name`] = 'Full name as in the passport (first and last name).';
      if (!/^[A-Z0-9]{5,20}$/.test(passport)) errors[`p${i}passport`] = 'Letters and numbers only, as printed in the passport.';
      if (!ISO.test(dob) || Number.isNaN(Date.parse(dob)) || dob > today() || !(age >= 0 && age <= 120)) errors[`p${i}dob`] = 'Please add a valid date of birth.';
      return { name, passport, dob, age };
    });
    if (passengers.length && !passengers.some(p => p.age >= 18)) errors.passengers = 'At least one traveller must be 18 or older.';

    const email = str(b.email, 200).toLowerCase();
    const phone = str(b.phone, 40);
    if (!EMAIL.test(email)) errors.email = 'Please add a valid email address.';
    if (!/^\+?\d{7,15}$/.test(phone.replace(/[\s\-().]/g, ''))) errors.phone = 'Please use international format, e.g. +1 415 555 0100.';
    if (b.agree !== true) errors.agree = 'Please agree to the terms to continue.';
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please check the highlighted details.', fields: errors });

    const [site, rate] = await Promise.all([read('site', {}), journey.liveExchange && !intl ? usdInr() : null]);
    const pricing = priceBooking({ journey, tierId: str(b.tier, 40), intl, start, passengers, sdfRates: site.sdf, inrRate: rate?.inr });
    const tier = pricing.tier;
    delete pricing.tier;

    const booking = await update('bookings', all => {
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let ref;
      do { ref = `WB-${Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')}`; } while (all.some(x => x.ref === ref));
      const nb = {
        ref, createdAt: new Date().toISOString(),
        status: pricing.complete ? 'payment' : 'quote',
        journey: { slug: journey.slug, title: journey.title, nights: journey.nights, duration: journey.duration },
        tier, nat: intl ? 'intl' : 'in', currency: pricing.currency,
        start, end: addDays(start, journey.nights),
        passengers: passengers.map((p, i) => ({ name: p.name, passport: encryptText(p.passport), dob: p.dob, category: pricing.categories[i] })),
        lead: { email, phone },
        gateway: str(b.gateway, 40), tickets: !!b.tickets, notes: str(b.notes, 1500),
        pricing, quote: null, payments: [], transferReports: [],
        vaultOpen: false, documents: [], confirmedEmailSent: false,
        history: [{ at: new Date().toISOString(), text: 'Booking requested online' }]
      };
      all.push(nb);
      return nb;
    });

    setSession(res, { r: booking.ref });
    res.status(201).json({ ref: booking.ref });

    // emails after answering, so a slow mail server never holds up the guest
    sendTemplate('booking', email, emailVars(booking, req)).catch(console.error);
    alertTeam(`New booking ${booking.ref}: ${journey.title}`, [
      ['Guest', `${booking.passengers[0].name} <${email}>`], ['Phone', phone],
      ['Arrival', fmtDate(start)], ['Travellers', String(passengers.length)], ['Stay', tier.label],
      ['Total', fmtMoney(pricing.total, pricing.currency)], ['Gateway', booking.gateway],
      ['Flight tickets', booking.tickets ? 'Yes, please arrange Drukair / Bhutan Airlines tickets' : ''], ['Notes', booking.notes]
    ], adminLink(req, booking.ref)).catch(console.error);
  } catch (err) { next(err); }
});

/* ---- sign-in: email + booking reference, then a code by email ---- */
const codes = new Map();   // email → { hash, exp, tries }
const CODE_MIN = 10;
const hashCode = c => createHash('sha256').update(`${c}`).digest('hex');

router.post('/account/code', async (req, res, next) => {
  try {
    if (limited(req, 'code', 5, 15 * 60 * 1000)) return res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
    const email = str(req.body?.email, 200).toLowerCase();
    const ref = str(req.body?.ref, 12).toUpperCase();
    if (!EMAIL.test(email) || !REF.test(ref)) return res.status(400).json({ error: 'Please add your email and a booking reference like WB-AB12CD.' });
    const booking = await findBooking(ref);
    // same answer either way, so the form cannot be used to test emails or references
    if (booking && booking.lead.email === email) {
      const code = String(randomInt(0, 1e6)).padStart(6, '0');
      codes.set(email, { hash: hashCode(code), exp: Date.now() + CODE_MIN * 60 * 1000, tries: 0 });
      sendTemplate('code', email, { code, minutes: String(CODE_MIN) }, { sensitive: true }).catch(console.error);
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/account/verify', (req, res) => {
  const email = str(req.body?.email, 200).toLowerCase();
  const code = str(req.body?.code, 10).replace(/\s/g, '');
  const c = codes.get(email);
  if (!c || c.exp < Date.now()) return res.status(400).json({ error: 'That code has expired. Please ask for a new one.' });
  c.tries += 1;
  const a = Buffer.from(hashCode(code)), b = Buffer.from(c.hash);
  if (!timingSafeEqual(a, b)) {
    if (c.tries >= 5) codes.delete(email);
    return res.status(400).json({ error: c.tries >= 5 ? 'Too many wrong codes. Please ask for a new one.' : 'That code is not right. Please check the email and try again.' });
  }
  codes.delete(email);
  setSession(res, { e: email });
  res.json({ ok: true });
});

router.post('/account/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });

/* everything below needs a guest session */
const guest = Router();
guest.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  req.guest = session(req);
  if (!req.guest) return res.status(401).json({ error: 'Please sign in.' });
  next();
});

guest.get('/', async (req, res, next) => {
  try {
    const all = (await read('bookings')).filter(b => canSee(req.guest, b)).sort((a, b) => a.start.localeCompare(b.start));
    res.json({ email: req.guest.e || all[0]?.lead.email || '', full: !!req.guest.e, bookings: all.map(guestView) });
  } catch (err) { next(err); }
});

async function ownBooking(req, res) {
  const b = await findBooking(str(req.params.ref, 12).toUpperCase());
  if (!b || !canSee(req.guest, b)) { res.status(404).json({ error: 'Booking not found.' }); return null; }
  return b;
}

guest.get('/bookings/:ref', async (req, res, next) => {
  try { const b = await ownBooking(req, res); if (b) res.json(guestView(b)); } catch (err) { next(err); }
});

/* "I have sent the transfer" */
guest.post('/bookings/:ref/transfer', async (req, res, next) => {
  try {
    const own = await ownBooking(req, res);
    if (!own) return;
    if (!['payment', 'transfer', 'confirmed'].includes(own.status)) return res.status(400).json({ error: 'This booking is not waiting for a payment.' });
    const report = { at: new Date().toISOString(), reference: str(req.body?.reference, 80), amount: Number(req.body?.amount) > 0 ? Number(req.body.amount) : null, note: str(req.body?.note, 500) };
    const b = await update('bookings', all => {
      const x = all.find(y => y.ref === own.ref);
      x.transferReports.push(report);
      if (x.status === 'payment') x.status = 'transfer';
      x.history.push({ at: report.at, text: 'Guest reported a bank transfer' });
      return x;
    });
    res.json(guestView(b));
    alertTeam(`Transfer reported for ${b.ref}`, [
      ['Guest', `${b.passengers[0].name} <${b.lead.email}>`], ['Amount', report.amount ? fmtMoney(report.amount, b.currency) : ''],
      ['Bank reference', report.reference], ['Note', report.note], ['Due now', fmtMoney(money(b).dueNow, b.currency)]
    ], adminLink(req, b.ref)).catch(console.error);
  } catch (err) { next(err); }
});

/* the vault: upload one passport page or photo (raw file body) */
guest.post('/bookings/:ref/documents', express.raw({ type: () => true, limit: MAX_DOC + 1024 }), async (req, res, next) => {
  try {
    const own = await ownBooking(req, res);
    if (!own) return;
    if (!own.vaultOpen) return res.status(403).json({ error: 'Your document vault opens once your deposit is received.' });
    const passenger = Number(req.query.passenger);
    const kind = req.query.kind === 'photo' ? 'photo' : req.query.kind === 'passport' ? 'passport' : '';
    if (!Number.isInteger(passenger) || passenger < 0 || passenger >= own.passengers.length || !kind) return res.status(400).json({ error: 'Unknown document.' });
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!buf.length) return res.status(400).json({ error: 'That file is empty.' });
    if (buf.length > MAX_DOC) return res.status(413).json({ error: 'Please use a file under 8 MB.' });
    const t = sniff(buf);
    if (!t) return res.status(415).json({ error: 'Please upload a JPG, PNG or PDF.' });

    const id = randomUUID();
    await saveFile(own.ref, id, buf);
    const name = str(String(req.query.name || ''), 120).replace(/[^\w .()-]/g, '_') || `${kind}.${t.ext}`;
    let replaced = null;
    const b = await update('bookings', all => {
      const x = all.find(y => y.ref === own.ref);
      replaced = x.documents.find(d => d.passenger === passenger && d.kind === kind);
      x.documents = x.documents.filter(d => d !== replaced);
      x.documents.push({ id, passenger, kind, name, type: t.type, size: buf.length, uploadedAt: new Date().toISOString() });
      x.history.push({ at: new Date().toISOString(), text: `${kind === 'photo' ? 'Photo' : 'Passport page'} uploaded for ${x.passengers[passenger].name}` });
      return x;
    });
    if (replaced) await removeFile(own.ref, replaced.id).catch(() => {});
    res.status(201).json(guestView(b));
    const complete = b.passengers.every((p, i) => ['passport', 'photo'].every(k => b.documents.some(d => d.passenger === i && d.kind === k)));
    if (complete) alertTeam(`Documents complete for ${b.ref}`, [['Guest', `${b.passengers[0].name} <${b.lead.email}>`], ['Travellers', String(b.passengers.length)], ['Arrival', fmtDate(b.start)]], adminLink(req, b.ref)).catch(console.error);
  } catch (err) { next(err); }
});

guest.delete('/bookings/:ref/documents/:id', async (req, res, next) => {
  try {
    const own = await ownBooking(req, res);
    if (!own) return;
    const doc = own.documents.find(d => d.id === req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    const b = await update('bookings', all => {
      const x = all.find(y => y.ref === own.ref);
      x.documents = x.documents.filter(d => d.id !== doc.id);
      return x;
    });
    await removeFile(own.ref, doc.id).catch(() => {});
    res.json(guestView(b));
  } catch (err) { next(err); }
});

router.use('/account', guest);

/* Where the Bhutan National Bank gateway will report payments
   (blueprint §11C). Not connected yet: when it is, verify the bank's
   signature here, then call recordPayment() with the transaction token. */
router.post('/webhooks/payment', (req, res) => res.status(503).json({ error: 'The card payment gateway is not connected yet.' }));

/* ============================== admin ============================== */
export const adminBookings = Router();
adminBookings.use(requireAdmin);
adminBookings.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

adminBookings.get('/bookings', async (req, res, next) => {
  try {
    const all = await read('bookings');
    res.json(all.slice().reverse().map(b => {
      const v = guestView(b);
      return { ref: v.ref, createdAt: v.createdAt, status: v.status, statusLabel: v.statusLabel, journey: v.journey, start: v.start, end: v.end,
        lead: v.lead, leadName: v.passengers[0]?.name, travellers: v.passengers.length, currency: v.currency, money: v.money,
        transferReported: v.transferReported, tickets: v.tickets, documents: v.documents.length, needed: v.passengers.length * 2 };
    }));
  } catch (err) { next(err); }
});

adminBookings.get('/bookings/:ref', async (req, res, next) => {
  try {
    const b = await findBooking(req.params.ref);
    if (!b) return res.status(404).json({ error: 'Booking not found.' });
    res.json(adminView(b));
  } catch (err) { next(err); }
});

/* status, quote and the team's own note */
adminBookings.patch('/bookings/:ref', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (body.status && !STATUS[body.status]) return res.status(400).json({ error: 'Unknown status.' });
    let quoteTotal = null;
    if (body.quoteTotal !== undefined && body.quoteTotal !== '' && body.quoteTotal !== null) {
      quoteTotal = Number(body.quoteTotal);
      if (!Number.isFinite(quoteTotal) || quoteTotal <= 0) return res.status(400).json({ error: 'The quoted total must be a positive number.', fields: { quoteTotal: 'A positive number' } });
    }
    let quoted = false;
    const b = await update('bookings', all => {
      const x = all.find(y => y.ref === req.params.ref);
      if (!x) return null;
      const now = new Date().toISOString();
      if (quoteTotal != null && quoteTotal !== x.quote?.total) {
        x.quote = { total: Math.round(quoteTotal * 100) / 100, note: str(body.quoteNote, 600), at: now };
        x.history.push({ at: now, text: `Quote set: ${fmtMoney(x.quote.total, x.currency)}` });
        if (x.status === 'quote') { x.status = 'payment'; quoted = true; }
      } else if (body.quoteNote !== undefined && x.quote) x.quote.note = str(body.quoteNote, 600);
      if (body.status && body.status !== x.status) { x.history.push({ at: now, text: `Status: ${STATUS[x.status]} → ${STATUS[body.status]}` }); x.status = body.status; }
      if (body.adminNote !== undefined) x.adminNote = str(body.adminNote, 3000);
      return x;
    });
    if (!b) return res.status(404).json({ error: 'Booking not found.' });
    if (quoted && body.notify !== false) sendTemplate('quoted', b.lead.email, emailVars(b, req)).catch(console.error);
    res.json(adminView(b));
  } catch (err) { next(err); }
});

/* Record a payment. Today the team does this for bank transfers; later the
   gateway webhook does the same (PAYMENT_SUCCESS): log the settlement,
   confirm, send Template 2 once, open the vault. */
export async function recordPayment(ref, { amount, currency, method, reference, token = '', source = 'admin' }, req) {
  let first = false;
  const b = await update('bookings', all => {
    const x = all.find(y => y.ref === ref);
    if (!x) return null;
    const now = new Date().toISOString();
    x.payments.push({ id: randomUUID(), at: now, amount, currency: currency || x.currency, method, reference, token, source });
    x.history.push({ at: now, text: `Payment received: ${fmtMoney(amount, currency || x.currency)} (${method})` });
    const m = money(x);
    if (m.total != null && m.paid >= m.total) x.status = 'paid';
    else if (!['completed', 'cancelled'].includes(x.status)) x.status = 'confirmed';
    if (!x.vaultOpen) { x.vaultOpen = true; first = !x.confirmedEmailSent; x.confirmedEmailSent = true; }
    return x;
  });
  if (b && first) sendTemplate('confirmed', b.lead.email, emailVars(b, req, { link: `${siteUrl(req)}/vault?ref=${b.ref}` })).catch(console.error);
  return b;
}

adminBookings.post('/bookings/:ref/payments', async (req, res, next) => {
  try {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Please add the amount received.', fields: { amount: 'A positive number' } });
    const methods = ['Bank transfer', 'Card', 'Cash', 'Other'];
    const method = methods.includes(req.body?.method) ? req.body.method : 'Bank transfer';
    const b = await recordPayment(req.params.ref, { amount: Math.round(amount * 100) / 100, method, reference: str(req.body?.reference, 120) }, req);
    if (!b) return res.status(404).json({ error: 'Booking not found.' });
    res.status(201).json(adminView(b));
  } catch (err) { next(err); }
});

/* download one decrypted document */
adminBookings.get('/bookings/:ref/documents/:id', async (req, res, next) => {
  try {
    const b = await findBooking(req.params.ref);
    const doc = b?.documents.find(d => d.id === req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    const buf = await readFile(b.ref, doc.id);
    const who = b.passengers[doc.passenger]?.name.replace(/[^\w]+/g, '-') || 'traveller';
    res.set({ 'Content-Type': doc.type, 'Content-Disposition': `${req.query.view ? 'inline' : 'attachment'}; filename="${b.ref}-${who}-${doc.kind}.${doc.type.split('/')[1].replace('jpeg', 'jpg')}"`, 'X-Content-Type-Options': 'nosniff' });
    res.send(buf);
  } catch (err) { next(err); }
});

/* delete every document once the visa is issued */
adminBookings.delete('/bookings/:ref/documents', async (req, res, next) => {
  try {
    const b = await update('bookings', all => {
      const x = all.find(y => y.ref === req.params.ref);
      if (!x) return null;
      x.history.push({ at: new Date().toISOString(), text: `${x.documents.length} document(s) deleted by the team` });
      x.documents = [];
      return x;
    });
    if (!b) return res.status(404).json({ error: 'Booking not found.' });
    await removeAll(b.ref);
    res.json(adminView(b));
  } catch (err) { next(err); }
});

adminBookings.delete('/bookings/:ref', async (req, res, next) => {
  try {
    let gone = false;
    await update('bookings', all => { const i = all.findIndex(y => y.ref === req.params.ref); if (i >= 0) { all.splice(i, 1); gone = true; } });
    if (!gone) return res.status(404).json({ error: 'Booking not found.' });
    await removeAll(req.params.ref);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

/* outbox: every email the site has sent or kept */
adminBookings.get('/emails', async (req, res, next) => {
  try { res.json({ smtp: smtpReady(), vault: vaultReady(), emails: await read('outbox') }); } catch (err) { next(err); }
});
adminBookings.delete('/emails', async (req, res, next) => {
  try { await update('outbox', all => { all.length = 0; }); res.json({ ok: true }); } catch (err) { next(err); }
});

export default router;
