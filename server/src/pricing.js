/* What a booking costs (blueprint §3A, §10A–C). Worked out on the server
   from the saved journey and rates: whatever the browser shows is only a
   preview, and is never trusted.

   SDF  = nights × Σ per-traveller rate, by passport and age on arrival day:
          5 and under free, 6–12 pay the child %, everyone else the full rate.
   Stay = tier price per night × nights.
   Base = the journey's own price.
   Indian passports pay in INR, everyone else in USD. A journey with
   "convert from USD at the live rate" turns its USD prices into INR at
   today's rate; otherwise its typed INR prices are used. Anything without a
   price is "quoted on request", and the total waits for the team's quote. */
export const SDF_DEFAULTS = { intlRate: 100, inRate: 1200, childPercent: 50 };

export function ageOn(dob, onDate) {
  const b = new Date(`${dob}T00:00:00Z`), d = new Date(`${onDate}T00:00:00Z`);
  if (Number.isNaN(+b) || Number.isNaN(+d)) return NaN;
  let a = d.getUTCFullYear() - b.getUTCFullYear();
  const m = d.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && d.getUTCDate() < b.getUTCDate())) a -= 1;
  return a;
}

export const categoryOf = age => (age <= 5 ? 'infant' : age <= 12 ? 'child' : 'adult');

export function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const round = n => Math.round(n * 100) / 100;

export function priceBooking({ journey, tierId, intl, start, passengers, sdfRates, inrRate }) {
  const r = { ...SDF_DEFAULTS, ...(sdfRates || {}) };
  const nights = journey.nights;
  const rate = intl ? r.intlRate : r.inRate;
  const cats = passengers.map(p => categoryOf(ageOn(p.dob, start)));
  const perNight = cats.reduce((s, c) => s + (c === 'infant' ? 0 : c === 'child' ? rate * (r.childPercent / 100) : rate), 0);
  const sdf = round(nights * perNight);

  const live = !intl && journey.liveExchange && inrRate;
  const pick = (usd, inr) => {
    if (intl) return usd ?? null;
    if (live && usd != null) return Math.round(usd * inrRate);
    return inr ?? null;
  };
  const tier = journey.tiers.find(t => t.id === tierId) || journey.tiers[0];
  const tierNight = pick(tier.usdPerNight, tier.inrPerNight);
  const stay = tierNight == null ? null : round(tierNight * nights);
  const base = pick(journey.baseUsd, journey.baseInr);
  const complete = stay != null && base != null;
  return {
    currency: intl ? 'USD' : 'INR',
    nights, categories: cats, sdf, stay, base,
    total: complete ? round(sdf + stay + base) : null,
    complete,
    rate: live ? inrRate : null,
    tier: { id: tier.id, label: tier.label }
  };
}

/* deposit, balance and what is due now, from the quote or the computed total */
export function money(b, today = new Date().toISOString().slice(0, 10)) {
  const total = b.quote?.total ?? (b.pricing.complete ? b.pricing.total : null);
  const paid = round((b.payments || []).reduce((s, p) => s + (p.amount || 0), 0));
  if (total == null) return { total: null, paid, deposit: null, balance: null, dueNow: null, balanceBy: null };
  const balanceBy = addDays(b.start, -45);
  const fullNow = balanceBy <= today;
  const deposit = round(total / 2);
  const dueNow = Math.max(0, round((fullNow ? total : deposit) - paid));
  return { total, paid, deposit, balance: round(Math.max(0, total - paid)), dueNow, balanceBy, fullNow };
}
