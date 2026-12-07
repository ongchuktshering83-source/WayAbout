/* Admin sign-in with one shared password.
   The password starts as ADMIN_PASSWORD in server/.env. Once it is changed
   in the admin area, a salted hash is kept in server/data/admin.json and
   that one is used instead (delete admin.json to go back to the .env one).
   A successful sign-in sets a signed, HTTP-only cookie that lasts 12 hours.
   The signing key is derived from the password, so changing the password
   signs everyone out. */
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { write } from './store.js';

const COOKIE = 'wb_admin';
const TTL_MS = 12 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const MIN_LEN = 12;

const STORED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/admin.json');
let stored = null;   // { salt, hash } once the password has been changed here
try {
  const s = JSON.parse(readFileSync(STORED, 'utf8'));
  if (s && typeof s.salt === 'string' && typeof s.hash === 'string') stored = s;
} catch { /* no saved password yet */ }

const envPassword = () => process.env.ADMIN_PASSWORD || '';
const hashOf = (pw, salt) => scryptSync(String(pw), salt, 32).toString('hex');
export const adminEnabled = () => !!stored || envPassword().length >= MIN_LEN;

const secretPart = () => (stored ? `stored:${stored.hash}` : envPassword());
const key = () => createHash('sha256').update(`wayabout-admin:${secretPart()}:${process.env.ADMIN_SESSION_SECRET || ''}`).digest();
const sign = payload => createHmac('sha256', key()).update(payload).digest('base64url');
const sameText = (a, b) => {
  const x = createHash('sha256').update(String(a)).digest();
  const y = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(x, y);
};

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}

function setCookie(res, value, maxAgeMs) {
  const secure = process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === '1';
  res.setHeader('Set-Cookie', [
    `${COOKIE}=${encodeURIComponent(value)}`, 'Path=/api/admin', 'HttpOnly', 'SameSite=Strict',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`, secure ? 'Secure' : ''
  ].filter(Boolean).join('; '));
}

export function isSignedIn(req) {
  if (!adminEnabled()) return false;
  const token = readCookie(req, COOKIE);
  const [exp, sig] = token.split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return sameText(sig, sign(exp));
}

/* brute-force protection: per IP, 5 wrong passwords lock sign-in for 15 minutes */
const fails = new Map();
const ipOf = req => req.ip || req.socket.remoteAddress || 'unknown';

function checkPassword(pw) {
  if (stored) {
    const a = Buffer.from(hashOf(pw, stored.salt), 'hex');
    const b = Buffer.from(stored.hash, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  }
  return sameText(pw, envPassword());
}

export function login(req, res) {
  if (!adminEnabled()) {
    return res.status(503).json({ error: 'Admin sign-in is not set up. Add ADMIN_PASSWORD (12+ characters) to server/.env and restart the server.' });
  }
  const ip = ipOf(req);
  const f = fails.get(ip);
  if (f && f.until > Date.now()) {
    return res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
  }
  if (!checkPassword(req.body?.password || '')) {
    const count = (f && f.until <= Date.now() && f.count >= MAX_FAILS ? 0 : f?.count || 0) + 1;
    fails.set(ip, { count, until: count >= MAX_FAILS ? Date.now() + LOCK_MS : 0 });
    return res.status(401).json({ error: 'That password is not correct.' });
  }
  fails.delete(ip);
  const exp = String(Date.now() + TTL_MS);
  setCookie(res, `${exp}.${sign(exp)}`, TTL_MS);
  res.json({ ok: true });
}

export function logout(req, res) {
  setCookie(res, '', 0);
  res.json({ ok: true });
}

export function requireAdmin(req, res, next) {
  if (isSignedIn(req)) return next();
  res.status(401).json({ error: 'Please sign in.' });
}

/* change the password from the admin area (must be signed in) */
export async function changePassword(req, res, next) {
  try {
    const current = String(req.body?.current || '');
    const next_ = String(req.body?.next || '');
    if (!checkPassword(current)) return res.status(400).json({ error: 'Your current password is not correct.', fields: { current: 'Not correct' } });
    if (next_.length < MIN_LEN) return res.status(400).json({ error: `The new password needs at least ${MIN_LEN} characters.`, fields: { next: `At least ${MIN_LEN} characters` } });
    if (next_ !== next_.trim()) return res.status(400).json({ error: 'The new password cannot start or end with a space.', fields: { next: 'No spaces at the start or end' } });
    const salt = randomBytes(16).toString('hex');
    const saved = { salt, hash: hashOf(next_, salt), changedAt: new Date().toISOString() };
    await write('admin', saved);
    stored = saved;
    // the signing key changed, so issue a fresh cookie for this browser
    const exp = String(Date.now() + TTL_MS);
    setCookie(res, `${exp}.${sign(exp)}`, TTL_MS);
    res.json({ ok: true });
  } catch (err) { next(err); }
}
