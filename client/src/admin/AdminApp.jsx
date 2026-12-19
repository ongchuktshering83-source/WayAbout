/* =========================================================
   Admin area: /admin
   Sign in with the shared password (server/.env), then manage
   enquiries, subscribers, journeys and company settings.
   ========================================================= */
import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { adminApi, setSignedOutHandler } from './api.js';
import Enquiries from './Enquiries.jsx';
import Bookings from './Bookings.jsx';
import Emails from './Emails.jsx';
import Subscribers from './Subscribers.jsx';
import Settings from './Settings.jsx';
import { JourneyEditor, JourneyList } from './Journeys.jsx';
import { FooterEditor, PageEditor } from './Pages.jsx';
import ContentEditor from './Content.jsx';
import MediaLibrary from './Media.jsx';
import Places from './Places.jsx';
import Password from './Password.jsx';
import './admin.css';

const CONTENT_KEYS = ['home', 'tour', 'site', 'booking', 'emails'];
function ContentRoute() {
  const { key } = useParams();
  return CONTENT_KEYS.includes(key) ? <ContentEditor key={key} contentKey={key} /> : <Navigate to="/admin" replace />;
}

/* the logo chosen under Site title & settings */
function useLogo() {
  const [logo, setLogo] = useState('/assets/img/logo.png');
  useEffect(() => { fetch('/api/content/site').then(r => r.json()).then(s => { if (s?.logos?.main) setLogo(s.logos.main); }).catch(() => {}); }, []);
  return logo;
}

function Login({ onDone }) {
  const logo = useLogo();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    // copied passwords often bring a stray space or line break with them
    try { await adminApi.login(password.trim()); onDone(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <div className="adm-login">
      <form className="adm-card adm-login__card" onSubmit={submit}>
        <img src={logo} alt="Wayabout Bhutan" className="adm-login__logo" />
        <h1>Admin sign in</h1>
        <div className="adm-field">
          <label htmlFor="admPassword">Password</label>
          <div className="adm-pw">
            <input id="admPassword" type={show ? 'text' : 'password'} autoComplete="current-password" spellCheck={false} autoCapitalize="off"
              value={password} onChange={e => setPassword(e.target.value)} autoFocus required />
            <button type="button" className="adm-pw__toggle" onClick={() => setShow(v => !v)} aria-pressed={show} aria-controls="admPassword">
              {show ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>
        {error && <p className="adm-error" role="alert">{error}</p>}
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

/* sidebar: one group per part of the business */
const NAV = [
  ['Inbox', [['enquiries', 'Enquiries'], ['bookings', 'Bookings'], ['emails', 'Emails sent'], ['subscribers', 'Newsletter subscribers']]],
  ['Journeys', [['journeys', 'All journeys'], ['journeys/new', 'Add a journey', true], ['places', 'Places']]],
  ['Website', [['content/home', 'Home page'], ['content/tour', 'Journey page text'], ['content/booking', 'Booking pages'], ['content/emails', 'Email templates'], ['footer', 'Footer'], ['media', 'Photos & videos'], ['content/site', 'Site title & settings']]],
  ['Policy pages', [['pages/terms', 'Terms of service'], ['pages/privacy', 'Privacy policy'], ['pages/refunds', 'Refund policy']]],
  ['Company', [['settings', 'Company details'], ['password', 'Admin password']]]
];

export default function AdminApp() {
  const [state, setState] = useState('checking');   // checking | out | in
  const { pathname } = useLocation();
  const logo = useLogo();

  useEffect(() => {
    // the public site's loader classes do not apply here
    const prev = document.body.className;
    document.body.className = 'admin-body';
    document.title = 'Admin | Wayabout Bhutan';
    setSignedOutHandler(() => setState('out'));
    adminApi.me().then(r => setState(r.signedIn ? 'in' : 'out')).catch(() => setState('out'));
    return () => { document.body.className = prev; };
  }, []);

  if (state === 'checking') return null;
  if (state === 'out') return <Login onDone={() => setState('in')} />;

  const logout = async () => { await adminApi.logout().catch(() => {}); setState('out'); };

  return (
    <div className="adm">
      <aside className="adm-side">
        <img src={logo} alt="Wayabout Bhutan" className="adm-side__logo" />
        <nav className="adm-nav" aria-label="Admin sections">
          {NAV.map(([group, items]) => (
            <div className="adm-nav__group" key={group}>
              <p className="adm-nav__title">{group}</p>
              {items.map(([to, label, end]) => (
                // 'All journeys' stays lit while editing one, but not on 'Add a journey'
                <NavLink key={to} to={`/admin/${to}`} end={!!end}
                  className={({ isActive }) => (isActive && !(to === 'journeys' && pathname.endsWith('/new')) ? 'active' : '')}>{label}</NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="adm-side__foot">
          <a href="/" target="_blank" rel="noreferrer">View website ↗</a>
          <button type="button" className="adm-link" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main className="adm-main">
        <Routes>
          <Route index element={<Navigate to="enquiries" replace />} />
          <Route path="enquiries" element={<Enquiries />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="bookings/:ref" element={<Bookings />} />
          <Route path="emails" element={<Emails />} />
          <Route path="subscribers" element={<Subscribers />} />
          <Route path="journeys" element={<JourneyList />} />
          <Route path="journeys/new" element={<JourneyEditor />} />
          <Route path="journeys/:slug" element={<JourneyEditor />} />
          <Route path="pages/:key" element={<PageEditor />} />
          <Route path="footer" element={<FooterEditor />} />
          <Route path="settings" element={<Settings />} />
          <Route path="content/:key" element={<ContentRoute />} />
          <Route path="media" element={<MediaLibrary />} />
          <Route path="places" element={<Places />} />
          <Route path="password" element={<Password />} />
          <Route path="*" element={<Navigate to="enquiries" replace />} />
        </Routes>
      </main>
    </div>
  );
}
