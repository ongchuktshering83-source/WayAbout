/* Live US dollar → Indian rupee rate (blueprint §10A).
   Fetched from ExchangeRate-API's open endpoint (no key, no visitor data
   sent), kept for 12 hours. If it cannot be reached, the last good rate is
   used, then the fallback rate from Site title & settings. */
import { read } from './store.js';

const URL_ = 'https://open.er-api.com/v6/latest/USD';
const TTL = 12 * 60 * 60 * 1000;
let cache = null;   // { inr, at, source }
let inflight = null;

async function fetchRate() {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(URL_, { signal: ctrl.signal });
    const j = await r.json();
    const inr = Number(j?.rates?.INR);
    if (j?.result !== 'success' || !Number.isFinite(inr) || inr < 30 || inr > 300) throw new Error('unexpected reply');
    return { inr, at: new Date().toISOString(), source: 'live' };
  } finally { clearTimeout(t); }
}

export async function usdInr() {
  if (cache && cache.source === 'live' && Date.now() - Date.parse(cache.at) < TTL) return cache;
  if (!inflight) {
    inflight = fetchRate()
      .then(r => { cache = r; return r; })
      .catch(async err => {
        if (cache?.source === 'live') return cache;   // keep the last good live rate
        const site = await read('site', {});
        const inr = Number(site.exchange?.fallbackInr) || 85;
        console.warn('Live exchange rate unavailable, using the fallback:', err.message);
        return { inr, at: new Date().toISOString(), source: 'fallback' };
      })
      .finally(() => { inflight = null; });
  }
  return inflight;
}
