import { useEffect, useMemo, useState } from 'react';
import { adminApi, fmtDateTime } from './api.js';

const STATUSES = ['new', 'contacted', 'quoted', 'booked', 'closed'];

function Detail({ e, onSaved, onDeleted }) {
  const [status, setStatus] = useState(e.status || 'new');
  const [notes, setNotes] = useState(e.notes || '');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  // reset only when a different enquiry is opened, not when this one is saved
  useEffect(() => { setStatus(e.status || 'new'); setNotes(e.notes || ''); setMsg(''); }, [e.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setBusy(true);
    try { onSaved(await adminApi.updateEnquiry(e.id, { status, notes })); setMsg('Saved'); } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm(`Permanently delete the enquiry from ${e.name} (${e.email})? This cannot be undone.`)) return;
    try { await adminApi.deleteEnquiry(e.id); onDeleted(e.id); } catch (err) { setMsg(err.message); }
  };

  const rows = [
    ['Email', <a href={`mailto:${e.email}`}>{e.email}</a>],
    ['Phone', e.phone ? <a href={`tel:${e.phone.replace(/\s/g, '')}`}>{e.phone}</a> : '—'],
    ['Citizenship', e.citizenship === 'in' ? 'Indian national' : 'International passport'],
    ['Journey', e.journey || 'Fully bespoke'],
    ['Travel date', e.date || '—'],
    ['Duration', e.duration],
    ['Travelling as', e.group],
    ['Entry gateway', e.gateway],
    ['Flight tickets', e.tickets ? 'Yes, please arrange Drukair / Bhutan Airlines tickets' : 'No'],
    ['Pace', e.pace],
    ['Regions', (e.regions || []).join(', ') || '—'],
    ['Hospitality tier', e.tier],
    ['Add-ons', (e.addons || []).join(', ') || '—'],
    ['Received', fmtDateTime(e.createdAt)]
  ];

  return (
    <section className="adm-card adm-detail">
      <div className="adm-detail__head">
        <h2>{e.name}</h2>
        {e.tickets && <span className="adm-badge adm-badge--ember">Tickets requested</span>}
      </div>
      <dl className="adm-dl">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <label className="adm-field">Status
        <select value={status} onChange={ev => setStatus(ev.target.value)}>{STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select>
      </label>
      <label className="adm-field">Internal notes <small>Only visible to the team</small>
        <textarea rows={4} value={notes} onChange={ev => setNotes(ev.target.value)} />
      </label>
      <div className="adm-actions">
        <button type="button" className="adm-btn adm-btn--primary" onClick={save} disabled={busy}>Save</button>
        <span className="adm-msg">{msg}</span>
        <button type="button" className="adm-btn adm-btn--danger" onClick={remove}>Delete enquiry</button>
      </div>
    </section>
  );
}

export default function Enquiries() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => { adminApi.enquiries().then(setList).catch(err => setError(err.message)); }, []);

  const counts = useMemo(() => {
    const c = { all: list?.length || 0 };
    STATUSES.forEach(s => { c[s] = (list || []).filter(e => (e.status || 'new') === s).length; });
    return c;
  }, [list]);

  const shown = useMemo(() => (list || []).filter(e => {
    if (filter !== 'all' && (e.status || 'new') !== filter) return false;
    const t = q.trim().toLowerCase();
    return !t || [e.name, e.email, e.journey, e.phone].some(v => (v || '').toLowerCase().includes(t));
  }), [list, filter, q]);

  const current = list?.find(e => e.id === selected);

  return (
    <div>
      <header className="adm-head">
        <h1>Enquiries</h1>
        <p>Trip planner submissions. Delete an enquiry when someone asks for their data to be removed.</p>
      </header>
      {error && <p className="adm-error">{error}</p>}
      <div className="adm-toolbar">
        <div className="adm-tabs" role="tablist">
          {['all', ...STATUSES].map(s => (
            <button key={s} type="button" role="tab" aria-selected={filter === s} className={filter === s ? 'is-on' : ''} onClick={() => setFilter(s)}>
              {s} <span>{counts[s]}</span>
            </button>
          ))}
        </div>
        <input className="adm-search" type="search" placeholder="Search name, email, journey" value={q} onChange={e => setQ(e.target.value)} aria-label="Search enquiries" />
      </div>

      {list && !list.length && <p className="adm-empty">No enquiries yet. They appear here when someone sends the trip planner.</p>}
      {list && list.length > 0 && (
        <div className="adm-split">
          <div className="adm-card adm-tablewrap">
            <table className="adm-table">
              <thead><tr><th>Received</th><th>Name</th><th>Journey</th><th>Status</th></tr></thead>
              <tbody>
                {shown.map(e => (
                  <tr key={e.id} className={e.id === selected ? 'is-on' : ''} onClick={() => setSelected(e.id)} tabIndex={0}
                    onKeyDown={ev => { if (ev.key === 'Enter') setSelected(e.id); }}>
                    <td>{fmtDateTime(e.createdAt)}</td>
                    <td><strong>{e.name}</strong><br /><small>{e.email}</small></td>
                    <td>{e.journey || 'Fully bespoke'}{e.tickets && <span className="adm-badge adm-badge--ember">tickets</span>}</td>
                    <td><span className={`adm-badge adm-badge--${e.status || 'new'}`}>{e.status || 'new'}</span></td>
                  </tr>
                ))}
                {!shown.length && <tr><td colSpan={4} className="adm-empty">Nothing matches.</td></tr>}
              </tbody>
            </table>
          </div>
          {current
            ? <Detail e={current}
                onSaved={u => setList(l => l.map(x => (x.id === u.id ? u : x)))}
                onDeleted={id => { setList(l => l.filter(x => x.id !== id)); setSelected(null); }} />
            : <p className="adm-empty adm-detail">Select an enquiry to see its details.</p>}
        </div>
      )}
    </div>
  );
}
