/* Shared pieces of the booking pages (checkout, payment, dashboard, vault,
   invoice): the dark page heading used by the policy pages, the coffee
   summary panel used by the journey estimate, status badges and the
   countdown ring. */
import { useEffect, useRef } from 'react';
import { useSite } from '../site/SiteContext.jsx';
import { useData, useTitle } from '../site/DataContext.jsx';
import { usePage, useReveals } from '../hooks/usePage.js';
import Inline from './Inline.jsx';
import { CATEGORY, daysUntil, fmtAmount, fmtDay } from '../lib/util.js';

export function useBookingPage(title) {
  usePage('page-booking', useTitle(title), '');
  const { finishLoad, setHeaderTop } = useSite();
  const rootRef = useRef(null);
  useEffect(() => { setHeaderTop(() => false); finishLoad(); }, [setHeaderTop, finishLoad]);
  return rootRef;
}

/* re-run the fade-ins whenever the content below changes */
export function useBookingReveals(rootRef, key) { useReveals(rootRef, [key]); }

export function BookHead({ t = {}, children }) {
  return (
    <section className="lhead bkhead">
      {t.eyebrow && <p className="eyebrow eyebrow--light">{t.eyebrow}</p>}
      <h1><Inline text={t.title} /></h1>
      {t.intro && <p>{t.intro}</p>}
      {children}
    </section>
  );
}

const TONE = { quote: 'wait', payment: 'act', transfer: 'wait', confirmed: 'ok', paid: 'ok', completed: 'done', cancelled: 'off' };
export const StatusPill = ({ b }) => <span className={`bkstatus bkstatus--${TONE[b.status] || 'wait'}`}>{b.statusLabel}</span>;

/* days to go, as a ring that fills as the date comes closer (over a year) */
export function Countdown({ start, end }) {
  const d = daysUntil(start);
  const after = daysUntil(end);
  const r = 36, c = 2 * Math.PI * r;
  const share = d <= 0 ? 1 : Math.max(0.04, 1 - Math.min(d, 365) / 365);
  const big = d > 0 ? d : after >= 0 ? '✦' : '✓';
  const small = d > 1 ? 'days to go' : d === 1 ? 'day to go' : after >= 0 ? 'travelling now' : 'travelled';
  return (
    <div className="bkcount" role="img" aria-label={d > 0 ? `${d} ${small}` : small}>
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={r} className="bkcount__track" />
        <circle cx="42" cy="42" r={r} className="bkcount__fill" strokeDasharray={c} strokeDashoffset={c * (1 - share)} />
      </svg>
      <span className="bkcount__n">{big}</span>
      <span className="bkcount__l">{small}</span>
    </div>
  );
}

/* the coffee panel: journey, dates, travellers and money */
export function Summary({ title, journey, start, end, travellers = [], lines = [], total, totalLabel, foot, children }) {
  const { journeys } = useData();
  const j = journeys.find(x => x.slug === journey?.slug);
  return (
    <aside className="bksum">
      {j?.img && <img className="bksum__img" src={j.img} alt="" loading="lazy" />}
      <div className="bksum__body">
        {title && <p className="eyebrow eyebrow--light">{title}</p>}
        <h2 className="bksum__title">{journey?.title || 'Choose a journey'}</h2>
        {start && <p className="bksum__dates">{fmtDay(start, { day: 'numeric', month: 'short' })} – {fmtDay(end, { day: 'numeric', month: 'short', year: 'numeric' })}{journey?.nights ? ` · ${journey.nights} nights` : ''}</p>}
        {travellers.length > 0 && (
          <ul className="bksum__people">
            {travellers.map((p, i) => <li key={i}><span>{p.name || `Traveller ${i + 1}`}</span><small>{CATEGORY[p.category] || ''}</small></li>)}
          </ul>
        )}
        <div className="estimate__lines">
          {lines.map(([label, value, hint], i) => (
            <div className="estimate__line" key={i}><span>{label}{hint && <small>{hint}</small>}</span><b>{value}</b></div>
          ))}
          {totalLabel && <div className="estimate__line estimate__line--total"><span>{totalLabel}</span><b>{total}</b></div>}
        </div>
        {foot && <p className="fine">{foot}</p>}
        {children}
      </div>
    </aside>
  );
}

/* money lines for a saved booking */
export function bookingLines(b) {
  const cur = b.currency, p = b.pricing, m = b.money;
  const onReq = 'quoted on request';
  const lines = [['Government SDF', fmtAmount(p.sdf, cur)]];
  if (b.quote) lines.push(['Stays, journey & guiding', fmtAmount(m.total - p.sdf, cur), 'as quoted by your travel designer']);
  else { lines.push([b.tier.label, p.stay == null ? onReq : fmtAmount(p.stay, cur)]); lines.push(['Journey, guide & private transport', p.base == null ? onReq : fmtAmount(p.base, cur)]); }
  if (m.paid > 0) lines.push(['Received', `− ${fmtAmount(m.paid, cur)}`]);
  return lines;
}
