/* /checkout — blueprint page 7: journey & dates, a row per traveller
   (name and passport number exactly as in the passport, date of birth for
   the SDF concessions), lead contact, gateway and flight-ticket request.
   The summary works the fee out live; the server does the real sum.
   What the guest types is kept in this browser tab (sessionStorage), so a
   reload or a look at the journey page loses nothing. */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useData } from '../site/DataContext.jsx';
import { api } from '../lib/api.js';
import Select from '../components/Select.jsx';
import Inline from '../components/Inline.jsx';
import SiteLink from '../components/SiteLink.jsx';
import { BookHead, Summary, useBookingPage, useBookingReveals } from '../components/BookingBits.jsx';
import { CATEGORY, SDF_DEFAULTS, addDays, ageOn, categoryOf, fmtAmount, fmtDay, priceIn, toInt, todayIso } from '../lib/util.js';

const KEY = 'wb_checkout';
const blank = () => ({ name: '', passport: '', dob: '' });

function initialForm(params, journeys) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (saved && (!params.get('journey') || saved.journey === params.get('journey'))) return saved;
  } catch { /* nothing saved */ }
  const j = journeys.find(x => x.slug === params.get('journey')) || journeys[0];
  const count = Math.min(12, Math.max(1, toInt(params.get('adults') || 2) + toInt(params.get('kids')) + toInt(params.get('infants'))));
  const tier = j?.tiers.find(t => t.id === params.get('tier')) || j?.tiers.find(t => t.id === j.defaultTier) || j?.tiers[1] || j?.tiers[0];
  return {
    journey: j?.slug || '', tier: tier?.id || '', nat: params.get('nat') === 'in' ? 'in' : 'intl', start: '',
    passengers: Array.from({ length: count }, blank),
    email: '', phone: '', gateway: '', tickets: false, notes: '', agree: false
  };
}

export default function Checkout() {
  const rootRef = useBookingPage('Reserve your journey');
  const { journeys, booking = {}, site, home } = useData();
  const t = booking.checkout || {};
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [f, setF] = useState(() => initialForm(params, journeys));
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState(null);
  useBookingReveals(rootRef, 'checkout');

  const j = journeys.find(x => x.slug === f.journey);
  const intl = f.nat !== 'in';
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(f)); } catch { /* private mode */ } }, [f]);
  useEffect(() => {
    if (j?.liveExchange && !intl && !rate) api.rates().then(r => setRate(r.usdInr)).catch(() => {});
  }, [j, intl, rate]);

  const set = (k, v) => { setF(s => ({ ...s, [k]: v })); setErrors(e => ({ ...e, [k]: '' })); };
  const setP = (i, k, v) => { setF(s => ({ ...s, passengers: s.passengers.map((p, n) => (n === i ? { ...p, [k]: v } : p)) })); setErrors(e => ({ ...e, [`p${i}${k}`]: '', passengers: '' })); };
  const pickJourney = slug => {
    const nj = journeys.find(x => x.slug === slug);
    setF(s => ({ ...s, journey: slug, tier: (nj?.tiers.find(x => x.id === s.tier) || nj?.tiers.find(x => x.id === nj.defaultTier) || nj?.tiers[1] || nj?.tiers[0])?.id || '' }));
  };

  /* the live summary */
  const earliest = addDays(todayIso(), 7);
  const end = j && f.start ? addDays(f.start, j.nights) : '';
  const travellers = f.passengers.map(p => ({ ...p, category: f.start ? categoryOf(ageOn(p.dob, f.start)) : null }));
  const money = useMemo(() => {
    if (!j) return null;
    const r = { ...SDF_DEFAULTS, ...(site.sdf || {}) };
    const each = intl ? r.intlRate : r.inRate;
    const cur = intl ? 'USD' : 'INR';
    const live = j.liveExchange && !intl ? rate : null;
    const counts = { adult: 0, child: 0, infant: 0, unknown: 0 };
    travellers.forEach(p => { counts[p.category || 'unknown'] += 1; });
    // until a date of birth is in, count the traveller as an adult (the higher fee)
    const sdf = j.nights * ((counts.adult + counts.unknown) * each + counts.child * each * (r.childPercent / 100));
    const tier = j.tiers.find(x => x.id === f.tier) || j.tiers[0];
    const night = priceIn(tier.usdPerNight, tier.inrPerNight, intl, live);
    const stay = night == null ? null : night * j.nights;
    const base = priceIn(j.baseUsd, j.baseInr, intl, live);
    const total = stay != null && base != null ? sdf + stay + base : null;
    const parts = [counts.adult + counts.unknown && `${counts.adult + counts.unknown} × ${fmtAmount(each, cur)}`, counts.child && `${counts.child} × ${fmtAmount(each * r.childPercent / 100, cur)}`, counts.infant && `${counts.infant} free`].filter(Boolean);
    return { cur, sdf, stay, base, total, tier, live, hint: `${parts.join(' + ')} × ${j.nights} nights` };
  }, [j, travellers, f.tier, intl, rate, site.sdf]);

  const submit = async e => {
    e.preventDefault();
    setBusy(true); setMsg(''); setErrors({});
    try {
      const r = await api.book({ ...f, passengers: f.passengers });
      try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
      navigate(`/payment?ref=${r.ref}`);
    } catch (err) {
      setErrors(err.fields || {});
      setMsg(err.message);
      requestAnimationFrame(() => document.querySelector('.bk .is-invalid, .bk [aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    } finally { setBusy(false); }
  };

  if (!journeys.length) return <main id="top" ref={rootRef}><BookHead t={t} /></main>;
  const err = k => (errors[k] ? <span className="bkfield__error">{errors[k]}</span> : null);
  const gateways = (home.plan?.gateways || []).map(String);

  return (
    <main id="top" ref={rootRef}>
      <BookHead t={t} />
      <section className="bk">
        <form className="bk__main" onSubmit={submit} noValidate>
          <fieldset className="bkstep reveal">
            <legend><span className="bkstep__n">01</span>{t.tripStep || 'Journey & dates'}</legend>
            <div className="bkgrid">
              <div className="bkfield bkfield--wide">
                <Select name="journey" label="Journey" options={journeys.map(x => ({ value: x.slug, label: x.title }))} value={f.journey} onChange={pickJourney} />
                {err('journey')}
              </div>
              <label className="bkfield">
                <span>Arrival in Bhutan</span>
                <input type="date" min={earliest} value={f.start} onChange={e => set('start', e.target.value)} aria-invalid={!!errors.start} className={errors.start ? 'is-invalid' : ''} required />
                {err('start') || <small>{j ? `${j.duration} · departs ${end ? fmtDay(end) : 'after your last night'}` : ''}</small>}
              </label>
              <div className="bkfield">
                <span id="natLabel">Passport</span>
                <div className="seg" role="radiogroup" aria-labelledby="natLabel">
                  <label><input type="radio" name="nat" checked={intl} onChange={() => set('nat', 'intl')} /><span>International</span></label>
                  <label><input type="radio" name="nat" checked={!intl} onChange={() => set('nat', 'in')} /><span>Indian national</span></label>
                </div>
                <small>Sets the fee and the currency ({intl ? 'USD' : 'INR'}).</small>
              </div>
              {j && (
                <div className="bkfield bkfield--wide">
                  <span>Where you stay</span>
                  <div className="opts opts--stack">
                    {j.tiers.map(x => (
                      <label key={x.id}><input type="radio" name="tier" checked={f.tier === x.id} onChange={() => set('tier', x.id)} /><span>{x.label}{x.note && <small>{x.note}</small>}</span></label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </fieldset>

          <fieldset className="bkstep reveal">
            <legend><span className="bkstep__n">02</span>{t.travellersStep || 'Travellers'}</legend>
            {t.travellersNote && <p className="bkstep__note">{t.travellersNote}</p>}
            {errors.passengers && <p className="bkfield__error" role="alert">{errors.passengers}</p>}
            <ol className="bkpeople">
              {travellers.map((p, i) => (
                <li className="bkperson" key={i}>
                  <div className="bkperson__head">
                    <span className="bkperson__n">Traveller {i + 1}{i === 0 && ' · lead'}</span>
                    {p.category && <span className="bkperson__cat">{CATEGORY[p.category]}</span>}
                    {f.passengers.length > 1 && <button type="button" className="bklink" onClick={() => setF(s => ({ ...s, passengers: s.passengers.filter((_, n) => n !== i) }))}>Remove</button>}
                  </div>
                  <div className="bkgrid bkgrid--3">
                    <label className="bkfield">
                      <span>Full name, as in the passport</span>
                      <input value={p.name} autoComplete={i === 0 ? 'name' : 'off'} onChange={e => setP(i, 'name', e.target.value)} aria-invalid={!!errors[`p${i}name`]} className={errors[`p${i}name`] ? 'is-invalid' : ''} />
                      {err(`p${i}name`)}
                    </label>
                    <label className="bkfield">
                      <span>Passport number</span>
                      <input value={p.passport} autoComplete="off" spellCheck="false" onChange={e => setP(i, 'passport', e.target.value.toUpperCase())} aria-invalid={!!errors[`p${i}passport`]} className={`bkmono${errors[`p${i}passport`] ? ' is-invalid' : ''}`} />
                      {err(`p${i}passport`)}
                    </label>
                    <label className="bkfield">
                      <span>Date of birth</span>
                      <input type="date" max={todayIso()} value={p.dob} onChange={e => setP(i, 'dob', e.target.value)} aria-invalid={!!errors[`p${i}dob`]} className={errors[`p${i}dob`] ? 'is-invalid' : ''} />
                      {err(`p${i}dob`)}
                    </label>
                  </div>
                </li>
              ))}
            </ol>
            {f.passengers.length < 12 && <button type="button" className="pill pill--ghost bkadd" onClick={() => setF(s => ({ ...s, passengers: [...s.passengers, blank()] }))}>+ Add a traveller</button>}
          </fieldset>

          <fieldset className="bkstep reveal">
            <legend><span className="bkstep__n">03</span>{t.contactStep || 'Lead traveller contact'}</legend>
            <div className="bkgrid">
              <label className="bkfield">
                <span>Email</span>
                <input type="email" autoComplete="email" value={f.email} onChange={e => set('email', e.target.value)} aria-invalid={!!errors.email} className={errors.email ? 'is-invalid' : ''} />
                {err('email') || <small>Your confirmation, invoice and sign-in codes go here.</small>}
              </label>
              <label className="bkfield">
                <span>Phone (with country code)</span>
                <input type="tel" autoComplete="tel" placeholder="+1 415 555 0100" value={f.phone} onChange={e => set('phone', e.target.value)} aria-invalid={!!errors.phone} className={errors.phone ? 'is-invalid' : ''} />
                {err('phone')}
              </label>
              {gateways.length > 0 && (
                <div className="bkfield">
                  <Select name="gateway" label="Flying in from" options={['', ...gateways].map(g => ({ value: g, label: g || 'Choose a gateway city' }))} value={f.gateway} onChange={v => set('gateway', v)} />
                </div>
              )}
              <div className="bkfield bkfield--toggle">
                <label className="toggle"><input type="checkbox" checked={f.tickets} onChange={e => set('tickets', e.target.checked)} /><span />{home.plan?.tickets || 'Please arrange and issue our Drukair / Bhutan Airlines tickets'}</label>
              </div>
              <label className="bkfield bkfield--wide">
                <span>Anything we should know (optional)</span>
                <textarea rows={3} value={f.notes} onChange={e => set('notes', e.target.value)} placeholder="Dietary needs, celebrations, mobility, anything at all." />
              </label>
            </div>
          </fieldset>

          <div className="bkfoot reveal">
            <label className={`bkagree${errors.agree ? ' is-invalid' : ''}`}>
              <input type="checkbox" checked={f.agree} onChange={e => set('agree', e.target.checked)} />
              <span><Inline text={t.agree || 'I agree to the [Terms of service](/terms) and the [Refund policy](/refunds).'} /></span>
            </label>
            {msg && <p className="bkfield__error" role="alert">{msg}</p>}
            <button className="pill pill--solid" type="submit" disabled={busy}>{busy ? 'Reserving…' : t.submit || 'Continue to payment'} <span className="arrow">↗</span></button>
            <p className="bksecure"><span aria-hidden="true">🔒</span> Passport numbers are encrypted as soon as they reach us. Nothing is charged on this page.</p>
          </div>
        </form>

        <div className="bk__side">
          <Summary
            title={t.summary || 'Your journey'}
            journey={j}
            start={f.start} end={end}
            travellers={travellers}
            lines={money ? [
              ['Government SDF', fmtAmount(money.sdf, money.cur), money.hint],
              [money.tier.label, money.stay == null ? 'quoted on request' : fmtAmount(money.stay, money.cur)],
              ['Journey, guide & private transport', money.base == null ? 'quoted on request' : fmtAmount(money.base, money.cur)]
            ] : []}
            totalLabel={money ? (money.total == null ? 'Known so far' : 'Total') : ''}
            total={money ? fmtAmount(money.total ?? money.sdf, money.cur) : ''}
            foot={money && (money.total == null ? t.quoteNote : `Deposit today: ${fmtAmount(Math.round(money.total / 2), money.cur)} (50%). Balance 45 days before arrival.`)}
          >
            {money?.live && <p className="fine">{(site.exchange?.note || 'Converted from USD at today’s rate: 1 USD = ₹{rate}').replace('{rate}', money.live.toFixed(2))}</p>}
            <p className="bksum__help">Questions first? <SiteLink to="/#plan">Use the trip planner</SiteLink> or <SiteLink to="/#contact">talk to us</SiteLink>.</p>
          </Summary>
        </div>
      </section>
    </main>
  );
}
