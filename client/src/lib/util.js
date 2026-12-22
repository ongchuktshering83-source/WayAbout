export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = t => 1 - Math.pow(1 - t, 3);
export const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Sustainable Development Fee (blueprint module A)
   Total SDF = nights × Σ(guest rate). Intl USD 100, Indian INR 1,200;
   children 6–12 pay 50%, children 5 and under are exempt.
   Rates come from the admin area (Site title & settings). */
export const SDF_DEFAULTS = { intlRate: 100, inRate: 1200, childPercent: 50 };
export const sdf = ({ nights, adults, kids, intl }, rates = SDF_DEFAULTS) => {
  const r = { ...SDF_DEFAULTS, ...rates };
  const rate = intl ? r.intlRate : r.inRate;
  return nights * (adults * rate + kids * rate * (r.childPercent / 100));
};
export const money = (n, intl) => `${intl ? 'USD' : 'INR'} ${Math.round(n).toLocaleString('en-US')}`;

/* where "Open in Maps" goes: the link saved under Contact & company, or a
   search for the address when there is none */
export const mapLink = s => s?.mapUrl || (s?.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}` : '');

export const toInt = v => Math.max(0, parseInt(v, 10) || 0);
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ---------- bookings: same rules as server/src/pricing.js (the server's answer is final) ---------- */
export function ageOn(dob, onDate) {
  const b = new Date(`${dob}T00:00:00Z`), d = new Date(`${onDate}T00:00:00Z`);
  if (!dob || !onDate || Number.isNaN(+b) || Number.isNaN(+d)) return NaN;
  let a = d.getUTCFullYear() - b.getUTCFullYear();
  const m = d.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && d.getUTCDate() < b.getUTCDate())) a -= 1;
  return a;
}
/* 5 and under: infant (no SDF) · 6–12: child (concession) · 13+: adult */
export const categoryOf = age => (Number.isNaN(age) ? null : age <= 5 ? 'infant' : age <= 12 ? 'child' : 'adult');
export const CATEGORY = { adult: 'Adult', child: 'Child 6–12', infant: 'Child 5 or under' };

export function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(+d)) return '';
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const todayIso = () => new Date().toISOString().slice(0, 10);
export const fmtDay = (iso, o = {}) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC', ...o }) : '');
/* a moment (createdAt, payment time) as a date in Bhutan, where the invoices are issued */
export const fmtStamp = ts => (ts ? new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Thimphu' }) : '');
export const fmtAmount = (n, cur) => (n == null ? null : `${cur} ${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`);
export const daysUntil = iso => Math.ceil((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${todayIso()}T00:00:00Z`)) / 864e5);

/* a journey's price in the guest's currency: USD for international
   passports; for Indian passports either the typed INR price or, with live
   conversion on, the USD price at today's rate */
export const priceIn = (usd, inr, intl, liveRate) => (intl ? usd ?? null : liveRate && usd != null ? Math.round(usd * liveRate) : inr ?? null);
