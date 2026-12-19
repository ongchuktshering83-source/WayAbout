/* Bookings made online: set the quote, record payments (which confirms the
   booking, emails Template 2 and opens the guest's document vault), open the
   encrypted passport scans, and delete them once the visa is issued. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminApi, fmtBytes, fmtDateTime } from './api.js';

const STATUS = {
  quote: 'Awaiting quote', payment: 'Awaiting deposit', transfer: 'Transfer reported',
  confirmed: 'Confirmed', paid: 'Paid in full', completed: 'Travelled', cancelled: 'Cancelled'
};
const TONE = { quote: 'new', payment: 'contacted', transfer: 'ember', confirmed: 'quoted', paid: 'booked', completed: 'closed', cancelled: 'closed' };
const CAT = { adult: 'Adult', child: 'Child 6–12', infant: '5 or under' };
const money = (n, cur) => (n == null ? '—' : `${cur} ${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`);
const day = iso => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');

function Detail({ refId, onChanged, onDeleted }) {
  const [b, setB] = useState(null);
  const [err, setErr] = useState('');
  const [quote, setQuote] = useState({ total: '', note: '' });
  const [pay, setPay] = useState({ amount: '', method: 'Bank transfer', reference: '' });
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setB(null); setErr(''); setMsg('');
    adminApi.booking(refId).then(x => {
      setB(x); setQuote({ total: x.quote?.total ?? '', note: x.quote?.note || '' }); setNote(x.adminNote || '');
      setPay(p => ({ ...p, amount: x.money.dueNow ? String(x.money.dueNow) : '' }));
    }).catch(e => setErr(e.message));
  }, [refId]);

  const run = async (fn, done) => {
    setBusy(true); setMsg('');
    try { const x = await fn(); setB(x); onChanged(x); setMsg(done); } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  };
  if (err) return <p className="adm-error adm-detail">{err}</p>;
  if (!b) return <p className="adm-empty adm-detail">Loading…</p>;
  const m = b.money;
  const docsFor = i => b.documents.filter(d => d.passenger === i);

  return (
    <section className="adm-card adm-detail adm-booking">
      <div className="adm-detail__head">
        <h2>{b.ref}</h2>
        <span className={`adm-badge adm-badge--${TONE[b.status]}`}>{STATUS[b.status]}</span>
        {b.tickets && <span className="adm-badge adm-badge--ember">Tickets requested</span>}
      </div>
      <dl className="adm-dl">
        <div><dt>Journey</dt><dd><a href={`/tour/${b.journey.slug}`} target="_blank" rel="noreferrer">{b.journey.title}</a> · {b.tier.label}</dd></div>
        <div><dt>Dates</dt><dd>{day(b.start)} – {day(b.end)} ({b.journey.nights} nights)</dd></div>
        <div><dt>Lead contact</dt><dd><a href={`mailto:${b.lead.email}`}>{b.lead.email}</a> · <a href={`tel:${b.lead.phone.replace(/\s/g, '')}`}>{b.lead.phone}</a></dd></div>
        <div><dt>Passport</dt><dd>{b.nat === 'in' ? 'Indian national (INR)' : 'International (USD)'}</dd></div>
        <div><dt>Gateway</dt><dd>{b.gateway || '—'}</dd></div>
        {b.notes && <div><dt>Guest’s notes</dt><dd className="adm-pre">{b.notes}</dd></div>}
        <div><dt>Booked</dt><dd>{fmtDateTime(b.createdAt)}</dd></div>
      </dl>

      <h3 className="adm-h3">Travellers & documents</h3>
      <p className="adm-note">Documents are encrypted on the server. They open here only, for signed-in admins.</p>
      <table className="adm-table adm-table--compact">
        <thead><tr><th>Name</th><th>Passport no.</th><th>Born</th><th>Documents</th></tr></thead>
        <tbody>
          {b.passengers.map((p, i) => (
            <tr key={i}>
              <td>{p.name}<br /><small>{CAT[p.category]}</small></td>
              <td><code>{p.passport}</code></td>
              <td>{day(p.dob)}</td>
              <td>
                {['passport', 'photo'].map(k => {
                  const d = docsFor(i).find(x => x.kind === k);
                  return d
                    ? <div key={k}><a href={adminApi.documentUrl(b.ref, d.id, true)} target="_blank" rel="noreferrer">{k === 'photo' ? 'Photo' : 'Passport page'}</a> <small>· {fmtBytes(d.size)} · <a href={adminApi.documentUrl(b.ref, d.id)}>download</a></small></div>
                    : <div key={k}><small>{k === 'photo' ? 'Photo' : 'Passport page'}: not yet</small></div>;
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {b.documents.length > 0 && (
        <button type="button" className="adm-btn adm-btn--danger adm-btn--small" disabled={busy} onClick={() => {
          if (window.confirm(`Permanently delete all ${b.documents.length} passport documents for ${b.ref}? Do this once the visas are issued. This cannot be undone.`)) run(() => adminApi.deleteDocuments(b.ref), 'Documents deleted');
        }}>Delete all documents (visa issued)</button>
      )}

      <h3 className="adm-h3">Money</h3>
      <dl className="adm-dl">
        <div><dt>Government SDF</dt><dd>{money(b.pricing.sdf, b.currency)}</dd></div>
        <div><dt>Stay</dt><dd>{b.pricing.stay == null ? 'On request' : money(b.pricing.stay, b.currency)}</dd></div>
        <div><dt>Journey</dt><dd>{b.pricing.base == null ? 'On request' : money(b.pricing.base, b.currency)}</dd></div>
        {b.pricing.rate && <div><dt>Rate used</dt><dd>1 USD = ₹{b.pricing.rate.toFixed(2)}</dd></div>}
        <div><dt>Total</dt><dd><strong>{m.total == null ? 'Needs a quote' : money(m.total, b.currency)}</strong>{b.quote && <small> (quoted)</small>}</dd></div>
        <div><dt>Received</dt><dd>{money(m.paid, b.currency)}</dd></div>
        {m.total != null && <div><dt>Deposit / balance</dt><dd>{money(m.deposit, b.currency)} · balance {money(m.balance, b.currency)} by {day(m.balanceBy)}</dd></div>}
      </dl>

      <div className="adm-grid">
        <label className="adm-field">Quoted total ({b.currency})
          <small>Including the SDF. Setting it on a booking awaiting a quote emails the guest that it is ready to pay.</small>
          <input type="number" min="0" step="0.01" value={quote.total} onChange={e => setQuote(q => ({ ...q, total: e.target.value }))} />
        </label>
        <label className="adm-field">Note for the guest
          <small>Shown with their summary</small>
          <input value={quote.note} onChange={e => setQuote(q => ({ ...q, note: e.target.value }))} />
        </label>
      </div>
      <div className="adm-actions"><button type="button" className="adm-btn" disabled={busy} onClick={() => run(() => adminApi.updateBooking(b.ref, { quoteTotal: quote.total, quoteNote: quote.note }), 'Quote saved')}>Save quote</button></div>

      <h3 className="adm-h3">Record a payment</h3>
      {b.transferReports.length > 0 && (
        <ul className="adm-reports">
          {b.transferReports.map((r, i) => <li key={i}>Guest reported a transfer on {fmtDateTime(r.at)}{r.amount ? ` · ${money(r.amount, b.currency)}` : ''}{r.reference ? ` · ref ${r.reference}` : ''}</li>)}
        </ul>
      )}
      <p className="adm-note">When the money is in your account, record it here. The first payment confirms the booking, emails the guest Template 2 and opens their document vault.</p>
      <div className="adm-grid adm-grid--3">
        <label className="adm-field">Amount received ({b.currency})<input type="number" min="0" step="0.01" value={pay.amount} onChange={e => setPay(p => ({ ...p, amount: e.target.value }))} /></label>
        <label className="adm-field">Method
          <select value={pay.method} onChange={e => setPay(p => ({ ...p, method: e.target.value }))}>{['Bank transfer', 'Card', 'Cash', 'Other'].map(x => <option key={x}>{x}</option>)}</select>
        </label>
        <label className="adm-field">Bank reference<input value={pay.reference} onChange={e => setPay(p => ({ ...p, reference: e.target.value }))} /></label>
      </div>
      <div className="adm-actions"><button type="button" className="adm-btn adm-btn--primary" disabled={busy || !pay.amount} onClick={() => run(() => adminApi.addPayment(b.ref, pay), 'Payment recorded')}>Record payment</button></div>
      {b.payments.length > 0 && (
        <table className="adm-table adm-table--compact">
          <thead><tr><th>Received</th><th>Amount</th><th>Method</th><th>Reference</th></tr></thead>
          <tbody>{b.payments.map(p => <tr key={p.id}><td>{fmtDateTime(p.at)}</td><td>{money(p.amount, p.currency)}</td><td>{p.method}</td><td>{p.reference || '—'}</td></tr>)}</tbody>
        </table>
      )}

      <h3 className="adm-h3">Status & notes</h3>
      <div className="adm-grid">
        <label className="adm-field">Status
          <select value={b.status} disabled={busy} onChange={e => run(() => adminApi.updateBooking(b.ref, { status: e.target.value }), 'Status saved')}>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="adm-field adm-field--wide">Internal notes <small>Only visible to the team</small>
          <textarea rows={3} value={note} onChange={e => setNote(e.target.value)} />
        </label>
      </div>
      <div className="adm-actions">
        <button type="button" className="adm-btn" disabled={busy} onClick={() => run(() => adminApi.updateBooking(b.ref, { adminNote: note }), 'Notes saved')}>Save notes</button>
        <span className="adm-msg" role="status">{msg}</span>
        <button type="button" className="adm-btn adm-btn--danger" onClick={async () => {
          if (!window.confirm(`Permanently delete booking ${b.ref} and all its documents? This cannot be undone.`)) return;
          try { await adminApi.deleteBooking(b.ref); onDeleted(b.ref); } catch (e) { setMsg(e.message); }
        }}>Delete booking</button>
      </div>

      <details className="adm-history">
        <summary>History ({b.history.length})</summary>
        <ul>{b.history.slice().reverse().map((h, i) => <li key={i}><small>{fmtDateTime(h.at)}</small> {h.text}</li>)}</ul>
      </details>
    </section>
  );
}

export default function Bookings() {
  const { ref } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('open');
  const load = () => adminApi.bookings().then(setList).catch(e => setError(e.message));
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => (list || []).filter(b => {
    if (tab === 'open' && ['completed', 'cancelled'].includes(b.status)) return false;
    if (tab === 'action' && !(['quote', 'transfer'].includes(b.status) || (b.money.paid > 0 && b.documents >= b.needed))) return false;
    const s = `${b.ref} ${b.leadName} ${b.lead.email} ${b.journey.title}`.toLowerCase();
    return s.includes(q.trim().toLowerCase());
  }), [list, q, tab]);

  return (
    <div className="adm-bookings">
      <header className="adm-head">
        <h1>Bookings</h1>
        <p>Bookings made on the website. Set a quote when prices are “on request”, record payments as they arrive, and open passport documents for visa applications.</p>
      </header>
      {error && <p className="adm-error">{error}</p>}
      <div className="adm-toolbar">
        <div className="adm-tabs" role="tablist">
          {[['open', 'Open'], ['action', 'Needs action'], ['all', 'All']].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        <input className="adm-search" type="search" placeholder="Search reference, name, email, journey" value={q} onChange={e => setQ(e.target.value)} aria-label="Search bookings" />
      </div>
      {list && !list.length && <p className="adm-empty">No bookings yet. They appear here when a guest completes checkout from a journey page.</p>}
      {list && list.length > 0 && (
        <div className="adm-split">
          <div className="adm-card adm-tablewrap">
            <table className="adm-table">
              <thead><tr><th>Reference</th><th>Guest</th><th>Journey</th><th>Status</th></tr></thead>
              <tbody>
                {shown.map(b => (
                  <tr key={b.ref} className={b.ref === ref ? 'is-on' : ''} onClick={() => navigate(`/admin/bookings/${b.ref}`)}>
                    <td><Link to={`/admin/bookings/${b.ref}`}>{b.ref}</Link><br /><small>{day(b.start)}</small></td>
                    <td>{b.leadName}<br /><small>{b.travellers} {b.travellers === 1 ? 'traveller' : 'travellers'}</small></td>
                    <td>{b.journey.title}<br /><small>{b.money.total == null ? 'needs a quote' : `${money(b.money.paid, b.currency)} of ${money(b.money.total, b.currency)}`}{b.money.paid > 0 && ` · docs ${b.documents}/${b.needed}`}</small></td>
                    <td><span className={`adm-badge adm-badge--${TONE[b.status]}`}>{STATUS[b.status]}</span>{b.tickets && <span className="adm-badge adm-badge--ember">tickets</span>}</td>
                  </tr>
                ))}
                {!shown.length && <tr><td colSpan={4} className="adm-empty">Nothing here.</td></tr>}
              </tbody>
            </table>
          </div>
          {ref ? <Detail refId={ref} onChanged={() => load()} onDeleted={() => { navigate('/admin/bookings'); load(); }} />
            : <p className="adm-empty adm-detail">Select a booking to see its details.</p>}
        </div>
      )}
    </div>
  );
}
