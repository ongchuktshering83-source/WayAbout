import { useState } from 'react';
import { useData } from '../site/DataContext.jsx';
import { api } from '../lib/api.js';
import SiteLink from './SiteLink.jsx';
import Tbc from './Tbc.jsx';
import { inline } from './RichText.jsx';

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

export default function Footer() {
  const { journeys, settings: s, footer: f = {} } = useData();
  const columns = Array.isArray(f.columns) ? f.columns : [];
  return (
    <footer className="footer" data-theme="dark">
      <div className="footer__top">
        <div className="footer__brand">
          <img src="/assets/img/logo.png" alt="Wayabout Bhutan" className="footer__logo" />
          {f.tagline && <p className="footer__tag">{f.tagline}</p>}
        </div>
        <Letters f={f} s={s} />
      </div>
      <div className="footer__cols">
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
          <p className="footer__biz">
            Licence <Tbc value={s.licenceNumber} label="tour operator licence" /><br />
            <Tbc value={s.email} label="email">{v => <a href={`mailto:${v}`}>{v}</a>}</Tbc><br />
            <Tbc value={s.phone} label="phone">{v => <a href={`tel:${v.replace(/\s/g, '')}`}>{v}</a>}</Tbc>
          </p>
          <SiteLink to="/#plan" label="Plan your journey" className="footer__cta">{f.ctaLabel || 'Start an enquiry'} <span className="arrow">↗</span></SiteLink>
        </div>
      </div>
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
