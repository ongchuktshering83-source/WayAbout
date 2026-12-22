import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useData } from '../site/DataContext.jsx';
import { api } from '../lib/api.js';
import SiteLink from './SiteLink.jsx';
import Tbc from './Tbc.jsx';
import { inline, mail, tel } from './RichText.jsx';
import { mapLink } from '../lib/util.js';

function Letters({ f, s }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault();
    setError('');
    try {
      await api.subscribe(email);
      setSent(true);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form className={`letters${sent ? ' is-sent' : ''}`} onSubmit={submit}>
      <label htmlFor="lettersEmail">{f.newsletterTitle || 'Letters from the valleys'}</label>
      <div className="letters__row">
        <input type="email" id="lettersEmail" placeholder="your email" required value={email} onChange={e => setEmail(e.target.value)} />
        <button className="pill pill--solid-light" type="submit">Subscribe</button>
      </div>
      <p className="letters__ok">{f.newsletterThanks || 'Thank you. The first letter is on its way.'}</p>
      {error && <p className="letters__err" role="alert">{error}</p>}
      {f.newsletterNote && <p className="consent">{inline(f.newsletterNote, s)}</p>}
    </form>
  );
}

/* Credits for the credited photos shown on the current page (Department of
   Tourism photos must name the source and photographer). Read from the page
   itself, so any photo, wherever it is placed, gets its credit. */
function PhotoCredits({ credits, site }) {
  const { pathname } = useLocation();
  const [used, setUsed] = useState([]);
  useEffect(() => {
    const collect = () => {
      const seen = new Map();
      document.querySelectorAll('main img, main video[poster]').forEach(el => {
        const src = el.getAttribute(el.tagName === 'VIDEO' ? 'poster' : 'src');
        if (src && credits[src] && !seen.has(src)) seen.set(src, credits[src]);
      });
      const byCredit = new Map();
      seen.forEach((credit, src) => {
        const label = (src.split('/').pop() || '').replace(/\.[a-z]+$/i, '').replace(/-/g, ' ');
        byCredit.set(credit, [...(byCredit.get(credit) || []), label]);
      });
      setUsed([...byCredit].map(([credit, photos]) => ({ credit, photos })));
    };
    collect();
    const t = setTimeout(collect, 1200);   // pages finish building after the loader
    return () => clearTimeout(t);
  }, [pathname, credits]);
  const c = site.credits || {};
  if (!used.length) return null;
  return (
    <div className="footer__credits">
      <p className="footer__credits-title">{c.title || 'Photo credits'}</p>
      {c.notice && <p>{c.notice}</p>}
      <ul>
        {used.map(u => <li key={u.credit}><span>{u.photos.join(', ')}</span> · {u.credit}</li>)}
      </ul>
    </div>
  );
}

export default function Footer() {
  const { journeys, settings: s, footer: f = {}, site = {}, credits = {}, home = {} } = useData();
  const columns = Array.isArray(f.columns) ? f.columns : [];
  return (
    <footer className="footer" data-theme="dark">
      <div className="footer__top">
        <div className="footer__brand">
          <img src={site.logos?.main || '/assets/img/logo.png'} alt="Wayabout Bhutan" className="footer__logo" />
          {f.tagline && <p className="footer__tag">{f.tagline}</p>}
        </div>
        <Letters f={f} s={s} />
      </div>
      {/* one grid column per footer column set up in the admin, plus Visit; the journeys list gets a little more room */}
      <div className="footer__cols" style={{ '--cols': [...columns.map(c => (c.type === 'journeys' ? '1.3fr' : '1fr')), '1fr'].join(' ') }}>
        {columns.map((col, i) => (
          <div key={i}>
            <h4>{col.title}</h4>
            {col.type === 'journeys'
              ? <div id="footerJourneys">{journeys.map(j => <SiteLink key={j.slug} to={`/tour/${j.slug}`} label={j.title}>{j.title}</SiteLink>)}</div>
              : (col.links || []).map((l, n) => (/^(https?:|mailto:|tel:)/i.test(l.to)
                ? <a key={n} href={l.to} {...(/^https?:/i.test(l.to) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{l.label}</a>
                : <SiteLink key={n} to={l.to} label={l.label}>{l.label}</SiteLink>))}
          </div>
        ))}
        <div>
          <h4>{f.visitTitle || 'Visit'}</h4>
          <p>
            <Tbc value={s.legalName} label="registered company name" /><br />
            <Tbc value={s.address} label="business address" />
          </p>
          {s.address && <a className="footer__map" href={mapLink(s)} target="_blank" rel="noopener noreferrer">{home.contact?.labels?.map || 'Open in Maps'} ↗</a>}
          <p className="footer__biz">
            Licence <Tbc value={s.licenceNumber} label="tour operator licence" /><br />
            {s.registrationNumber && <>GST No. {s.registrationNumber}<br /></>}
            <Tbc value={s.email} label="email">{mail}</Tbc><br />
            <Tbc value={s.phone} label="phone">{tel}</Tbc>
          </p>
          <SiteLink to="/#plan" label="Plan your journey" className="footer__cta">{f.ctaLabel || 'Start an enquiry'} <span className="arrow">↗</span></SiteLink>
        </div>
      </div>
      <PhotoCredits credits={credits} site={site} />
      <div className="footer__bottom">
        <span>© {new Date().getFullYear()} {f.copyright || 'Wayabout Bhutan'}</span>
        {f.greeting && <span className="footer__greet">{f.greeting}</span>}
        <span className="footer__legal">
          <SiteLink to="/terms" label="Terms of service">Terms</SiteLink>
          <SiteLink to="/privacy" label="Privacy policy">Privacy</SiteLink>
          <SiteLink to="/refunds" label="Cancellation & refunds">Refunds</SiteLink>
        </span>
      </div>
      <p className="footer__mega" aria-hidden="true">wayabout</p>
    </footer>
  );
}
