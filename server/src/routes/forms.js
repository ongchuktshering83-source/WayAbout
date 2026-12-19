/* Public form submissions: the 5-step trip planner, the contact form and the newsletter. */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { update } from '../store.js';
import { alertTeam, sendTemplate, siteUrl } from '../mail.js';

const router = Router();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v, max = 20) => (Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, max).map(x => x.slice(0, 100)) : []);

router.post('/enquiries', async (req, res, next) => {
  try {
    const b = req.body || {};
    const name = str(b.name, 120);
    const email = str(b.email, 200).toLowerCase();
    const phone = str(b.phone, 40);
    const digits = phone.replace(/[\s\-().]/g, '');

    const errors = {};
    if (name.length < 2) errors.name = 'Please add your name.';
    if (!EMAIL.test(email)) errors.email = 'Please add a valid email address.';
    if (phone && !/^\+?\d{7,15}$/.test(digits)) errors.phone = 'Please use international format, e.g. +975 17 123 456.';
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Invalid enquiry', fields: errors });

    const enquiry = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      status: 'new',
      name, email, phone,
      citizenship: b.citizenship === 'in' ? 'in' : 'intl',
      date: str(b.date, 20),
      duration: str(b.duration, 40),
      group: str(b.group, 40),
      gateway: str(b.gateway, 40),
      tickets: !!b.tickets,
      pace: str(b.pace, 60),
      regions: list(b.regions),
      journey: str(b.journey, 120),
      tier: str(b.tier, 80),
      addons: list(b.addons)
    };
    await update('enquiries', all => { all.push(enquiry); });
    res.status(201).json({ ok: true, id: enquiry.id });
    // Template 1 to the guest, an alert to the team (after answering, never blocking the form)
    sendTemplate('planner', email, { name: name.split(' ')[0], journey: enquiry.journey || 'a fully bespoke journey' }).catch(console.error);
    alertTeam(`New trip planner enquiry from ${name}`, [
      ['Email', email], ['Phone', phone], ['Journey', enquiry.journey || 'Fully bespoke'], ['Travel date', enquiry.date], ['Length', enquiry.duration],
      ['Travelling as', enquiry.group], ['Pace', enquiry.pace], ['Regions', enquiry.regions.join(', ')], ['Stay', enquiry.tier],
      ['Add-ons', enquiry.addons.join(', ')], ['Gateway', enquiry.gateway], ['Passport', enquiry.citizenship === 'in' ? 'Indian national' : 'International'],
      ['Flight tickets', enquiry.tickets ? 'Yes, please arrange Drukair / Bhutan Airlines tickets' : '']
    ], `${siteUrl(req)}/admin/enquiries`).catch(console.error);
  } catch (err) { next(err); }
});

/* contact form on the home page: kept with the enquiries (kind "message"),
   so the team sees, answers and deletes them in the same place */
router.post('/messages', async (req, res, next) => {
  try {
    const b = req.body || {};
    // hidden field real visitors never fill in: quietly drop the submission
    if (str(b.website)) return res.status(201).json({ ok: true });
    const name = str(b.name, 120);
    const email = str(b.email, 200).toLowerCase();
    const phone = str(b.phone, 40);
    const message = str(b.message, 4000);
    const digits = phone.replace(/[\s\-().]/g, '');

    const errors = {};
    if (name.length < 2) errors.name = 'Please add your name.';
    if (!EMAIL.test(email)) errors.email = 'Please add a valid email address.';
    if (phone && !/^\+?\d{7,15}$/.test(digits)) errors.phone = 'Please use international format, e.g. +975 17 123 456.';
    if (message.length < 5) errors.message = 'Please write a short message.';
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Invalid message', fields: errors });

    const entry = { id: randomUUID(), createdAt: new Date().toISOString(), status: 'new', kind: 'message', name, email, phone, message };
    await update('enquiries', all => { all.push(entry); });
    res.status(201).json({ ok: true, id: entry.id });
    sendTemplate('message', email, { name: name.split(' ')[0] }).catch(console.error);
    alertTeam(`New message from ${name}`, [['Email', email], ['Phone', phone], ['Message', message.replace(/\n+/g, ' ')]], `${siteUrl(req)}/admin/enquiries`).catch(console.error);
  } catch (err) { next(err); }
});

router.post('/subscribers', async (req, res, next) => {
  try {
    const email = str(req.body?.email, 200).toLowerCase();
    if (!EMAIL.test(email)) return res.status(400).json({ error: 'Please add a valid email address.' });
    await update('subscribers', all => {
      if (!all.some(s => s.email === email)) all.push({ id: randomUUID(), email, createdAt: new Date().toISOString() });
    });
    res.status(201).json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
