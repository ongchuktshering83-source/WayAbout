import { useEffect, useState } from 'react';
import { adminApi } from './api.js';

const FIELDS = [
  ['Company', [
    ['legalName', 'Registered company name', 'Shown in the footer and on every policy page'],
    ['licenceNumber', 'Tour operator licence number', 'Issued by the Department of Tourism'],
    ['registrationNumber', 'GST number', 'Shown as "GST No." in the footer and on policy pages. Optional'],
    ['address', 'Business address'],
    ['mapUrl', 'Google Maps link', 'Opens when a visitor clicks “Open in Maps”. In Google Maps, find your office, press Share, then Copy link'],
    ['email', 'Contact email'],
    ['phone', 'Phone / WhatsApp', 'International format. For more than one number put " / " between them, e.g. +975 17791313 / +975 17112601']
  ]],
  ['Policies', [
    ['privacyEmail', 'Privacy contact email', 'Where data and deletion requests go. For more than one, separate them with commas. Leave empty to use the contact email'],
    ['governingLaw', 'Governing law and courts', 'Completes "These terms are governed by …", e.g. the laws and courts of the Kingdom of Bhutan'],
    ['retention', 'How long enquiries are kept', 'e.g. 24 months after our last contact with you'],
    ['companyCancellation', 'If Wayabout Bhutan cancels a journey', 'Shown on the refund policy. Start a line with "- " for a bullet point, and put **two stars** around words for bold', 'textarea'],
    ['refundTiming', 'How quickly refunds are paid', 'e.g. Refunds are paid within 14 days of your cancellation'],
    ['policiesUpdated', 'Policies last updated', 'YYYY-MM-DD, shown at the top of each policy page']
  ]]
];

export default function Settings() {
  const [s, setS] = useState(null);
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { adminApi.settings().then(setS).catch(err => setMsg(err.message)); }, []);
  if (!s) return <p className="adm-empty">{msg || 'Loading…'}</p>;

  const set = (k, v) => setS(x => ({ ...x, [k]: v }));
  const rows = s.refundSchedule || [];
  const setRow = (i, k, v) => set('refundSchedule', rows.map((r, n) => (n === i ? { ...r, [k]: v } : r)));

  const save = async e => {
    e.preventDefault();
    setBusy(true); setMsg(''); setErrors({});
    try { setS(await adminApi.saveSettings(s)); setMsg('Saved. The website shows the new details on its next page load.'); } catch (err) { setErrors(err.fields || {}); setMsg(err.message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save}>
      <header className="adm-head">
        <h1>Company settings</h1>
        <p>Details shown in the website footer and policy pages. Anything left empty appears on the site as a highlighted “to be confirmed” marker.</p>
      </header>
      {FIELDS.map(([group, fields]) => (
        <section className="adm-card adm-form" key={group}>
          <h2>{group}</h2>
          {fields.map(([k, label, hint, type]) => (
            <label className={`adm-field${errors[k] ? ' is-invalid' : ''}`} key={k}>
              {label}
              {hint && <small>{hint}</small>}
              {type === 'textarea'
                ? <textarea rows={3} value={s[k] || ''} onChange={e => set(k, e.target.value)} />
                : <input value={s[k] || ''} onChange={e => set(k, e.target.value)} />}
              {errors[k] && <span className="adm-error">{errors[k]}</span>}
            </label>
          ))}
          {group === 'Policies' && (
            <div className="adm-field">
              Cancellation schedule
              <small>Refund of the amount paid (excluding the SDF) by how much notice the traveller gives</small>
              <table className="adm-table adm-table--edit">
                <thead><tr><th>Notice before arrival</th><th>Refund</th><th aria-label="Remove" /></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td><input value={r.period} placeholder="e.g. More than 60 days" onChange={e => setRow(i, 'period', e.target.value)} aria-label="Notice before arrival" /></td>
                      <td><input value={r.refund} placeholder="e.g. 80% of the amount paid" onChange={e => setRow(i, 'refund', e.target.value)} aria-label="Refund" /></td>
                      <td><button type="button" className="adm-link adm-link--danger" onClick={() => set('refundSchedule', rows.filter((_, n) => n !== i))}>Remove</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" className="adm-btn" onClick={() => set('refundSchedule', [...rows, { period: '', refund: '' }])}>Add a row</button>
            </div>
          )}
        </section>
      ))}
      <div className="adm-actions adm-sticky">
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
        <span className="adm-msg">{msg}</span>
      </div>
    </form>
  );
}
