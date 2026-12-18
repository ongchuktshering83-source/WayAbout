/* Places: the stops a journey's days can be tagged with. They build the
   "On the route" list on each journey page. */
import { useEffect, useState } from 'react';
import { adminApi } from './api.js';

const toKey = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export default function Places() {
  const [rows, setRows] = useState(null);
  const [used, setUsed] = useState({});
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([adminApi.places(), adminApi.journeys()]).then(([places, journeys]) => {
      setRows(Object.entries(places).map(([key, p]) => ({ key, name: p.name, lat: p.lat ?? '', lng: p.lng ?? '', region: p.region || '', isNew: false })));
      const u = {};
      journeys.forEach(j => [j.start, ...j.days.map(d => d[2])].filter(Boolean).forEach(k => { (u[k] = u[k] || new Set()).add(j.title); }));
      setUsed(Object.fromEntries(Object.entries(u).map(([k, s]) => [k, [...s]])));
    }).catch(err => setMsg(err.message));
  }, []);

  if (!rows) return <p className="adm-empty">{msg || 'Loading…'}</p>;
  const set = (i, k, v) => setRows(r => r.map((x, n) => (n === i ? { ...x, [k]: v, ...(k === 'name' && x.isNew ? { key: toKey(v) } : {}) } : x)));

  const save = async e => {
    e.preventDefault();
    setBusy(true); setMsg(''); setErrors({});
    try {
      const out = await adminApi.savePlaces(rows.map(({ key, name, lat, lng, region }) => ({ key, name, lat, lng, region })));
      setRows(Object.entries(out).map(([key, p]) => ({ key, name: p.name, lat: p.lat ?? '', lng: p.lng ?? '', region: p.region || '', isNew: false })));
      setMsg('Saved. Journeys can now use these places.');
    } catch (err) { setErrors(err.fields || {}); setMsg(err.fields?.places || err.message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save}>
      <header className="adm-head">
        <h1>Places</h1>
        <p>The stops you can pick for each day of a journey. They make the route list on journey pages. A place used by a journey cannot be removed until that journey stops using it.</p>
      </header>
      <section className="adm-card adm-form">
        <table className="adm-table adm-table--edit">
          <thead><tr><th>Name on the website</th><th>Short name</th><th>Latitude</th><th>Longitude</th><th>Region</th><th>Used by</th><th aria-label="Remove" /></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={errors[`row${i}`] ? 'is-invalid' : undefined}>
                <td><input value={r.name} onChange={e => set(i, 'name', e.target.value)} aria-label="Name" placeholder="e.g. Punakha" />
                  {errors[`row${i}`] && <span className="adm-error">{errors[`row${i}`]}</span>}</td>
                <td><input value={r.key} onChange={e => set(i, 'key', e.target.value)} aria-label="Short name" disabled={!r.isNew} title={r.isNew ? '' : 'Fixed once saved, because journeys refer to it'} /></td>
                <td><input type="number" step="any" value={r.lat} onChange={e => set(i, 'lat', e.target.value)} aria-label="Latitude" placeholder="optional" /></td>
                <td><input type="number" step="any" value={r.lng} onChange={e => set(i, 'lng', e.target.value)} aria-label="Longitude" placeholder="optional" /></td>
                <td>
                  <select value={r.region} onChange={e => set(i, 'region', e.target.value)} aria-label="Region">
                    <option value="">Not set</option>
                    <option value="west">Western</option>
                    <option value="central">Central</option>
                    <option value="east">Eastern</option>
                    <option value="south">Southern</option>
                  </select>
                </td>
                <td><small>{used[r.key] ? used[r.key].join(', ') : '—'}</small></td>
                <td><button type="button" className="adm-link adm-link--danger" disabled={!!used[r.key]} title={used[r.key] ? 'Used by a journey' : ''} onClick={() => setRows(rs => rs.filter((_, n) => n !== i))}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="adm-btn" onClick={() => setRows(r => [...r, { key: '', name: '', lat: '', lng: '', region: '', isNew: true }])}>Add a place</button>
        <p className="adm-note adm-note--after">Latitude and longitude are optional; you can copy them from Google Maps (right-click a spot). The region lets the trip planner tick the right regions when a visitor arrives from a journey.</p>
      </section>
      <div className="adm-actions adm-sticky">
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save places'}</button>
        <span className="adm-msg">{msg}</span>
      </div>
    </form>
  );
}
