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
import Start from './Start.jsx';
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

/* sidebar: the pages used most, then the rest folded away under "More" */
const NAV = [
  ['Guests', [['enquiries', 'Enquiries'], ['bookings', 'Bookings']]],
  ['Website', [['journeys', 'Journeys'], ['hotels', 'Hotels'], ['guides', 'Guides'], ['affiliations', 'Affiliations'], ['content/home', 'Home page'], ['media', 'Photos & videos']]],
  ['Company', [['settings', 'Contact & company'], ['bank', 'Bank details']]]
];
const MORE = [
  ['Emails', [['emails', 'Emails sent'], ['content/emails', 'Email wording'], ['subscribers', 'Newsletter list']]],
  ['Wording', [['footer', 'Footer'], ['content/tour', 'Journey page labels'], ['content/booking', 'Booking pages'], ['places', 'Places on routes']]],
  ['Policies', [['pages/terms', 'Terms of service'], ['pages/privacy', 'Privacy policy'], ['pages/refunds', 'Refund policy']]],
  ['Settings', [['content/site', 'Google title, logo & fees'], ['password', 'Admin password']]]
];

function NavGroups({ groups }) {
  return groups.map(([group, items]) => (
    <div className="adm-nav__group" key={group}>
      <p className="adm-nav__title">{group}</p>
      {items.map(([to, label]) => <NavLink key={to} to={`/admin/${to}`}>{label}</NavLink>)}
    </div>
  ));
}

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

  const inMore = MORE.some(([, items]) => items.some(([to]) => pathname.startsWith(`/admin/${to}`)));
  const logout = async () => { await adminApi.logout().catch(() => {}); setState('out'); };

  return (
    <div className="adm">
      <aside className="adm-side">
        <img src={logo} alt="Wayabout Bhutan" className="adm-side__logo" />
        <nav className="adm-nav" aria-label="Admin sections">
          <div className="adm-nav__group"><NavLink to="/admin" end>Start</NavLink></div>
          <NavGroups groups={NAV} />
          {/* stays open while one of its pages is showing */}
          <details className="adm-nav__more" key={inMore ? 'in' : 'out'} open={inMore || undefined}>
            <summary>More</summary>
            <NavGroups groups={MORE} />
          </details>
        </nav>
        <div className="adm-side__foot">
          <a href="/" target="_blank" rel="noreferrer">View website ↗</a>
          <button type="button" className="adm-link" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main className="adm-main">
        <Routes>
          <Route index element={<Start />} />
          {/* parts of bigger pages that get a page of their own */}
          <Route path="hotels" element={<ContentEditor key="hotels" contentKey="home" part={['hotels']} title="Hotels" intro="The hotels section near the end of the home page. Click a hotel to change it." />} />
          <Route path="guides" element={<ContentEditor key="guides" contentKey="home" part={['about', 'team']} title="Guides" intro="The people shown on the home page. Click a person to change them." />} />
          <Route path="affiliations" element={<ContentEditor key="affiliations" contentKey="home" part={['affiliations']} title="Affiliations" intro="The logos shown just above Contact on the home page. Click a logo to change it." />} />
          <Route path="bank" element={<ContentEditor key="bank" contentKey="booking" part={['bank']} title="Bank details" intro="Shown to guests on the payment page, so they can pay by bank transfer. Please check the numbers twice." />} />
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
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}
