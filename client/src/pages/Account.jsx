/* The guest's side after checkout (blueprint pages 8–10):
   /payment?ref=   deposit and balance; bank transfer until the card gateway is connected
   /dashboard      two-step sign-in, reservations, countdown, invoices
   /vault?ref=     encrypted passport and photo uploads
   /invoice/:ref   a printable invoice */
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useData } from '../site/DataContext.jsx';
import { api } from '../lib/api.js';
import Inline from '../components/Inline.jsx';
import SiteLink from '../components/SiteLink.jsx';
import Tbc from '../components/Tbc.jsx';
import { BookHead, Countdown, StatusPill, Summary, bookingLines, useBookingPage, useBookingReveals } from '../components/BookingBits.jsx';
import { CATEGORY, fmtAmount, fmtDay, fmtStamp } from '../lib/util.js';

/* load one booking; without a session, go and sign in, then come back */
function useBooking(ref) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [b, setB] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    if (!ref) { setError('No booking was given.'); return; }
    api.booking(ref).then(setB).catch(err => {
      if (err.status === 401) navigate(`/dashboard?ref=${encodeURIComponent(ref)}&next=${encodeURIComponent(pathname + search)}`, { replace: true });
      else setError(err.message);
    });
  }, [ref, navigate, pathname, search]);
  useEffect(load, [load]);
  return { b, setB, error };
}

const Notice = ({ children }) => <section className="bk bk--single"><div className="bknotice reveal">{children}</div></section>;

/* ============================== payment ============================== */
export function Payment() {
  const rootRef = useBookingPage('Payment');
  const { booking = {} } = useData();
  const t = booking.payment || {};
  const bank = booking.bank || {};
  const [params] = useSearchParams();
  const ref = (params.get('ref') || '').toUpperCase();
  const { b, setB, error } = useBooking(ref);
  const [form, setForm] = useState({ reference: '', amount: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useBookingReveals(rootRef, b?.status);

  const report = async e => {
    e.preventDefault();
    setBusy(true); setMsg('');
    try { setB(await api.reportTransfer(ref, form)); } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  };

  const m = b?.money;
  return (
    <main id="top" ref={rootRef}>
      <BookHead t={t}>{b && <p className="bkhead__ref">Booking <strong>{b.ref}</strong> · <StatusPill b={b} /></p>}</BookHead>
      {error && <Notice><p>{error}</p><SiteLink className="pill pill--ghost" to="/dashboard">Go to your dashboard</SiteLink></Notice>}
      {b && (
        <section className="bk">
          <div className="bk__main">
            {b.status === 'quote' && (
              <div className="bkpanel reveal">
                <p className="eyebrow">Being prepared</p>
                <h2 className="bkpanel__title">Your travel designer is confirming your stays</h2>
                <p>{t.waiting}</p>
                <p className="bkpanel__meta">The government SDF of <strong>{fmtAmount(b.pricing.sdf, b.currency)}</strong> is already worked out. Everything else follows in your quote.</p>
              </div>
            )}

            {m.total != null && m.dueNow > 0 && !['cancelled', 'completed'].includes(b.status) && (
              <>
                <div className="bkdue reveal">
                  <div>
                    <p className="eyebrow">{m.paid > 0 ? 'Balance due' : m.fullNow ? 'Due now (full amount)' : 'Deposit due now (50%)'}</p>
                    <p className="bkdue__amount">{fmtAmount(m.dueNow, b.currency)}</p>
                  </div>
                  <dl className="bkdue__facts">
                    <div><dt>Journey total</dt><dd>{fmtAmount(m.total, b.currency)}</dd></div>
                    <div><dt>Received</dt><dd>{fmtAmount(m.paid, b.currency)}</dd></div>
                    {!m.fullNow && <div><dt>Balance by</dt><dd>{fmtDay(m.balanceBy)}</dd></div>}
                  </dl>
                </div>

                <div className="bkmethods">
                  <article className="bkmethod reveal">
                    <header><span className="bkmethod__n">A</span><h2>{t.transferTitle || 'International bank transfer'}</h2></header>
                    <p>{t.transferText}</p>
                    <dl className="bkbank">
                      <div><dt>Account name</dt><dd><Tbc value={bank.accountName} label="account name" /></dd></div>
                      <div><dt>Bank</dt><dd><Tbc value={bank.bank} label="bank" /></dd></div>
                      <div><dt>Branch</dt><dd><Tbc value={bank.branch} label="branch" /></dd></div>
                      <div><dt>Account number</dt><dd className="bkmono"><Tbc value={bank.account} label="account number" /></dd></div>
                      <div><dt>SWIFT</dt><dd className="bkmono"><Tbc value={bank.swift} label="SWIFT code" /></dd></div>
                      <div><dt>Payment reference</dt><dd className="bkmono"><strong>{b.ref}</strong></dd></div>
                      <div><dt>Amount</dt><dd><strong>{fmtAmount(m.dueNow, b.currency)}</strong></dd></div>
                    </dl>
                    {bank.note && <p className="bkpanel__meta">{bank.note}</p>}
                    {b.transferReported ? (
                      <p className="bkok" role="status"><span aria-hidden="true">✓</span> {t.reported}</p>
                    ) : (
                      <form className="bkreport" onSubmit={report}>
                        <label className="bkfield"><span>Your bank’s reference (optional)</span><input value={form.reference} onChange={e => setForm(s => ({ ...s, reference: e.target.value }))} /></label>
                        <label className="bkfield"><span>Amount sent ({b.currency})</span><input type="number" min="0" step="0.01" placeholder={String(m.dueNow)} value={form.amount} onChange={e => setForm(s => ({ ...s, amount: e.target.value }))} /></label>
                        {msg && <p className="bkfield__error" role="alert">{msg}</p>}
                        <button className="pill pill--solid" type="submit" disabled={busy}>{busy ? 'Sending…' : t.reportButton || 'I have sent the transfer'} <span className="arrow">↗</span></button>
                      </form>
                    )}
                  </article>

                  <article className="bkmethod bkmethod--soon reveal" aria-disabled="true">
                    <header><span className="bkmethod__n">B</span><h2>{t.cardTitle || 'Card payment'}</h2><span className="bksoon">Coming soon</span></header>
                    <p>{t.cardText}</p>
                    <ul className="bkcards" aria-label="Cards that will be accepted">
                      {['Visa', 'Mastercard', 'American Express', 'Discover', 'JCB', 'Diners Club'].map(c => <li key={c}>{c}</li>)}
                    </ul>
                    <p className="bkpanel__meta">3D Secure verified · processed by Bhutan National Bank</p>
                  </article>
                </div>
              </>
            )}

            {m.total != null && m.dueNow <= 0 && (
              <div className="bkpanel reveal">
                <p className="eyebrow">{b.status === 'paid' ? 'Paid in full' : 'Deposit received'}</p>
                <h2 className="bkpanel__title">{b.status === 'paid' ? 'Thank you, everything is settled.' : 'Thank you, your dates are secured.'}</h2>
                {!m.fullNow && m.balance > 0 && <p>The balance of <strong>{fmtAmount(m.balance, b.currency)}</strong> is due by <strong>{fmtDay(m.balanceBy)}</strong>.</p>}
                {b.vaultOpen && <SiteLink className="pill pill--solid" to={`/vault?ref=${b.ref}`}>Upload passports & photos <span className="arrow">↗</span></SiteLink>}
              </div>
            )}

            <p className="bkback reveal"><SiteLink to="/dashboard">← All your bookings</SiteLink> · <Link to={`/invoice/${b.ref}`}>View invoice</Link></p>
          </div>
          <div className="bk__side">
            <Summary title="Your booking" journey={b.journey} start={b.start} end={b.end} travellers={b.passengers}
              lines={bookingLines(b)} totalLabel={m.total == null ? 'Known so far' : m.paid > 0 ? 'Still to pay' : 'Total'}
              total={fmtAmount(m.total == null ? b.pricing.sdf : m.balance, b.currency)}
              foot={b.quote?.note || (m.total == null ? booking.checkout?.quoteNote : '')} />
          </div>
        </section>
      )}
    </main>
  );
}

/* ============================== sign-in ============================== */
function SignIn({ t, onDone }) {
  const [params] = useSearchParams();
  const [step, setStep] = useState('ask');   // ask | code
  const [email, setEmail] = useState('');
  const [ref, setRef] = useState((params.get('ref') || '').toUpperCase());
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const ask = async e => {
    e.preventDefault(); setBusy(true); setMsg('');
    try { await api.sendCode(email.trim(), ref.trim().toUpperCase()); setStep('code'); } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  };
  const verify = async e => {
    e.preventDefault(); setBusy(true); setMsg('');
    try { await api.verifyCode(email.trim(), code); onDone(); } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  };

  return (
    <section className="bk bk--single">
      <div className="bksign reveal">
        <ol className="bksign__steps" aria-label="Two steps">
          <li className={step === 'ask' ? 'is-on' : 'is-done'}><span>1</span> Email & booking reference</li>
          <li className={step === 'code' ? 'is-on' : ''}><span>2</span> Code from your email</li>
        </ol>
        {step === 'ask' ? (
          <form onSubmit={ask} className="bksign__form">
            <p>{t.signIn}</p>
            <label className="bkfield"><span>Email</span><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label className="bkfield"><span>Booking reference</span><input className="bkmono" placeholder="WB-AB12CD" required value={ref} onChange={e => setRef(e.target.value.toUpperCase())} /></label>
            {msg && <p className="bkfield__error" role="alert">{msg}</p>}
            <button className="pill pill--solid" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'} <span className="arrow">↗</span></button>
            <p className="bkpanel__meta">Your booking reference is in the email we sent after you booked. Lost it? <SiteLink to="/#contact">Contact us</SiteLink>.</p>
          </form>
        ) : (
          <form onSubmit={verify} className="bksign__form">
            <p>{t.codeSent} <span className="bkpanel__meta">(Sent to {email} if it matches booking {ref}.)</span></p>
            <label className="bkfield"><span>6-digit code</span><input className="bkcode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} autoFocus /></label>
            {msg && <p className="bkfield__error" role="alert">{msg}</p>}
            <button className="pill pill--solid" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Sign in'} <span className="arrow">↗</span></button>
            <button type="button" className="bklink" onClick={() => { setStep('ask'); setCode(''); setMsg(''); }}>Use a different email or reference</button>
          </form>
        )}
      </div>
    </section>
  );
}

/* ============================== dashboard ============================== */
const STEPS = [['Requested', () => true], ['Quoted', b => b.money.total != null], ['Deposit', b => b.money.paid > 0], ['Documents', b => b.passengers.every((_, i) => ['passport', 'photo'].every(k => b.documents.some(d => d.passenger === i && d.kind === k)))], ['Travel', b => b.status === 'completed']];

function BookingCard({ b }) {
  const m = b.money;
  const docs = b.documents.length, need = b.passengers.length * 2;
  return (
    <article className="bkcard reveal">
      <div className="bkcard__top">
        <div>
          <p className="bkcard__ref">{b.ref} · <StatusPill b={b} /></p>
          <h2 className="bkcard__title">{b.journey.title}</h2>
          <p className="bkcard__dates">{fmtDay(b.start)} – {fmtDay(b.end)} · {b.passengers.length} {b.passengers.length === 1 ? 'traveller' : 'travellers'} · {b.tier.label}</p>
        </div>
        {b.status !== 'cancelled' && <Countdown start={b.start} end={b.end} />}
      </div>
      <ol className="bkprogress" aria-label="Progress">
        {STEPS.map(([label, done]) => <li key={label} className={done(b) ? 'is-done' : ''}><span />{label}</li>)}
      </ol>
      <dl className="bkcard__money">
        <div><dt>Total</dt><dd>{m.total == null ? 'Being quoted' : fmtAmount(m.total, b.currency)}</dd></div>
        <div><dt>Received</dt><dd>{fmtAmount(m.paid, b.currency)}</dd></div>
        <div><dt>{m.dueNow > 0 ? (m.paid > 0 ? 'Balance due' : 'Due now') : 'Balance'}</dt><dd>{m.total == null ? '—' : fmtAmount(m.dueNow > 0 ? m.dueNow : m.balance, b.currency)}{m.balance > 0 && m.balanceBy && <small>{m.paid > 0 || m.fullNow ? `by ${fmtDay(m.balanceBy)}` : 'to secure your dates'}</small>}</dd></div>
        <div><dt>Documents</dt><dd>{b.vaultOpen ? `${docs} of ${need} uploaded` : 'After the deposit'}</dd></div>
      </dl>
      <div className="bkcard__actions">
        {m.total != null && m.dueNow > 0 && !['cancelled', 'completed'].includes(b.status) && <SiteLink className="pill pill--solid" to={`/payment?ref=${b.ref}`}>Pay {fmtAmount(m.dueNow, b.currency)} <span className="arrow">↗</span></SiteLink>}
        {b.vaultOpen && <SiteLink className={`pill ${docs < need ? 'pill--solid' : 'pill--ghost'}`} to={`/vault?ref=${b.ref}`}>{docs < need ? 'Upload documents' : 'Documents'} <span className="arrow">↗</span></SiteLink>}
        <Link className="pill pill--ghost" to={`/invoice/${b.ref}`}>Invoice</Link>
        <SiteLink className="bklink" to={`/tour/${b.journey.slug}`}>Day-by-day itinerary ↗</SiteLink>
      </div>
    </article>
  );
}

export function Dashboard() {
  const rootRef = useBookingPage('Your journeys');
  const { booking = {} } = useData();
  const t = booking.dashboard || {};
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [acc, setAcc] = useState(undefined);   // undefined loading · null signed out
  const load = useCallback(() => api.account().then(setAcc).catch(() => setAcc(null)), []);
  useEffect(() => { load(); }, [load]);
  useBookingReveals(rootRef, acc === undefined ? 'l' : acc ? `in${acc.bookings.length}` : 'out');

  const signedIn = () => {
    const next = params.get('next');
    if (next && next.startsWith('/') && !next.startsWith('//')) navigate(next, { replace: true }); else load();
  };
  const signOut = async () => { await api.signOut().catch(() => {}); setAcc(null); };

  return (
    <main id="top" ref={rootRef}>
      <BookHead t={t}>{acc && <p className="bkhead__ref">Signed in as <strong>{acc.email}</strong> · <button type="button" className="bklink bklink--light" onClick={signOut}>Sign out</button></p>}</BookHead>
      {acc === null && <SignIn t={t} onDone={signedIn} />}
      {acc && (
        <section className="bk bk--single">
          {!acc.full && <p className="bknote reveal">You are signed in for this booking only. <button type="button" className="bklink" onClick={signOut}>Sign in with your email</button> to see all your bookings.</p>}
          {acc.bookings.length ? acc.bookings.map(b => <BookingCard key={b.ref} b={b} />) : <div className="bknotice reveal"><p>{t.empty}</p><SiteLink className="pill pill--ghost" to="/#journeys">Explore our journeys</SiteLink></div>}
        </section>
      )}
    </main>
  );
}

/* ============================== vault ============================== */
const fmtSize = n => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Slot({ b, i, kind, label, onChange }) {
  const doc = b.documents.find(d => d.passenger === i && d.kind === kind);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const upload = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { setMsg('Please use a file under 8 MB.'); return; }
    setBusy(true); setMsg('');
    try { onChange(await api.uploadDocument(b.ref, i, kind, file)); } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true); setMsg('');
    try { onChange(await api.deleteDocument(b.ref, doc.id)); } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  };
  const id = `doc-${i}-${kind}`;
  return (
    <div className={`bkslot${doc ? ' is-done' : ''}${busy ? ' is-busy' : ''}`}>
      <span className="bkslot__icon" aria-hidden="true">{doc ? '✓' : kind === 'photo' ? '◐' : '▤'}</span>
      <div className="bkslot__text">
        <strong>{label}</strong>
        <small>{busy ? 'Encrypting and uploading…' : doc ? `${doc.name} · ${fmtSize(doc.size)} · ${fmtDay(doc.uploadedAt.slice(0, 10), { day: 'numeric', month: 'short' })}` : 'JPG, PNG or PDF, up to 8 MB'}</small>
        {msg && <span className="bkfield__error" role="alert">{msg}</span>}
      </div>
      <input type="file" id={id} accept="image/jpeg,image/png,application/pdf" onChange={upload} disabled={busy} className="bkslot__input" />
      <label htmlFor={id} className="pill pill--ghost">{doc ? 'Replace' : 'Upload'}</label>
      {doc && <button type="button" className="bklink" onClick={remove} disabled={busy}>Remove</button>}
    </div>
  );
}

export function Vault() {
  const rootRef = useBookingPage('Document vault');
  const { booking = {} } = useData();
  const t = booking.vault || {};
  const [params] = useSearchParams();
  const ref = (params.get('ref') || '').toUpperCase();
  const { b, setB, error } = useBooking(ref);
  useBookingReveals(rootRef, b ? `${b.ref}${b.vaultOpen}` : 'l');
  const done = b ? b.documents.length : 0, need = b ? b.passengers.length * 2 : 0;

  return (
    <main id="top" ref={rootRef}>
      <BookHead t={t}>{b && <p className="bkhead__ref">Booking <strong>{b.ref}</strong> · {b.journey.title}</p>}</BookHead>
      {error && <Notice><p>{error}</p></Notice>}
      {b && !b.vaultOpen && <Notice><p className="eyebrow">Locked</p><h2 className="bkpanel__title">{t.locked}</h2><SiteLink className="pill pill--solid" to={`/payment?ref=${b.ref}`}>Go to payment <span className="arrow">↗</span></SiteLink></Notice>}
      {b && b.vaultOpen && (
        <section className="bk bk--single">
          <div className="bkvault__bar reveal">
            <div className="bkvault__meter" role="progressbar" aria-valuemin={0} aria-valuemax={need} aria-valuenow={done}><span style={{ width: `${need ? (done / need) * 100 : 0}%` }} /></div>
            <p>{done} of {need} uploaded{done === need && ' · thank you, our team will take it from here'}</p>
          </div>
          {b.passengers.map((p, i) => (
            <article className="bkvault reveal" key={i}>
              <header><h2>{p.name}</h2><span>{CATEGORY[p.category]} · passport {p.passport}</span></header>
              <Slot b={b} i={i} kind="passport" label={t.passport || 'Passport data page'} onChange={setB} />
              <Slot b={b} i={i} kind="photo" label={t.photo || 'Passport-size photo'} onChange={setB} />
            </article>
          ))}
          <p className="bksecure reveal"><span aria-hidden="true">🔒</span> {t.security}</p>
          <p className="bkback"><SiteLink to="/dashboard">← All your bookings</SiteLink></p>
        </section>
      )}
    </main>
  );
}

/* ============================== invoice ============================== */
export function Invoice() {
  const rootRef = useBookingPage('Invoice');
  const { booking = {}, settings = {}, site = {} } = useData();
  const t = booking.invoice || {};
  const { ref } = useParams();
  const { b, error } = useBooking((ref || '').toUpperCase());
  useBookingReveals(rootRef, b?.ref);
  const logo = site.logos?.main || '/assets/img/logo.png';

  return (
    <main id="top" ref={rootRef} className="bkinv-page">
      {error && <Notice><p>{error}</p></Notice>}
      {b && (
        <section className="bkinv-wrap">
          <div className="bkinv__tools"><SiteLink to="/dashboard">← Your bookings</SiteLink><button type="button" className="pill pill--solid" onClick={() => window.print()}>Print or save as PDF</button></div>
          <article className="bkinv">
            <header className="bkinv__head">
              <img src={logo} alt="Wayabout Bhutan" className="bkinv__logo" />
              <div className="bkinv__company">
                <strong>{settings.legalName || 'Wayabout Bhutan'}</strong>
                <span>{settings.address}</span>
                <span>{settings.email} · {settings.phone}</span>
                {settings.licenceNumber && <span>Tour operator licence {settings.licenceNumber}</span>}
              </div>
            </header>
            <div className="bkinv__meta">
              <div><h1>{t.title || 'Invoice'}</h1><p className="bkmono">No. {b.ref}</p></div>
              <dl>
                <div><dt>Issued</dt><dd>{fmtStamp(b.createdAt)}</dd></div>
                <div><dt>Billed to</dt><dd>{b.passengers[0]?.name}<br />{b.lead.email}</dd></div>
                <div><dt>Status</dt><dd>{b.statusLabel}</dd></div>
              </dl>
            </div>
            <table className="bkinv__table">
              <thead><tr><th>Description</th><th>Amount ({b.currency})</th></tr></thead>
              <tbody>
                <tr><td><strong>{b.journey.title}</strong><br /><small>{fmtDay(b.start)} – {fmtDay(b.end)} · {b.journey.nights} nights · {b.tier.label}</small></td><td /></tr>
                <tr><td>Government Sustainable Development Fee (non-refundable)<br /><small>{b.passengers.map(p => `${p.name} (${CATEGORY[p.category]})`).join(', ')}</small></td><td>{fmtAmount(b.pricing.sdf, b.currency)}</td></tr>
                {b.quote ? <tr><td>Stays, journey, guiding and private transport<br /><small>As quoted by your travel designer</small></td><td>{fmtAmount(b.money.total - b.pricing.sdf, b.currency)}</td></tr> : (
                  <>
                    <tr><td>Accommodation: {b.tier.label}</td><td>{b.pricing.stay == null ? 'On request' : fmtAmount(b.pricing.stay, b.currency)}</td></tr>
                    <tr><td>Journey, guide and private transport</td><td>{b.pricing.base == null ? 'On request' : fmtAmount(b.pricing.base, b.currency)}</td></tr>
                  </>
                )}
                {b.payments.map((p, i) => <tr key={i} className="bkinv__paid"><td>Payment received, {fmtStamp(p.at)} ({p.method})</td><td>− {fmtAmount(p.amount, p.currency)}</td></tr>)}
              </tbody>
              <tfoot>
                <tr><td>Total</td><td>{b.money.total == null ? 'To be confirmed' : fmtAmount(b.money.total, b.currency)}</td></tr>
                <tr><td>Balance</td><td>{b.money.total == null ? '—' : fmtAmount(b.money.balance, b.currency)}</td></tr>
              </tfoot>
            </table>
            {b.money.total != null && b.money.balance > 0 && <p className="bkinv__due">{b.money.paid > 0 ? `Balance of ${fmtAmount(b.money.balance, b.currency)} due by ${fmtDay(b.money.balanceBy)}.` : `Deposit of ${fmtAmount(b.money.deposit, b.currency)} due now; the balance by ${fmtDay(b.money.balanceBy)}.`}</p>}
            {t.terms && <p className="bkinv__terms"><Inline text={t.terms} /></p>}
            {t.thanks && <p className="bkinv__thanks">{t.thanks}</p>}
          </article>
        </section>
      )}
    </main>
  );
}
