/* =========================================================
   Home page (was index.html + js/main.js)
   Every text, photo and video comes from server/data/home.json,
   edited in the admin area under Website → Home page.
   ========================================================= */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSite } from '../site/SiteContext.jsx';
import { useData } from '../site/DataContext.jsx';
import { usePage, useReveals } from '../hooks/usePage.js';
import { clamp, ease, money, plural, sdf, toInt, mapLink } from '../lib/util.js';
import { api } from '../lib/api.js';
import SiteLink from '../components/SiteLink.jsx';
import RailSection from '../components/RailSection.jsx';
import Inline from '../components/Inline.jsx';
import { SideTools } from '../components/Chrome.jsx';
import Select from '../components/Select.jsx';
import Tbc from '../components/Tbc.jsx';
import Hotels from '../components/Hotels.jsx';
import Affiliations from '../components/Affiliations.jsx';

/* words that light up one by one as you scroll */
function Words({ text, glow }) {
  return String(text || '').split(/\s+/).filter(Boolean).map((w, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className="w" data-burn={glow && glow.has(w.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()) ? '1' : undefined}>{w}</span>
    </Fragment>
  ));
}

const THEME_KEYS = ['all', 'wellness', 'cultural', 'festival', 'adventure', 'agricultural'];
const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv'];
const roman = n => ROMAN[n - 1] || String(n);
const pad = n => String(n).padStart(2, '0');
const arr = v => (Array.isArray(v) ? v : []);
const firstSelected = (list, fallback = 0) => {
  const i = arr(list).findIndex(o => o.selected);
  return i >= 0 ? i : fallback;
};

/* ---------------- SDF calculator ---------------- */
function SdfCalculator({ rates }) {
  const [f, setF] = useState({ nat: 'intl', nights: '6', adults: '2', kids: '0', infants: '0' });
  const set = e => setF(s => ({ ...s, [e.target.name]: e.target.value }));
  const intl = f.nat === 'intl';
  const nights = toInt(f.nights), adults = toInt(f.adults), kids = toInt(f.kids), infants = toInt(f.infants);
  const total = sdf({ nights, adults, kids, intl }, rates);
  const guests = adults + kids + infants;
  return (
    <form className="calc" id="sdfForm" onSubmit={e => e.preventDefault()}>
      <div className="seg" role="radiogroup" aria-label="Passport">
        <label><input type="radio" name="nat" value="intl" checked={intl} onChange={set} /><span>International</span></label>
        <label><input type="radio" name="nat" value="in" checked={!intl} onChange={set} /><span>Indian national</span></label>
      </div>
      <div className="calc__grid">
        <label>Nights<input type="number" name="nights" min="1" max="60" value={f.nights} onChange={set} /></label>
        <label>Adults<input type="number" name="adults" min="0" max="30" value={f.adults} onChange={set} /></label>
        <label>Children 6–12<input type="number" name="kids" min="0" max="30" value={f.kids} onChange={set} /></label>
        <label>Children ≤5<input type="number" name="infants" min="0" max="30" value={f.infants} onChange={set} /></label>
      </div>
      <output className="calc__out" id="sdfOut">{money(total, intl)}<small>{plural(guests, 'guest')} · {plural(nights, 'night')}</small></output>
    </form>
  );
}

/* ---------------- planner answers worked out from a journey ----------------
   Arriving from a journey page's "request" button, the planner starts with
   the trip length, who is travelling, the pace and the regions already chosen.
   Choices are matched by their wording, so they still work after the labels
   are edited in the admin; anything that does not match is left as it was. */
const pickLabel = (list, re) => arr(list).map(o => o.label).find(l => re.test(String(l).toLowerCase()));

// "4–7 days" → [4, 7], "8–12 days" → [8, 12], "2 weeks +" → [14, ∞]
function dayRange(label) {
  const s = String(label || '').toLowerCase();
  const n = (s.match(/\d+/g) || []).map(Number);
  if (!n.length) return null;
  const k = /week/.test(s) ? 7 : 1;
  const lo = n[0] * k;
  return [lo, n.length > 1 ? n[1] * k : /\+|plus|more|over/.test(s) ? Infinity : lo];
}

function plannerPrefill(p, j, places, q) {
  const out = {};
  // trip length: the choice whose range holds the journey's days (or the nearest one)
  const days = arr(j.days).length || toInt((String(j.duration).match(/(\d+)\s*day/i) || [])[1]);
  if (days) {
    let best = null, gap = Infinity;
    arr(p.durations).forEach(o => {
      const r = dayRange(o.label);
      if (!r) return;
      const g = days < r[0] ? r[0] - days : days > r[1] ? days - r[1] : 0;
      if (g < gap) { gap = g; best = o.label; }
    });
    if (best) out.duration = best;
  }
  // travelling as: from the guests chosen in the journey page's estimate
  if (q.has('adults')) {
    const adults = toInt(q.get('adults')), children = toInt(q.get('kids')) + toInt(q.get('infants'));
    const re = children > 0 ? /famil/ : adults <= 1 ? /solo|alone|single/ : adults === 2 ? /couple|pair|two/ : /group|friends/;
    out.group = pickLabel(p.groups, re);
  }
  // pace: from the journey's theme
  const th = arr(j.theme);
  const paceRe = th.includes('adventure') ? /challeng|active|advent/
    : th.includes('cultural') || th.includes('festival') ? /cultur/
    : th.includes('wellness') || th.includes('agricultural') ? /leisure|relax|slow|gentle/ : null;
  if (paceRe) out.pace = pickLabel(p.paces, paceRe);
  // regions: every region the route passes through (each place has a region, set under Places)
  const seen = new Set(arr(j.days).map(d => places?.[d[2]]?.region).filter(Boolean));
  if (j.start && places?.[j.start]?.region) seen.add(places[j.start].region);
  const regions = arr(p.regions).map(o => o.label).filter(l => [...seen].some(r => String(l).toLowerCase().includes(r)));
  if (regions.length) out.regions = regions;
  return out;
}

/* ---------------- our guides (blueprint: verified profiles of certified local guides) ----------------
   Names and licence numbers the company has not supplied yet show the
   site's usual "to be confirmed" marker rather than invented people. */
const initials = name => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');

function Team({ t }) {
  return (
    <div className="team" id="team">
      <div className="team__head">
        {t.eyebrow && <p className="eyebrow reveal">{t.eyebrow}</p>}
        {t.title && <h3 className="team__title reveal"><Inline text={t.title} /></h3>}
        {t.intro && <p className="team__intro reveal"><Inline text={t.intro} /></p>}
      </div>
      <ul className="team__grid">
        {arr(t.members).map((m, i) => (
          <li className="tguide reveal" key={i} style={{ transitionDelay: `${(i % 4) * 0.08}s` }}>
            <figure className="tguide__photo">
              {m.photo ? <img src={m.photo} alt={m.name ? `Portrait of ${m.name}` : ''} loading="lazy" /> : <span className="tguide__initials" aria-hidden="true">{initials(m.name) || '✦'}</span>}
              {m.verified && m.licence && <figcaption className="tguide__verified" title={`Licence ${m.licence} checked by Wayabout Bhutan`}>✓ Verified</figcaption>}
            </figure>
            <div className="tguide__text">
              <p className="tguide__name"><Tbc value={m.name} label="guide name" /></p>
              {m.role && <p className="tguide__role">{m.role}</p>}
              {m.bio && <p className="tguide__bio">{m.bio}</p>}
              <dl className="tguide__facts">
                <div><dt>Licence</dt><dd><Tbc value={m.licence} label="licence no." /></dd></div>
                {m.languages && <div><dt>Speaks</dt><dd>{m.languages}</dd></div>}
                {m.since && <div><dt>Guiding since</dt><dd>{m.since}</dd></div>}
              </dl>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- 5-step planner ---------------- */
function Planner({ p, journeys, journey, setJourney, tier, setTier, citizenship, setCitizenship, prefill }) {
  const formRef = useRef(null);
  const [cur, setCur] = useState(0);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  const [invalid, setInvalid] = useState({});
  const [sending, setSending] = useState(false);
  const last = 4;
  const L = p.labels || {};
  const S = p.steps || {};
  const B = p.buttons || {};
  const D = p.done || {};

  const go = i => { setCur(i); setErr(''); };

  const submit = async () => {
    const fd = new FormData(formRef.current);
    const name = String(fd.get('name') || '').trim();
    const email = String(fd.get('email') || '').trim();
    const phone = String(fd.get('phone') || '');
    const okName = name.length > 1;
    const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    // international format: optional +, country code and 7–15 digits (spaces, dashes, brackets allowed)
    const okPhone = !phone.trim() || /^\+?\d{7,15}$/.test(phone.replace(/[\s\-().]/g, ''));
    setInvalid({ name: !okName, email: !okEmail, phone: !okPhone });
    if (!okName || !okEmail) { setErr('Please add your name and a valid email address.'); return; }
    if (!okPhone) { setErr('Please add your phone number in international format, e.g. +975 17 123 456.'); return; }

    setSending(true);
    setErr('');
    try {
      await api.sendEnquiry({
        date: fd.get('date'), duration: fd.get('duration'), group: fd.get('group'), gateway: fd.get('gateway'),
        tickets: fd.get('tickets') === 'on', pace: fd.get('pace'), regions: fd.getAll('region'),
        journey, tier, addons: fd.getAll('addon'), name, email, phone, citizenship
      });
      setDone(name.split(' ')[0]);
    } catch (e) {
      if (e.fields) setInvalid({ name: !!e.fields.name, email: !!e.fields.email, phone: !!e.fields.phone });
      setErr(e.fields ? Object.values(e.fields)[0] : 'We could not send your enquiry just now. Please try again in a moment.');
    } finally {
      setSending(false);
    }
  };

  const next = () => (cur < last ? go(cur + 1) : submit());
  const stepCls = i => `step${done == null && cur === i ? ' is-active' : ''}`;
  const radios = (name, list) => {
    const want = prefill ? arr(list).findIndex(o => o.label === prefill[name]) : -1;
    const sel = want >= 0 ? want : firstSelected(list);
    return arr(list).map((o, i) => (
      <label key={`${o.label}-${i}`}><input type="radio" name={name} value={o.label} defaultChecked={i === sel} /><span>{o.label}</span></label>
    ));
  };
  const thanks = D.thanks || 'Thank you, {name}.';

  return (
    <form className={`planner${cur > 0 ? ' step-gt1' : ''}${done != null ? ' is-done' : ''}`} id="planner" ref={formRef} noValidate onSubmit={e => e.preventDefault()}>
      <div className="planner__steps" aria-hidden="true">
        {[0, 1, 2, 3, 4].map(i => <span key={i} className={i <= cur ? 'is-active' : undefined}>{i + 1}</span>)}
      </div>
      <div className="planner__bar"><span style={{ width: `${(cur + 1) * 20}%` }} /></div>

      <fieldset className={stepCls(0)} data-step="1">
        <legend>{S.s1}</legend>
        {prefill?.journey && (
          <p className="planner__prefill">
            {(L.prefilled || 'We have filled in what we know from {journey}. Change anything you like.').split('{journey}').map((part, i) => (
              <Fragment key={i}>{i > 0 && <em>{prefill.journey}</em>}{part}</Fragment>
            ))}
          </p>
        )}
        <label className="field">{L.date}<input type="date" name="date" /></label>
        <div className="field">{L.duration}
          <div className="opts">{radios('duration', p.durations)}</div>
        </div>
        <div className="field">{L.group}
          <div className="opts">{radios('group', p.groups)}</div>
        </div>
        <Select name="gateway" label={L.gateway} options={arr(p.gateways)} />
        {p.tickets && <label className="toggle"><input type="checkbox" name="tickets" /><span />{p.tickets}</label>}
      </fieldset>

      <fieldset className={stepCls(1)} data-step="2">
        <legend>{S.s2}</legend>
        <div className="field">{L.pace}
          <div className="opts">{radios('pace', p.paces)}</div>
        </div>
        <div className="field">{L.regions}
          <div className="opts">
            {arr(p.regions).map((r, i) => (
              <label key={`${r.label}-${i}`}><input type="checkbox" name="region" value={r.label} defaultChecked={prefill?.regions ? prefill.regions.includes(r.label) : r.selected} /><span>{r.label}</span></label>
            ))}
          </div>
        </div>
        <Select
          name="journey" id="journeySelect" label={L.journey} value={journey} onChange={setJourney}
          options={[{ value: '', label: L.bespoke }, ...journeys.map(j => ({ value: j.title, label: j.title }))]}
        />
      </fieldset>

      <fieldset className={stepCls(2)} data-step="3">
        <legend>{S.s3}</legend>
        <div className="opts opts--stack">
          {arr(p.tiers).map((t, i) => (
            <label key={`${t.label}-${i}`}>
              <input type="radio" name="tier" value={t.label} checked={tier === t.label} onChange={() => setTier(t.label)} />
              <span>{t.label}{t.note && <small>{t.note}</small>}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={stepCls(3)} data-step="4">
        <legend>{S.s4}</legend>
        <div className="opts opts--grid">
          {arr(p.addons).map((a, i) => (
            <label key={`${a}-${i}`}><input type="checkbox" name="addon" value={a} /><span>{a}</span></label>
          ))}
        </div>
      </fieldset>

      <fieldset className={stepCls(4)} data-step="5">
        <legend>{S.s5}</legend>
        <label className="field">{L.name}<input type="text" name="name" autoComplete="name" required className={invalid.name ? 'is-invalid' : undefined} /></label>
        <label className="field">{L.email}<input type="email" name="email" autoComplete="email" required className={invalid.email ? 'is-invalid' : undefined} /></label>
        <label className="field">{L.phone}<input type="tel" name="phone" autoComplete="tel" inputMode="tel" placeholder={L.phonePlaceholder} className={invalid.phone ? 'is-invalid' : undefined} /></label>
        <Select
          name="citizenship" label={L.citizenship} value={citizenship} onChange={setCitizenship}
          options={[{ value: 'intl', label: L.intl }, { value: 'in', label: L.india }]}
        />
        {p.consent && <p className="consent"><Inline text={p.consent} /></p>}
      </fieldset>

      <div className={`step step--done${done != null ? ' is-active' : ''}`} data-step="done">
        <p className="eyebrow eyebrow--light">{D.eyebrow}</p>
        <h3 id="doneTitle">{done ? thanks.replace('{name}', done) : thanks.replace(/,?\s*\{name\}/, '')}</h3>
        <p>{D.text}</p>
        <p className="sig">{D.signature}</p>
      </div>

      <p className="planner__error" id="plannerError" role="alert">{err}</p>
      <div className="planner__nav">
        <button type="button" className="pill pill--ghost-light" id="prevStep" onClick={() => cur > 0 && go(cur - 1)}>{B.back}</button>
        <button type="button" className="pill pill--solid-light" id="nextStep" onClick={next} disabled={sending}>
          {cur === last
            ? <>{sending ? B.sending : B.send} <span className="arrow">↗</span></>
            : <>{B.next} <span className="arrow">→</span></>}
        </button>
      </div>
    </form>
  );
}

/* ---------------- contact ---------------- */
/* the time in Thimphu right now, so visitors abroad know when we are awake */
function ThimphuClock({ label }) {
  const read = () => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Thimphu', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date());
      const get = t => parts.find(p => p.type === t)?.value || '';
      return `${get('hour')}:${get('minute')} ${get('dayPeriod').toLowerCase()}`;
    } catch { return ''; }
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const t = setInterval(() => setNow(read()), 20000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  return <p className="contact__clock"><time>{now}</time>{label && <> {label}</>}</p>;
}

const telHref = n => `tel:${n.replace(/[^\d+]/g, '')}`;

/* short contact form: name, email, phone (optional) and a message.
   Saved with the enquiries; the team sees it in the admin under Enquiries. */
function ContactForm({ f }) {
  const [v, setV] = useState({ name: '', email: '', phone: '', message: '', website: '' });
  const [invalid, setInvalid] = useState({});
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null);
  const set = e => { const { name, value } = e.target; setV(s => ({ ...s, [name]: value })); setInvalid(x => ({ ...x, [name]: false })); setErr(''); };

  const submit = async e => {
    e.preventDefault();
    const name = v.name.trim(), email = v.email.trim(), phone = v.phone.trim(), message = v.message.trim();
    const bad = {
      name: name.length < 2,
      email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
      phone: !!phone && !/^\+?\d{7,15}$/.test(phone.replace(/[\s\-().]/g, '')),
      message: message.length < 5
    };
    setInvalid(bad);
    if (bad.name || bad.email) { setErr('Please add your name and a valid email address.'); return; }
    if (bad.phone) { setErr('Please add your phone number in international format, e.g. +975 17 123 456.'); return; }
    if (bad.message) { setErr('Please write a short message.'); return; }
    setSending(true); setErr('');
    try {
      await api.sendMessage({ name, email, phone, message, website: v.website });
      setDone(name.split(' ')[0]);
    } catch (e2) {
      if (e2.fields) setInvalid(Object.fromEntries(Object.keys(e2.fields).map(k => [k, true])));
      setErr(e2.fields ? Object.values(e2.fields)[0] : 'We could not send your message just now. Please try again in a moment.');
    } finally { setSending(false); }
  };

  if (done != null) {
    const thanks = f.thanks || 'Thank you, {name}.';
    return (
      <div className="cform cform--done" role="status">
        <p className="cform__thanks">{thanks.replace('{name}', done)}</p>
        {f.thanksText && <p>{f.thanksText}</p>}
      </div>
    );
  }

  const field = (key, label, input) => (
    <label className={`cform__field cform__field--${key}`}>
      <span>{label}</span>
      {input}
    </label>
  );
  const cls = k => (invalid[k] ? 'is-invalid' : undefined);

  return (
    <form className="cform" onSubmit={submit} noValidate>
      {field('name', f.name || 'Full name', <input type="text" name="name" autoComplete="name" required value={v.name} onChange={set} className={cls('name')} aria-invalid={!!invalid.name} />)}
      {field('email', f.email || 'Email', <input type="email" name="email" autoComplete="email" required value={v.email} onChange={set} className={cls('email')} aria-invalid={!!invalid.email} />)}
      {field('phone', f.phone || 'Phone', <input type="tel" name="phone" autoComplete="tel" inputMode="tel" placeholder={f.phonePlaceholder} value={v.phone} onChange={set} className={cls('phone')} aria-invalid={!!invalid.phone} />)}
      {field('message', f.message || 'Message', <textarea name="message" rows={3} required placeholder={f.messagePlaceholder} value={v.message} onChange={set} className={cls('message')} aria-invalid={!!invalid.message} />)}
      {/* left empty by people; filled in by spam bots */}
      <input type="text" name="website" value={v.website} onChange={set} className="cform__trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="cform__foot">
        {f.consent && <p className="cform__consent"><Inline text={f.consent} /></p>}
        <button type="submit" className="pill pill--solid" disabled={sending}>{sending ? (f.sending || 'Sending…') : (f.send || 'Send message')} <span className="arrow">↗</span></button>
      </div>
      <p className="cform__error" role="alert">{err}</p>
    </form>
  );
}

/* Contact: heading, phone / WhatsApp / office on the left, the form on the right */
function Contact({ c, s }) {
  const L = c.labels || {};
  const phones = String(s.phone || '').split('/').map(x => x.trim()).filter(Boolean);
  const wa = String(c.whatsapp || '').replace(/\D/g, '');
  const ext = { target: '_blank', rel: 'noopener noreferrer' };
  const map = mapLink(s);

  return (
    <section className="contact" id="contact" aria-labelledby="contactTitle">
      <div className="contact__intro reveal">
        {c.eyebrow && <p className="eyebrow">{c.eyebrow}</p>}
        <h2 className="title" id="contactTitle"><Inline text={c.title} /></h2>
        {c.lead && <p className="contact__lead"><Inline text={c.lead} /></p>}
        <ThimphuClock label={c.clock} />
      </div>
      <dl className="contact__details reveal">
        {phones.length > 0 && (
          <div><dt>{L.call}</dt><dd>{phones.map((p, i) => <Fragment key={p}>{i > 0 && <span className="sep"> · </span>}<a href={telHref(p)}>{p}</a></Fragment>)}</dd></div>
        )}
        {wa && <div><dt>{L.whatsapp}</dt><dd><a href={`https://wa.me/${wa}`} {...ext}>{c.whatsapp}</a></dd></div>}
        {s.address && (
          <div><dt>{L.visit}</dt><dd>{s.address}{L.map && <> <a className="contact__map" href={map} {...ext}>{L.map} ↗</a></>}</dd></div>
        )}
      </dl>
      <div className="contact__form reveal">
        <ContactForm f={c.form || {}} />
      </div>
    </section>
  );
}

/* ---------------- page ---------------- */
export default function Home() {
  const { journeys, home: h = {}, site = {}, settings = {}, places = {} } = useData();
  usePage('page-home', site.meta?.title, site.meta?.description);
  const { finishLoad, onLoaded, onScrollFrame, setHeaderTop, updateHeader } = useSite();
  const { search } = useLocation();
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const expRailScroll = useRef(() => {});

  const hero = h.hero || {}, poem = h.poem || {}, st = h.statement || {}, about = h.about || {};
  const exp = h.experiences || {}, mani = h.manifesto || {}, jr = h.journeys || {}, farm = h.farmstay || {};
  const part = h.partners || {}, guide = h.guide || {}, plan = h.plan || {};
  const glow = useMemo(() => new Set(String(poem.glow || '').split(',').map(w => w.trim().toLowerCase()).filter(Boolean)), [poem.glow]);
  const tiers = arr(plan.tiers);
  const tierById = id => tiers.find(t => t.id === id);
  const farmJourney = journeys.find(j => j.slug === farm.journey);

  /* filter chips */
  const [filter, setFilter] = useState('all');

  /* planner fields that other parts of the site can prefill */
  const [journey, setJourney] = useState('');
  const [tier, setTier] = useState(() => (tierById('boutique') || tiers[1] || tiers[0] || {}).label || '');
  const [citizenship, setCitizenship] = useState('intl');
  const [prefill, setPrefill] = useState(null);
  // arriving from a journey page: /?journey=slug&tier=…&nat=…&adults=…&kids=…&infants=…#plan
  useEffect(() => {
    const p = new URLSearchParams(search);
    const j = journeys.find(x => x.slug === p.get('journey'));
    if (j) {
      setJourney(j.title);
      setPrefill({ ...plannerPrefill(plan, j, places, p), journey: j.title, key: search });
    }
    const t = tiers.find(x => x.id === p.get('tier'));
    if (t) setTier(t.label);
    if (p.get('nat') === 'in' || p.get('nat') === 'intl') setCitizenship(p.get('nat'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, journeys]);

  /* hero video drives the loader */
  useEffect(() => {
    const video = videoRef.current;
    let t;
    const ready = () => { t = setTimeout(finishLoad, 400); };
    if (!hero.video || video.readyState >= 3) ready(); else video.addEventListener('canplay', ready, { once: true });
    // a video that fails to load must not hold the page behind the loader
    video.addEventListener('error', ready, { once: true });
    onLoaded(() => { const p = video.play(); if (p && p.catch) p.catch(() => {}); });
    return () => { clearTimeout(t); video.removeEventListener('canplay', ready); video.removeEventListener('error', ready); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finishLoad, onLoaded]);

  useReveals(rootRef);

  /* ---------------- scroll-driven scenes ---------------- */
  useEffect(() => {
    const root = rootRef.current;
    const $ = s => root.querySelector(s);
    const $$ = s => Array.from(root.querySelectorAll(s));
    const body = document.body;
    let W = window.innerWidth, H = window.innerHeight;
    const isMobile = () => W <= 860;

    const hero = $('#hero');
    const heroMedia = $('#heroMedia');
    const video = videoRef.current;
    const heroContent = $('#heroContent');
    const heroCue = $('#heroCue');
    const heroCaption = $('#heroCaption');
    const hw = { a: $('.hw--a'), b: $('.hw--b'), c: $('.hw--c'), d: $('.hw--d') };
    const poem = $('#poem');
    const poemWords = $$('#poemVerse .w');
    const ghost = $('.poem__ghost span');
    const cite = $('.poem__cite');
    const legend = $('#poemLegend');
    const manifesto = $('#manifesto');
    const maniWords = $$('#manifesto .w');
    const footer = document.querySelector('.footer');
    const darkSections = Array.from(document.querySelectorAll('[data-theme="dark"]')).filter(s => s !== hero);
    const pxEls = $$('[data-px]');
    const pyEls = $$('[data-py]');
    const portfolioPanels = $$('.portfolios .panel--card');

    const sectionProgress = el => {
      const r = el.getBoundingClientRect();
      const total = el.offsetHeight - H;
      return total > 0 ? clamp(-r.top / total) : (r.top <= 0 ? 1 : 0);
    };

    // portfolio images drift as their rail moves sideways
    const driftPanels = () => {
      portfolioPanels.forEach(panel => {
        const r = panel.getBoundingClientRect();
        if (r.right < -200 || r.left > W + 200) return;
        const c = clamp((r.left + r.width / 2 - W / 2) / W, -1, 1);
        const img = panel.querySelector('img');
        if (img) img.style.transform = `translateX(${-8 - c * 8}%)`;
      });
    };
    expRailScroll.current = () => requestAnimationFrame(driftPanels);

    function update() {
      /* ---- HERO: video shrinks into a frame ---- */
      const hp = sectionProgress(hero);
      const s = ease(clamp(hp / 0.62));
      const ix = (isMobile() ? 6 : 25) * s;
      const iy = (isMobile() ? 25 : 21) * s;
      heroMedia.style.clipPath = `inset(${iy}% ${ix}% ${iy}% ${ix}% round ${3 * s}px)`;
      video.style.transform = `scale(${1.12 - 0.12 * s})`;
      heroContent.style.opacity = 1 - clamp(hp / 0.22);
      heroContent.style.transform = `translateY(${-hp * 120}px) scale(${1 - hp * 0.15})`;
      heroCue.style.opacity = 1 - clamp(hp / 0.08);
      const w1 = ease(clamp((hp - 0.28) / 0.38));
      const w2 = ease(clamp((hp - 0.38) / 0.38));
      const drift = clamp((hp - 0.7) / 0.3) * 6;
      hw.a.style.opacity = w1; hw.a.style.transform = `translateX(${(1 - w1) * -40 + drift}vw)`;
      hw.c.style.opacity = w1; hw.c.style.transform = `translateX(${(1 - w1) * 40 - drift}vw)`;
      hw.b.style.opacity = w2; hw.b.style.transform = `translateX(${(1 - w2) * -25 + drift * 0.5}vw)`;
      hw.d.style.opacity = w2; hw.d.style.transform = `translateX(${(1 - w2) * 25 - drift * 0.5}vw)`;
      heroCaption.style.opacity = clamp((hp - 0.55) / 0.2);
      const heroDark = hp < 0.3 && hero.getBoundingClientRect().bottom > 0;

      /* ---- POEM: words light up ---- */
      const pp = sectionProgress(poem);
      const k = clamp((pp - 0.06) / 0.58) * poemWords.length;
      poemWords.forEach((w, i) => {
        const on = i < k;
        w.classList.toggle('on', on);
        w.classList.toggle('burn', on && !!w.dataset.burn && pp < 0.97);
      });
      cite.classList.toggle('on', pp > 0.66);
      legend.classList.toggle('on', pp > 0.74);
      ghost.style.transform = `translateX(${8 - pp * 46}%)`;

      /* ---- side-to-side + vertical parallax ---- */
      pxEls.forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -100 || r.top > H + 100) return;
        const t = (r.top + r.height / 2 - H / 2) / H;
        el.style.transform = `translate3d(${t * parseFloat(el.dataset.px)}vw,0,0)`;
      });
      pyEls.forEach(el => {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -100 || r.top > H + 100) return;
        const t = (r.top + r.height / 2 - H / 2) / H;
        el.style.transform = `translate3d(0,${t * parseFloat(el.dataset.py)}%,0)`;
      });

      /* ---- our hotels: each one opens like a window as it scrolls in ---- */
      document.querySelectorAll('[data-stay]').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > H + 200) return;
        const p = clamp((H - r.top) / (H + r.height));
        el.style.setProperty('--p', p.toFixed(4));
        el.style.setProperty('--o', ease(clamp((p - 0.04) / 0.32)).toFixed(4));
      });

      /* ---- manifesto ---- */
      const mr = manifesto.getBoundingClientRect();
      const mp = clamp((H * 0.82 - mr.top) / (mr.height + H * 0.25));
      const mk = mp * maniWords.length;
      maniWords.forEach((w, i) => w.classList.toggle('on', i < mk));

      /* ---- side tools colour ---- */
      let onDark = false;
      darkSections.forEach(sec => {
        const r = sec.getBoundingClientRect();
        if (r.top <= H - 60 && r.bottom > H - 60) onDark = true;
      });
      body.classList.toggle('on-dark', heroDark || onDark);
      body.classList.toggle('past-hero', hp >= 1);
      // the side tools step aside once the Contact section (or, without it, the footer) comes up,
      // so the envelope never sits on top of the contact details
      const tail = document.getElementById('contact') || footer;
      body.classList.toggle('at-footer', !!tail && tail.getBoundingClientRect().top < H - 40);

      driftPanels();
    }

    // the header sits transparent over the hero, then turns into a dark glass bar
    setHeaderTop(() => sectionProgress(hero) < 0.3 && hero.getBoundingClientRect().bottom > 0);

    let lastW = W, lastH = H;
    const onResize = () => {
      const nw = window.innerWidth, nh = window.innerHeight;
      if (nw === lastW && Math.abs(nh - lastH) < 120) return;   // mobile toolbar wobble
      lastW = nw; lastH = nh; W = nw; H = nh;
      update(); updateHeader();
    };
    const off = onScrollFrame(update);
    window.addEventListener('resize', onResize);
    update();
    onLoaded(update);
    return () => {
      off();
      window.removeEventListener('resize', onResize);
      setHeaderTop(() => window.scrollY < 10);
      body.classList.remove('on-dark', 'past-hero', 'at-footer');
    };
  }, [onScrollFrame, onLoaded, setHeaderTop, updateHeader]);

  const filters = jr.filters || {};
  const journeyCards = useMemo(() => journeys.map((j, i) => {
    const show = filter === 'all' || j.theme.includes(filter);
    return (
      <SiteLink
        key={j.slug} to={`/tour/${j.slug}`} label={j.title}
        className={`jcard${show ? '' : ' is-out'}`} data-theme={j.theme.join(' ')}
        aria-label={`Explore the journey: ${j.title}`}
      >
        <figure>
          <img src={j.img} alt="" loading="lazy" draggable="false" />
          <span className="jcard__n">{pad(i + 1)}</span>
          <span className="jcard__view" aria-hidden="true">↗</span>
          {jr.cardCta && <span className="jcard__cta" aria-hidden="true">{jr.cardCta}</span>}
        </figure>
        <h3>{j.title}</h3>
        <p className="jcard__meta">{j.themeLabel} · {j.duration}</p>
      </SiteLink>
    );
  }), [journeys, filter, jr.cardCta]);

  const words = hero.words || {};
  const stat = s => {
    const v = s.value === '{journeys}' ? String(journeys.length) : s.value;
    // plain whole numbers count up when they scroll into view
    return /^\d+$/.test(v) && !s.small ? <strong data-count={v}>{v}</strong> : <strong>{v}{s.small && <small>{s.small}</small>}</strong>;
  };
  const sdfCardNo = arr(guide.cards).length + 1;

  return (
    <div ref={rootRef}>
      <SideTools />
      <main id="top">

        {/* ============ 1. HERO — video shrinks on scroll ============ */}
        <section className="hero" id="hero" data-theme="dark">
          <div className="hero__sticky">
            <div className="hero__words" aria-hidden="true">
              <span className="hw hw--a">{words.a}</span>
              <span className="hw hw--b">{words.b}</span>
              <span className="hw hw--c">{words.c}</span>
              <span className="hw hw--d">{words.d}</span>
            </div>
            <div className="hero__media" id="heroMedia">
              <video id="heroVideo" ref={videoRef} autoPlay muted loop playsInline preload="auto" poster={hero.poster || undefined} src={hero.video || undefined} />
              <div className="hero__shade" />
            </div>
            <div className="hero__content" id="heroContent">
              <h1 className="sr-only">{site.meta?.title?.split('|')[0].trim() || 'Wayabout Bhutan'}</h1>
              {(hero.logo || site.logos?.main) && <img src={hero.logo || site.logos.main} alt="Wayabout Bhutan" className="hero__logo" />}
              <p className="hero__tag"><Inline text={hero.tagline} /></p>
            </div>
            <div className="hero__cue" id="heroCue">
              <span className="hero__cue-line" />
              <span><Inline text={hero.cue} /></span>
            </div>
            <p className="hero__caption" id="heroCaption">{hero.caption}</p>
          </div>
        </section>

        {/* ============ 2. POEM ============ */}
        <section className="poem" id="poem">
          <div className="poem__sticky">
            <div className="poem__ghost" aria-hidden="true"><span>{poem.ghost}</span></div>
            <div className="poem__body">
              <p className="eyebrow">{poem.eyebrow}</p>
              <blockquote className="poem__verse" id="poemVerse">
                {arr(poem.lines).map((line, i) => <p key={i}><Words text={line} glow={glow} /></p>)}
              </blockquote>
              <p className="poem__cite">{poem.cite}</p>
            </div>
            <div className="poem__legend" id="poemLegend">
              <span className="poem__legend-mark">✦</span>
              <p><Inline text={poem.legend} /></p>
            </div>
          </div>
        </section>

        {/* ============ 3. STATEMENT — side-to-side typography ============ */}
        <section className="statement" aria-label="Brand statement">
          <div className="statement__row statement__row--1">
            <h2 className="mega mega--ghost" data-px="-12">{st.word1}</h2>
            <span className="statement__small" data-px="6">{st.small}</span>
            {st.img1 && <figure className="strip strip--right" data-px="10"><img src={st.img1} alt={st.img1Alt} loading="lazy" /></figure>}
          </div>
          {st.img2 && <figure className="strip strip--full" data-px="-8"><img src={st.img2} alt={st.img2Alt} loading="lazy" /></figure>}
          <div className="statement__row statement__row--2">
            <span className="mega mega--ghost mega--right" data-px="14">{st.word2}</span>
          </div>
          <p className="mega mega--solid" data-px="-6">{st.word3}</p>
        </section>

        {/* ============ 4. ABOUT ============ */}
        <section className="about" id="about">
          <div className="about__grid">
            <div className="about__text">
              <p className="eyebrow reveal">{about.eyebrow}</p>
              <h2 className="title reveal"><Inline text={about.title} /></h2>
              <p className="lead reveal"><Inline text={about.lead} /></p>
              {arr(about.paragraphs).map((t, i) => <p className="reveal" key={i}><Inline text={t} /></p>)}
            </div>
            {about.img && (
              <figure className="about__media clip-reveal">
                <img src={about.img} alt={about.imgAlt} loading="lazy" data-py="-8" />
                {about.caption && <figcaption>{about.caption}</figcaption>}
              </figure>
            )}
          </div>
          {arr(about.stats).length > 0 && (
            <ul className="stats">
              {arr(about.stats).map((s, i) => <li className="reveal" key={i}>{stat(s)}<span>{s.label}</span></li>)}
            </ul>
          )}
          {about.team?.show && arr(about.team.members).length > 0 && <Team t={about.team} />}
        </section>

        {/* ============ 5. PORTFOLIOS — sideways rail ============ */}
        <RailSection
          id="experiencesRail" sectionId="experiences" className="portfolios"
          ariaLabel="Experiences, scroll sideways" prevLabel="Previous experiences" nextLabel="Next experiences"
          onRailScroll={() => expRailScroll.current()}
          head={
            <div className="rail-head__text">
              <p className="eyebrow">{exp.eyebrow}</p>
              <h2 className="panel__title"><Inline text={exp.title} /></h2>
              <p><Inline text={exp.intro} /></p>
            </div>
          }
        >
          {arr(exp.items).map((x, i) => (
            <article key={i} className={`panel panel--card${x.tall ? ' panel--tall' : ''}`}>
              <figure>{x.img && <img src={x.img} alt={x.alt} loading="lazy" />}</figure>
              <span className={`panel__label${x.tall ? ' panel__label--v' : ''}`} aria-hidden="true">{x.label}</span>
              <div className="panel__copy">
                <span className="num">{pad(i + 1)}</span>
                <h3>{x.title}</h3>
                <p><Inline text={x.text} /></p>
              </div>
            </article>
          ))}
        </RailSection>

        {/* ============ 6. MANIFESTO ============ */}
        <section className="manifesto" data-theme="dark">
          <p className="eyebrow eyebrow--light">{mani.eyebrow}</p>
          <blockquote className="manifesto__quote" id="manifesto"><Words text={mani.text} /></blockquote>
        </section>

        {/* ============ 7. JOURNEYS — sideways rail ============ */}
        <RailSection
          id="journeyRail" sectionId="journeys" className="journeys" trackClassName="journeys__track"
          ariaLabel="Signature journeys, scroll sideways" prevLabel="Previous journeys" nextLabel="Next journeys"
          resetKey={filter}
          head={
            <div className="rail-head__text">
              <p className="eyebrow">{jr.eyebrow}</p>
              <h2 className="journeys__title"><Inline text={jr.title} /></h2>
              <div className="chips" role="group" aria-label="Filter journeys by theme">
                {THEME_KEYS.filter(k => filters[k]).map(key => (
                  <button key={key} type="button" className={`chip${filter === key ? ' is-active' : ''}`} onClick={() => setFilter(key)}>{filters[key]}</button>
                ))}
              </div>
            </div>
          }
        >
          {journeyCards}
        </RailSection>

        {/* ============ 8. FARMSTAY ============ */}
        <section className="farmstay" id="farmstay">
          <div className="farmstay__media">
            <div className="farmstay__sticky">
              {farm.img && <img src={farm.img} alt={farm.imgAlt} loading="lazy" data-py="-6" />}
              {(farm.badgeTop || farm.badgePlace) && <span className="farmstay__badge">{farm.badgeTop}<br /><em>{farm.badgePlace}</em></span>}
            </div>
          </div>
          <div className="farmstay__content">
            <p className="eyebrow reveal">{farm.eyebrow}</p>
            <h2 className="title reveal"><Inline text={farm.title} /></h2>
            <p className="lead reveal"><Inline text={farm.lead} /></p>
            <ol className="days">
              {arr(farm.days).map((d, i) => (
                <li key={i} className="reveal"><span className="days__n">Day {i + 1}</span><h3>{d.title}</h3><p><Inline text={d.text} /></p></li>
              ))}
            </ol>
            {farmJourney && (
              <div className="farmstay__ctas reveal">
                {farm.exploreLabel && <SiteLink to={`/tour/${farmJourney.slug}`} label={farmJourney.title} className="pill pill--solid">{farm.exploreLabel} <span className="arrow">↗</span></SiteLink>}
                {farm.requestLabel && <SiteLink to="/#plan" className="pill pill--ghost" onClick={() => setJourney(farmJourney.title)}>{farm.requestLabel}</SiteLink>}
              </div>
            )}
          </div>
        </section>

        {/* ============ 9. PARTNERS (B2B) ============ */}
        <section className="partners" id="partners">
          <div className="partners__band">
            <div className="partners__cards">
              {arr(part.cards).map((c, i) => (
                <article className="pcard" key={i}>
                  {c.img && <figure className="clip-reveal"><img src={c.img} alt={c.alt} loading="lazy" /></figure>}
                  <h3>{c.title}</h3>
                  <p className="caps">{c.caption}</p>
                </article>
              ))}
            </div>
            <div className="partners__intro">
              <h2 className="script-title reveal">{part.title}</h2>
              <p className="reveal"><Inline text={part.intro} /></p>
            </div>
          </div>
          {arr(part.more).length > 0 && (
            <div className="partners__more">
              {arr(part.more).map((m, i) => (
                <article className="reveal" key={i}>
                  <span className="num">{pad(arr(part.cards).length + i + 1)}</span>
                  <h3>{m.title}</h3>
                  <p><Inline text={m.text} /></p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* ============ 9b. OUR HOTELS (B2B) ============ */}
        {h.hotels && <Hotels t={h.hotels} />}

        {/* ============ 10. GUIDE ============ */}
        <section className="guide" id="guide">
          <div className="guide__head">
            <h2 className="mega mega--ghost" data-px="-10">{guide.word1}</h2>
            <h2 className="mega mega--solid mega--hub" data-px="8">{guide.word2}</h2>
          </div>
          <div className="guide__grid">
            {arr(guide.cards).map((c, i) => (
              <article className="gcard reveal" key={i}>
                <span className="num">{roman(i + 1)}</span>
                <h3>{c.title}</h3>
                {c.text && <p><Inline text={c.text} /></p>}
                {arr(c.bullets).length > 0 && <ul className="ticks">{c.bullets.map((b, n) => <li key={n}>{b}</li>)}</ul>}
              </article>
            ))}
            <article className="gcard gcard--calc reveal" id="sdf">
              <span className="num">{roman(sdfCardNo)}</span>
              <h3>{guide.sdfTitle}</h3>
              {guide.sdfNote && <p className="small"><Inline text={guide.sdfNote} /></p>}
              <SdfCalculator rates={site.sdf} />
              {guide.sdfFine && <p className="fine"><Inline text={guide.sdfFine} /></p>}
            </article>
          </div>
        </section>

        {/* ============ 11. PLAN — 5 step form ============ */}
        <section className="plan" id="plan" data-theme="dark">
          <div className="plan__bg">{plan.bg && <img src={plan.bg} alt="" loading="lazy" data-py="-10" />}</div>
          <div className="plan__inner">
            <div className="plan__intro">
              <p className="eyebrow eyebrow--light">{plan.eyebrow}</p>
              <h2 className="title title--light"><Inline text={plan.title} /></h2>
              <p><Inline text={plan.intro} /></p>
            </div>
            <Planner
              key={prefill?.key || 'planner'}   // starts afresh with the journey's answers
              prefill={prefill}
              p={plan}
              journeys={journeys}
              journey={journey} setJourney={setJourney}
              tier={tier} setTier={setTier}
              citizenship={citizenship} setCitizenship={setCitizenship}
            />
          </div>
        </section>

        {/* ============ 11b. AFFILIATIONS ============ */}
        {h.affiliations && <Affiliations t={h.affiliations} />}

        {/* ============ 12. CONTACT ============ */}
        {h.contact?.show && <Contact c={h.contact} s={settings || {}} />}
      </main>
    </div>
  );
}
