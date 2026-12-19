/* Outbox: every email the website has sent, or kept because sending is not
   set up yet. Lets the team check what guests received. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, fmtDateTime } from './api.js';

const KIND = { team: 'Team alert', planner: 'Planner received', message: 'Message received', booking: 'Booking received', quoted: 'Quote ready', confirmed: 'Confirmed (Template 2)', code: 'Sign-in code' };
const STATE = { sent: ['Sent', 'booked'], outbox: ['Kept, not sent', 'new'], failed: ['Failed', 'ember'] };

export default function Emails() {
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');
  const load = () => adminApi.emails().then(setData).catch(e => setError(e.message));
  useEffect(() => { load(); }, []);

  return (
    <div>
      <header className="adm-head adm-head--row">
        <div>
          <h1>Emails</h1>
          <p>Every email the website sends to guests and to the team. Change the wording under <Link to="/admin/content/emails">Email templates</Link>.</p>
        </div>
        {data?.emails.length > 0 && <button type="button" className="adm-btn" onClick={async () => { if (window.confirm('Clear the outbox list? The emails themselves are not affected.')) { await adminApi.clearEmails(); load(); } }}>Clear list</button>}
      </header>
      {error && <p className="adm-error">{error}</p>}
      {data && !data.smtp && (
        <p className="adm-callout">
          <strong>Sending is not set up yet, so nothing leaves this computer.</strong> Emails are kept here instead. To send them for real, add your mail server to <code>server/.env</code>
          (<code>SMTP_HOST</code>, <code>SMTP_PORT</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code>, <code>MAIL_FROM</code>) and restart the server.
        </p>
      )}
      {data && !data.vault && <p className="adm-callout adm-callout--warn"><strong>Online booking is switched off:</strong> <code>VAULT_KEY</code> is missing from <code>server/.env</code>.</p>}
      {data && !data.emails.length && <p className="adm-empty">No emails yet.</p>}
      {data && data.emails.length > 0 && (
        <div className="adm-card adm-tablewrap">
          <table className="adm-table">
            <thead><tr><th>When</th><th>To</th><th>Subject</th><th>Type</th><th>State</th></tr></thead>
            <tbody>
              {data.emails.map(e => (
                <FragmentRow key={e.id} e={e} open={open === e.id} toggle={() => setOpen(open === e.id ? null : e.id)} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function FragmentRow({ e, open, toggle }) {
  const [label, tone] = STATE[e.delivered] || STATE.outbox;
  return (
    <>
      <tr onClick={toggle} className={open ? 'is-on' : ''} style={{ cursor: 'pointer' }}>
        <td><small>{fmtDateTime(e.at)}</small></td>
        <td>{e.to}</td>
        <td>{e.subject}</td>
        <td><small>{KIND[e.kind] || e.kind}</small></td>
        <td><span className={`adm-badge adm-badge--${tone}`}>{label}</span></td>
      </tr>
      {open && (
        <tr className="adm-mailrow"><td colSpan={5}>
          {e.error && <p className="adm-error">{e.error}</p>}
          <pre className="adm-mail">{e.text}</pre>
        </td></tr>
      )}
    </>
  );
}
