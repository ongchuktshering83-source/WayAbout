/* =========================================================
   Home page (was index.html + js/main.js)
   ========================================================= */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSite } from '../site/SiteContext.jsx';
import { useData } from '../site/DataContext.jsx';
import { usePage, useReveals } from '../hooks/usePage.js';
import { clamp, ease, money, plural, sdf, toInt } from '../lib/util.js';
import { api } from '../lib/api.js';
import SiteLink from '../components/SiteLink.jsx';
import RailSection from '../components/RailSection.jsx';
import { SideTools } from '../components/Chrome.jsx';

/* words that light up one by one as you scroll */
function Words({ text, burn = false }) {
  return text.split(/\s+/).filter(Boolean).map((w, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className="w" data-burn={burn && /^(burning|bright)$/i.test(w.replace(/[^a-z]/gi, '')) ? '1' : undefined}>{w}</span>
    </Fragment>
  ));
}

const POEM = ['Tyger! Tyger! burning bright', 'In the forest of the night;', 'What immortal hand or eye', 'Could frame thy fearful symmetry?'];
const MANIFESTO = 'True travel is not measured in checkboxes, but in deep, silent connections. We take global travellers down unseen paths into the heart of remote village life, to step away from modern chaos and work with the earth. Away from city lights, we discover that harmony is found not in accumulating more, but in nurturing a beautiful, quiet life with little desire and total happiness.';

const EXPERIENCES = [
  { img: 'snow-peak', alt: 'Snow-dusted Himalayan peak above forested ridges', label: 'villages', title: 'Unseen Paths & Remote Villages', text: 'Custom expeditions mapping untouched valleys, hidden ridge lines and centuries-old architectural enclaves far beyond the traditional circuits.' },
  { img: 'golden-terraces', alt: 'Golden harvest terraces in a mountain valley', label: 'harvest', tall: true, title: 'Tropical & Alpine Agro-Tourism', text: 'Work side by side with farming families, harvest organic mountain produce and live authentic village life.' },
  { img: 'temple-altar', alt: 'Buddhist statue beneath hanging silk offerings in a temple', label: 'peace', title: 'The Peace & Minimalist Luxury Sanctuary', text: 'Digital detox, private meditation in ancient monasteries, traditional hot stone baths and zero urban noise. Happiness through simplified desires.' },
  { img: 'misty-dzong', alt: 'A dzong emerging from morning mist among forested hills', label: 'gelephu', tall: true, title: 'Gelephu MICE & Corporate Logistics', text: 'Executive-grade ground handling, high-security transfers and institutional compliance for funds and boards exploring the Gelephu Mindfulness City.' }
];

const FILTERS = [['all', 'All'], ['wellness', 'Wellness'], ['cultural', 'Cultural'], ['festival', 'Festivals'], ['adventure', 'Adventure'], ['agricultural', 'Agricultural']];

const FARM_DAYS = [
  ['The hearth & the spirit', 'Drive south as alpine pine forest plunges into warm, terraced valleys. Butter tea (suja) with your host family, then learn to brew Ara by the kitchen hearth before a farm-to-table dinner.'],
  ['The golden threshing ritual', 'Step into shimmering rice terraces to hand-reap and thresh with the community, then share a field lunch packed in hand-woven bamboo baskets (bangchung).'],
  ['Festival blessings & bamboo swings', 'Receive a red tika blessing from village elders during the autumn festival, ride the giant communal bamboo swings, and feast in a courtyard glowing with clay oil lamps.'],
  ['Citrus groves & midnight smoke kilns', 'Pluck sun-ripened Tsirang oranges, walk the shaded cardamom glades at dusk, and sit with farmers by a wood-fired kiln roasting black cardamom.'],
  ['The organic bounty', 'Pack the morning crop, browse the Damphu market for wild honey and spices, receive a khadar blessing scarf, then depart north via Paro, or south via Gelephu Mindfulness City and Bagdogra.']
];

const TIER_MAP = { farmhouse: 'Authentic upgraded farmhouses', boutique: 'Boutique 5-star properties', luxury: 'Ultra-luxury Aman / Six Senses' };

/* ---------------- SDF calculator ---------------- */
function SdfCalculator() {
  const [f, setF] = useState({ nat: 'intl', nights: '6', adults: '2', kids: '0', infants: '0' });
  const set = e => setF(s => ({ ...s, [e.target.name]: e.target.value }));
  const intl = f.nat === 'intl';
  const nights = toInt(f.nights), adults = toInt(f.adults), kids = toInt(f.kids), infants = toInt(f.infants);
  const total = sdf({ nights, adults, kids, intl });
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

/* ---------------- 5-step planner ---------------- */
function Planner({ journeys, journey, setJourney, tier, setTier, citizenship, setCitizenship }) {
  const formRef = useRef(null);
  const [cur, setCur] = useState(0);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  const [invalid, setInvalid] = useState({});
  const [sending, setSending] = useState(false);
  const last = 4;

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

  return (
    <form className={`planner${cur > 0 ? ' step-gt1' : ''}${done != null ? ' is-done' : ''}`} id="planner" ref={formRef} noValidate onSubmit={e => e.preventDefault()}>
      <div className="planner__steps" aria-hidden="true">
        {[0, 1, 2, 3, 4].map(i => <span key={i} className={i <= cur ? 'is-active' : undefined}>{i + 1}</span>)}
      </div>
      <div className="planner__bar"><span style={{ width: `${(cur + 1) * 20}%` }} /></div>

      <fieldset className={stepCls(0)} data-step="1">
        <legend>Core logistics</legend>
        <label className="field">Desired travel date<input type="date" name="date" /></label>
        <div className="field">Duration of stay
          <div className="opts">
            <label><input type="radio" name="duration" value="4-7 days" defaultChecked /><span>4–7 days</span></label>
            <label><input type="radio" name="duration" value="8-12 days" /><span>8–12 days</span></label>
            <label><input type="radio" name="duration" value="2 weeks+" /><span>2 weeks +</span></label>
          </div>
        </div>
        <div className="field">Travelling as
          <div className="opts">
            {['Solo', 'Couple', 'Family', 'Private group'].map(g => (
              <label key={g}><input type="radio" name="group" value={g} defaultChecked={g === 'Couple'} /><span>{g}</span></label>
            ))}
          </div>
        </div>
        <label className="field">Entry gateway
          <select name="gateway" defaultValue="Bangkok">
            {['Bangkok', 'Delhi', 'Singapore', 'Kathmandu', 'Kolkata', 'Not sure yet'].map(g => <option key={g}>{g}</option>)}
          </select>
        </label>
        <label className="toggle"><input type="checkbox" name="tickets" /><span />Please arrange and issue my Drukair / Bhutan Airlines tickets</label>
      </fieldset>

      <fieldset className={stepCls(1)} data-step="2">
        <legend>Pace &amp; geography</legend>
        <div className="field">Journey pace
          <div className="opts">
            {['Leisurely', 'Culturally deep', 'Physically challenging'].map(p => (
              <label key={p}><input type="radio" name="pace" value={p} defaultChecked={p === 'Leisurely'} /><span>{p}</span></label>
            ))}
          </div>
        </div>
        <div className="field">Regions
          <div className="opts">
            {['Western valleys', 'Central valleys', 'Remote eastern bush'].map(r => (
              <label key={r}><input type="checkbox" name="region" value={r} defaultChecked={r === 'Western valleys'} /><span>{r}</span></label>
            ))}
          </div>
        </div>
        <label className="field">Journey of interest
          <select name="journey" id="journeySelect" value={journey} onChange={e => setJourney(e.target.value)}>
            <option value="">Fully bespoke</option>
            {journeys.map(j => <option key={j.slug} value={j.title}>{j.title}</option>)}
          </select>
        </label>
      </fieldset>

      <fieldset className={stepCls(2)} data-step="3">
        <legend>Hospitality tier</legend>
        <div className="opts opts--stack">
          {[
            ['Authentic upgraded farmhouses', 'Authentic upgraded farmhouses', 'Mud-and-wood homesteads with modern comforts'],
            ['Boutique 5-star properties', 'Boutique 5-star properties', 'Intimate lodges and design hotels'],
            ['Ultra-luxury Aman / Six Senses', 'Ultra-luxury portfolios', 'Amankora, Six Senses and Pemako']
          ].map(([value, label, note]) => (
            <label key={value}>
              <input type="radio" name="tier" value={value} checked={tier === value} onChange={() => setTier(value)} />
              <span>{label}<small>{note}</small></span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={stepCls(3)} data-step="4">
        <legend>Immersive add-ons</legend>
        <div className="opts opts--grid">
          {['Private monastic blessings', 'Private helicopter transfers', 'Traditional hot stone bathing', 'Private archery lessons', 'Specialist academic guides'].map(a => (
            <label key={a}><input type="checkbox" name="addon" value={a} /><span>{a}</span></label>
          ))}
        </div>
      </fieldset>

      <fieldset className={stepCls(4)} data-step="5">
        <legend>Your details</legend>
        <label className="field">Full name<input type="text" name="name" autoComplete="name" required className={invalid.name ? 'is-invalid' : undefined} /></label>
        <label className="field">Email address<input type="email" name="email" autoComplete="email" required className={invalid.email ? 'is-invalid' : undefined} /></label>
        <label className="field">Phone number<input type="tel" name="phone" autoComplete="tel" inputMode="tel" placeholder="+975 17 123 456" className={invalid.phone ? 'is-invalid' : undefined} /></label>
        <label className="field">Primary citizenship
          <select name="citizenship" value={citizenship} onChange={e => setCitizenship(e.target.value)}>
            <option value="intl">International passport</option>
            <option value="in">Indian national</option>
          </select>
        </label>
        <p className="consent">
          We use these details only to prepare your journey proposal and reply to you. We will not add you to our newsletter.
          See our <SiteLink to="/privacy" label="Privacy policy">Privacy policy</SiteLink>.
        </p>
      </fieldset>

      <div className={`step step--done${done != null ? ' is-active' : ''}`} data-step="done">
        <p className="eyebrow eyebrow--light">Tashi Delek</p>
        <h3 id="doneTitle">{done ? `Thank you, ${done}.` : 'Thank you.'}</h3>
        <p>We have received your bespoke itinerary preferences. A dedicated luxury travel designer is reviewing your pace, accommodation preferences and curated experiences. Expect your initial travel blueprint and quotation within 24 to 48 hours.</p>
        <p className="sig">The Curators, Wayabout Bhutan</p>
      </div>

      <p className="planner__error" id="plannerError" role="alert">{err}</p>
      <div className="planner__nav">
        <button type="button" className="pill pill--ghost-light" id="prevStep" onClick={() => cur > 0 && go(cur - 1)}>Back</button>
        <button type="button" className="pill pill--solid-light" id="nextStep" onClick={next} disabled={sending}>
          {cur === last
            ? <>{sending ? 'Sending…' : 'Send enquiry'} <span className="arrow">↗</span></>
            : <>Next <span className="arrow">→</span></>}
        </button>
      </div>
    </form>
  );
}

/* ---------------- page ---------------- */
export default function Home() {
  usePage('page-home', 'Wayabout Bhutan | Unseen paths, remote villages, timeless serenity',
    "Wayabout Bhutan is a boutique Destination Management Company leading discerning travellers into Bhutan's unseen valleys, remote villages and quiet luxury.");
  const { finishLoad, onLoaded, onScrollFrame, setHeaderTop, updateHeader } = useSite();
  const { journeys } = useData();
  const { search } = useLocation();
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const expRailScroll = useRef(() => {});

  /* filter chips */
  const [filter, setFilter] = useState('all');

  /* planner fields that other parts of the site can prefill */
  const [journey, setJourney] = useState('');
  const [tier, setTier] = useState(TIER_MAP.boutique);
  const [citizenship, setCitizenship] = useState('intl');
  // arriving from a journey page: /?journey=slug&tier=…&nat=…#plan
  useEffect(() => {
    const p = new URLSearchParams(search);
    const j = journeys.find(x => x.slug === p.get('journey'));
    if (j) setJourney(j.title);
    if (TIER_MAP[p.get('tier')]) setTier(TIER_MAP[p.get('tier')]);
    if (p.get('nat') === 'in' || p.get('nat') === 'intl') setCitizenship(p.get('nat'));
  }, [search, journeys]);

  /* hero video drives the loader */
  useEffect(() => {
    const video = videoRef.current;
    let t;
    const ready = () => { t = setTimeout(finishLoad, 400); };
    if (video.readyState >= 3) ready(); else video.addEventListener('canplay', ready, { once: true });
    onLoaded(() => { const p = video.play(); if (p && p.catch) p.catch(() => {}); });
    return () => { clearTimeout(t); video.removeEventListener('canplay', ready); };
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
        panel.querySelector('img').style.transform = `translateX(${-8 - c * 8}%)`;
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
      body.classList.toggle('at-footer', !!footer && footer.getBoundingClientRect().top < H - 40);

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
          <span className="jcard__n">{String(i + 1).padStart(2, '0')}</span>
          <span className="jcard__view" aria-hidden="true">↗</span>
          <span className="jcard__cta" aria-hidden="true">explore journey</span>
        </figure>
        <h3>{j.title}</h3>
        <p className="jcard__meta">{j.themeLabel} · {j.duration}</p>
      </SiteLink>
    );
  }), [journeys, filter]);

  return (
    <div ref={rootRef}>
      <SideTools />
      <main id="top">

        {/* ============ 1. HERO — video shrinks on scroll ============ */}
        <section className="hero" id="hero" data-theme="dark">
          <div className="hero__sticky">
            <div className="hero__words" aria-hidden="true">
              <span className="hw hw--a">unseen</span>
              <span className="hw hw--b">paths.</span>
              <span className="hw hw--c">timeless</span>
              <span className="hw hw--d">serenity.</span>
            </div>
            <div className="hero__media" id="heroMedia">
              <video id="heroVideo" ref={videoRef} autoPlay muted loop playsInline preload="auto" poster="/assets/img/hero-poster.jpg">
                <source src="/assets/video/hero.mp4" type="video/mp4" />
              </video>
              <div className="hero__shade" />
            </div>
            <div className="hero__content" id="heroContent">
              <h1 className="sr-only">Wayabout Bhutan</h1>
              <img src="/assets/img/logo.png" alt="Wayabout Bhutan" className="hero__logo" />
              <p className="hero__tag">Unseen paths, remote villages, timeless serenity.</p>
            </div>
            <div className="hero__cue" id="heroCue">
              <span className="hero__cue-line" />
              <span>Scroll down<br />to begin the journey</span>
            </div>
            <p className="hero__caption" id="heroCaption">Kingdom of Bhutan &nbsp;·&nbsp; land of the thunder dragon</p>
          </div>
        </section>

        {/* ============ 2. POEM ============ */}
        <section className="poem" id="poem">
          <div className="poem__sticky">
            <div className="poem__ghost" aria-hidden="true"><span>Taktsang · Tiger&apos;s Nest · Taktsang · Tiger&apos;s Nest ·</span></div>
            <div className="poem__body">
              <p className="eyebrow">The Tyger</p>
              <blockquote className="poem__verse" id="poemVerse">
                {POEM.map(line => <p key={line}><Words text={line} burn /></p>)}
              </blockquote>
              <p className="poem__cite">William Blake, 1794</p>
            </div>
            <div className="poem__legend" id="poemLegend">
              <span className="poem__legend-mark">✦</span>
              <p>Legend tells of Guru Rinpoche flying to a cliff above the Paro valley on the back of a tigress. The monastery that clings there today, Taktsang (the Tiger&apos;s Nest), is where our journeys reach their summit.</p>
            </div>
          </div>
        </section>

        {/* ============ 3. STATEMENT — side-to-side typography ============ */}
        <section className="statement" aria-label="Brand statement">
          <div className="statement__row statement__row--1">
            <h2 className="mega mega--ghost" data-px="-12">Look</h2>
            <span className="statement__small" data-px="6">beyond the corridors.</span>
            <figure className="strip strip--right" data-px="10"><img src="/assets/img/punakha-riverside.jpg" alt="Punakha Dzong rising above the trees beside the Mo Chhu river" loading="lazy" /></figure>
          </div>
          <figure className="strip strip--full" data-px="-8"><img src="/assets/img/golden-terraces.jpg" alt="Golden rice terraces and farmhouses under forested mountains" loading="lazy" /></figure>
          <div className="statement__row statement__row--2">
            <span className="mega mega--ghost mega--right" data-px="14">find</span>
          </div>
          <p className="mega mega--solid" data-px="-6">true stillness.</p>
        </section>

        {/* ============ 4. ABOUT ============ */}
        <section className="about" id="about">
          <div className="about__grid">
            <div className="about__text">
              <p className="eyebrow reveal">Executive profile</p>
              <h2 className="title reveal">The architects of conscious luxury in the last Shangri-La</h2>
              <p className="lead reveal">Wayabout Bhutan is a boutique Destination Management Company bridging global luxury operators and the kingdom&apos;s most serene, unexplored landscapes.</p>
              <p className="reveal">Founded by a 30-year veteran of Bhutanese travel finance, we turn decades of regulatory, monetary and logistical expertise into a frictionless partnership. While standard operators stay anchored in crowded tourist corridors, we lead travellers into unseen valleys, sub-tropical farming communities and pristine alpine settlements, where they trade the noise of modern life for slow living, village friendships, agro-tourism and authentic inner peace.</p>
              <p className="reveal">From private audiences in sacred monasteries to seamless helicopter valley transfers, every detail is managed with absolute precision, so Bhutan is experienced not as an onlooker, but through intimate encounters that linger long after the journey home.</p>
            </div>
            <figure className="about__media clip-reveal">
              <img src="/assets/img/prayer-wheels.jpg" alt="Elders resting beside a row of prayer wheels at a temple in Thimphu" loading="lazy" data-py="-8" />
              <figcaption>Prayer wheels, Thimphu</figcaption>
            </figure>
          </div>
          <ul className="stats">
            <li className="reveal"><strong data-count="30">30</strong><span>years in Bhutanese travel finance</span></li>
            <li className="reveal"><strong data-count={journeys.length}>{journeys.length}</strong><span>signature journeys</span></li>
            <li className="reveal"><strong data-count="4">4</strong><span>experiential portfolios</span></li>
            <li className="reveal"><strong>24–48<small>h</small></strong><span>to your bespoke travel blueprint</span></li>
          </ul>
        </section>

        {/* ============ 5. PORTFOLIOS — sideways rail ============ */}
        <RailSection
          id="experiencesRail" sectionId="experiences" className="portfolios"
          ariaLabel="Experiences, scroll sideways" prevLabel="Previous experiences" nextLabel="Next experiences"
          onRailScroll={() => expRailScroll.current()}
          head={
            <div className="rail-head__text">
              <p className="eyebrow">Experiences</p>
              <h2 className="panel__title">four ways to <em>slow</em> down</h2>
              <p>Specialised experiential portfolios, designed far beyond the traditional tourist circuit.</p>
            </div>
          }
        >
          {EXPERIENCES.map((x, i) => (
            <article key={x.title} className={`panel panel--card${x.tall ? ' panel--tall' : ''}`}>
              <figure><img src={`/assets/img/${x.img}.jpg`} alt={x.alt} loading="lazy" /></figure>
              <span className={`panel__label${x.tall ? ' panel__label--v' : ''}`} aria-hidden="true">{x.label}</span>
              <div className="panel__copy">
                <span className="num">{String(i + 1).padStart(2, '0')}</span>
                <h3>{x.title}</h3>
                <p>{x.text}</p>
              </div>
            </article>
          ))}
        </RailSection>

        {/* ============ 6. MANIFESTO ============ */}
        <section className="manifesto" data-theme="dark">
          <p className="eyebrow eyebrow--light">Our manifesto</p>
          <blockquote className="manifesto__quote" id="manifesto"><Words text={MANIFESTO} /></blockquote>
        </section>

        {/* ============ 7. JOURNEYS — sideways rail ============ */}
        <RailSection
          id="journeyRail" sectionId="journeys" className="journeys" trackClassName="journeys__track"
          ariaLabel="Signature journeys, scroll sideways" prevLabel="Previous journeys" nextLabel="Next journeys"
          resetKey={filter}
          head={
            <div className="rail-head__text">
              <p className="eyebrow">Signature journeys</p>
              <h2 className="journeys__title">the itinerary library</h2>
              <div className="chips" role="group" aria-label="Filter journeys by theme">
                {FILTERS.map(([key, label]) => (
                  <button key={key} type="button" className={`chip${filter === key ? ' is-active' : ''}`} onClick={() => setFilter(key)}>{label}</button>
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
              <img src="/assets/img/golden-terraces.jpg" alt="Golden rice terraces in a Bhutanese valley at harvest" loading="lazy" data-py="-6" />
              <span className="farmstay__badge">5 days<br /><em>Tsirang</em></span>
            </div>
          </div>
          <div className="farmstay__content">
            <p className="eyebrow reveal">Tsirang pure farmstay immersion</p>
            <h2 className="title reveal">No resorts.<br />No filters.</h2>
            <p className="lead reveal">Live, work and feast alongside local families in authentic multi-generational mud-and-wood homesteads. Raw culture, mud and golden harvest rituals. 100% organic Bhutanese farm life.</p>
            <ol className="days">
              {FARM_DAYS.map(([t, d], i) => (
                <li key={t} className="reveal"><span className="days__n">Day {i + 1}</span><h3>{t}</h3><p>{d}</p></li>
              ))}
            </ol>
            <div className="farmstay__ctas reveal">
              <SiteLink to="/tour/tsirang-pure-farmstay" label="Tsirang Pure Farmstay Immersion" className="pill pill--solid">Explore the full stay <span className="arrow">↗</span></SiteLink>
              <SiteLink to="/#plan" className="pill pill--ghost" onClick={() => setJourney('Tsirang Pure Farmstay Immersion')}>Request this stay</SiteLink>
            </div>
          </div>
        </section>

        {/* ============ 9. PARTNERS (B2B) ============ */}
        <section className="partners" id="partners">
          <div className="partners__band">
            <div className="partners__cards">
              <article className="pcard">
                <figure className="clip-reveal"><img src="/assets/img/palace-archery.jpg" alt="A traditional palace beside an archery ground, framed by forest" loading="lazy" /></figure>
                <h3>Travel-finance mastery</h3>
                <p className="caps">30 years of RMA compliance &amp; tourism taxation</p>
              </article>
              <article className="pcard">
                <figure className="clip-reveal"><img src="/assets/img/dzong-dance.jpg" alt="Dancers circling a dzong courtyard during a festival" loading="lazy" /></figure>
                <h3>True white-label integrity</h3>
                <p className="caps">your brand, from tarmac to farewell</p>
              </article>
            </div>
            <div className="partners__intro">
              <h2 className="script-title reveal">Trust</h2>
              <p className="reveal">For global luxury operators, a partnership built on institutional-grade safety. A native Bhutanese founder with three decades navigating multicurrency flows means every transaction, visa and fee is handled without friction.</p>
            </div>
          </div>
          <div className="partners__more">
            <article className="reveal">
              <span className="num">03</span>
              <h3>Zero-friction visa &amp; SDF</h3>
              <p>Immediate processing of the Sustainable Development Fee and careful, prompt handling of tourist visa applications, so overseas partners never deal with Bhutanese paperwork themselves.</p>
            </article>
            <article className="reveal">
              <span className="num">04</span>
              <h3>Wholesale network trust</h3>
              <p>High-integrity relationships with Bhutan&apos;s finest luxury resorts, historic eco-lodges and private transport providers, unlocking optimised net rates.</p>
            </article>
            <article className="reveal">
              <span className="num">05</span>
              <h3>Seamless arrivals</h3>
              <p>Tell us your entry gateway (Bangkok, Delhi, Singapore, Kathmandu or Kolkata) and we can arrange and issue Drukair and Bhutan Airlines tickets for you.</p>
            </article>
          </div>
        </section>

        {/* ============ 10. GUIDE ============ */}
        <section className="guide" id="guide">
          <div className="guide__head">
            <h2 className="mega mega--ghost" data-px="-10">traveller&apos;s</h2>
            <h2 className="mega mega--solid mega--hub" data-px="8">hub.</h2>
          </div>
          <div className="guide__grid">
            <article className="gcard reveal">
              <span className="num">i</span>
              <h3>Dress for the Dzongs</h3>
              <p>Fortresses and temples ask for modest dress: long sleeves, long trousers or skirts, and no hats inside. Your guide will wear the traditional gho or kira and can help you choose an appropriate outfit.</p>
            </article>
            <article className="gcard reveal">
              <span className="num">ii</span>
              <h3>High-altitude advice</h3>
              <p>Mountain passes and treks often exceed 3,000 metres. Take the first days slowly, hydrate well, and carry travel insurance that covers emergency medical evacuation at altitude.</p>
            </article>
            <article className="gcard reveal">
              <span className="num">iii</span>
              <h3>The farmstay packing list</h3>
              <ul className="ticks">
                <li>Three sets of old clothes for mud, smoke and citrus sap</li>
                <li>Warm socks or slippers for wooden farmhouse floors</li>
                <li>Trail runners or rubber boots for wet terraces</li>
                <li>A headlamp for dark village paths and midnight kilns</li>
              </ul>
            </article>
            <article className="gcard gcard--calc reveal" id="sdf">
              <span className="num">iv</span>
              <h3>Sustainable Development Fee</h3>
              <p className="small">Estimate the government fee for your party. Children 6–12 receive 50% off; children 5 and under are exempt.</p>
              <SdfCalculator />
              <p className="fine">USD 100 per night (international) or INR 1,200 per night (Indian nationals), per guest. Rates are set by the Department of Tourism and may be revised.</p>
            </article>
          </div>
        </section>

        {/* ============ 11. PLAN — 5 step form ============ */}
        <section className="plan" id="plan" data-theme="dark">
          <div className="plan__bg"><img src="/assets/img/snow-peak.jpg" alt="" loading="lazy" data-py="-10" /></div>
          <div className="plan__inner">
            <div className="plan__intro">
              <p className="eyebrow eyebrow--light">Custom trip planner</p>
              <h2 className="title title--light">Craft your journey to the Thunder Dragon Kingdom</h2>
              <p>Five short steps. A dedicated travel designer will send your bespoke blueprint and quotation within 24 to 48 hours.</p>
            </div>
            <Planner
              journeys={journeys}
              journey={journey} setJourney={setJourney}
              tier={tier} setTier={setTier}
              citizenship={citizenship} setCitizenship={setCitizenship}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
