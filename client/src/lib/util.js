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

export const toInt = v => Math.max(0, parseInt(v, 10) || 0);
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
