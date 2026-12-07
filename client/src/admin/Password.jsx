/* Change the admin password. */
import { useState } from 'react';
import { adminApi } from './api.js';

export default function Password() {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const set = e => setF(x => ({ ...x, [e.target.name]: e.target.value }));

  const save = async e => {
    e.preventDefault();
    setMsg(''); setErrors({});
    if (f.next !== f.again) { setErrors({ again: 'This does not match the new password' }); return; }
    setBusy(true);
    try {
      await adminApi.changePassword(f.current, f.next);
      setF({ current: '', next: '', again: '' });
      setMsg('Password changed. Use the new one next time you sign in. Anyone else signed in has been signed out.');
    } catch (err) { setErrors(err.fields || {}); setMsg(err.message); } finally { setBusy(false); }
  };

  const field = (name, label, hint, ac) => (
    <label className={`adm-field${errors[name] ? ' is-invalid' : ''}`}>
      {label}{hint && <small>{hint}</small>}
      <input type={show ? 'text' : 'password'} name={name} autoComplete={ac} value={f[name]} onChange={set} required spellCheck={false} autoCapitalize="off" />
      {errors[name] && <span className="adm-error">{errors[name]}</span>}
    </label>
  );

  return (
    <form onSubmit={save}>
      <header className="adm-head">
        <h1>Admin password</h1>
        <p>The one password used to sign in to this admin area.</p>
      </header>
      <section className="adm-card adm-form adm-narrow">
        {field('current', 'Current password', '', 'current-password')}
        {field('next', 'New password', 'At least 12 characters. A few unrelated words make a strong, memorable password.', 'new-password')}
        {field('again', 'Confirm new password', '', 'new-password')}
        <label className="adm-switch adm-field"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /><span>Show passwords</span></label>
        <p className="adm-note adm-note--after">Forgot it? Delete the file <code>server/data/admin.json</code> and restart the server: the password from <code>server/.env</code> works again.</p>
      </section>
      <div className="adm-actions">
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
        <span className="adm-msg">{msg}</span>
      </div>
    </form>
  );
}
