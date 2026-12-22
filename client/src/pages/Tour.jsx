/* =========================================================
   Single journey page: /tour/:slug   (was tour.html + js/tour.js)
   Hero, gallery rail, day-by-day accordion with route photos,
   farmstay extras and the estimate panel.
   ========================================================= */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSite } from '../site/SiteContext.jsx';
import { useData, useTitle } from '../site/DataContext.jsx';
import { usePage, useReveals } from '../hooks/usePage.js';
import { money, plural, priceIn, reduced, sdf, toInt } from '../lib/util.js';
import { api } from '../lib/api.js';
import SiteLink from '../components/SiteLink.jsx';
import RailSection from '../components/RailSection.jsx';
import { altFor } from '../lib/images.js';
import Inline from '../components/Inline.jsx';

export function MissingJourney() {
  const { finishLoad, setHeaderTop } = useSite();
  const m = useData().tour?.missing || {};
  usePage('page-tour', useTitle('Journey not found'));
  useEffect(() => { setHeaderTop(() => false); finishLoad(); }, [setHeaderTop, finishLoad]);
  return (
    <main id="top">
      <section className="tmissing">
        <p className="eyebrow">{m.eyebrow}</p>
        <h1 className="title">{m.title}</h1>
        <p><Inline text={m.text} /></p>
        {m.button && <SiteLink to="/#journeys" label={m.eyebrow} className="pill pill--solid">{m.button} <span className="arrow">↗</span></SiteLink>}
      </section>
    </main>
  );
}

/* Photos from the journey crossfade every 4 seconds. Opening a day (or
   picking a stop) jumps to that day's photo and restarts the timer. */
function useSlideshow(count) {
  const [cur, setCur] = useState(0);
  const [tick, setTick] = useState(0);   // bump to restart the timer
  const paused = useRef(false);
  useEffect(() => {
    if (reduced || count < 2) return undefined;
    const t = setInterval(() => {
      if (!paused.current && !document.hidden) setCur(c => (c + 1) % count);
    }, 4000);
    return () => clearInterval(t);
  }, [count, tick]);
  const show = n => { setCur(((n % count) + count) % count); setTick(t => t + 1); };
  return { cur, show, paused };
}

function Estimate({ j, e, rates }) {
  // starts on the journey's own stay when one is set (a farmstay on farmhouses), else the second tier
  const startTier = j.tiers.find(t => t.id === j.defaultTier) || j.tiers[1] || j.tiers[0];
  const [f, setF] = useState({ nat: 'intl', tier: startTier.id, adults: '2', kids: '0', infants: '0' });
  const set = e => setF(s => ({ ...s, [e.target.name]: e.target.value }));
  const intl = f.nat === 'intl';
  // live USD → INR conversion for journeys that ask for it (blueprint §10A)
  const { site } = useData();
  const [rate, setRate] = useState(null);
  useEffect(() => { if (j.liveExchange && !intl && !rate) api.rates().then(r => setRate(r.usdInr)).catch(() => {}); }, [j.liveExchange, intl, rate]);
  const live = j.liveExchange && !intl ? rate : null;
  const adults = Math.max(1, toInt(f.adults)), kids = toInt(f.kids), infants = toInt(f.infants);
  const nights = j.nights;
  const tier = j.tiers.find(t => t.id === f.tier) || j.tiers[0];
  const fee = sdf({ nights, adults, kids, intl }, rates);
  // accommodation modifier = per-night delta × nights (blueprint §10B)
  const perNight = priceIn(tier.usdPerNight, tier.inrPerNight, intl, live);
  const acc = perNight == null ? null : perNight * nights;
  const base = priceIn(j.baseUsd, j.baseInr, intl, live);
  const guests = adults + kids + infants;
  const known = fee + (acc || 0) + (base || 0);
  // the planner on the home page fills in what it can from these (journey, tier, passport, who is travelling)
  const choice = `journey=${encodeURIComponent(j.slug)}&tier=${tier.id}&nat=${intl ? 'intl' : 'in'}&adults=${adults}&kids=${kids}&infants=${infants}`;
  const requestTo = `/?${choice}#plan`;
  // or book straight away: checkout starts with the same choices
  const bookTo = `/checkout?${choice}`;

  return (
    <form className="estimate" id="estimateForm" onSubmit={e => e.preventDefault()}>
      <div className="seg" role="radiogroup" aria-label="Passport">
        <label><input type="radio" name="nat" value="intl" checked={intl} onChange={set} /><span>{e.intl}</span></label>
        <label><input type="radio" name="nat" value="in" checked={!intl} onChange={set} /><span>{e.india}</span></label>
      </div>
      <div className="field">{e.tier}
        <div className="opts opts--stack">
          {j.tiers.map(t => (
            <label key={t.id}><input type="radio" name="tier" value={t.id} checked={f.tier === t.id} onChange={set} /><span>{t.label}<small>{t.note}</small></span></label>
          ))}
        </div>
      </div>
      <div className="calc__grid">
        <label>{e.adults}<input type="number" name="adults" min="1" max="30" value={f.adults} onChange={set} /></label>
        <label>{e.kids}<input type="number" name="kids" min="0" max="30" value={f.kids} onChange={set} /></label>
        <label>{e.infants}<input type="number" name="infants" min="0" max="30" value={f.infants} onChange={set} /></label>
      </div>
      <div className="estimate__lines" id="estimateLines" aria-live="polite">
        <div className="estimate__line"><span>{e.sdfLine} · {plural(guests, 'guest')} × {plural(nights, 'night')}</span><b>{money(fee, intl)}</b></div>
        <div className="estimate__line"><span>{tier.label}</span><b>{acc == null ? e.onRequest : `+ ${money(acc, intl)}`}</b></div>
        <div className="estimate__line"><span>{e.journeyLine}</span><b>{base == null ? e.onRequest : money(base, intl)}</b></div>
        <div className="estimate__line estimate__line--total"><span>{acc == null || base == null ? e.feeOnly : e.total}</span><b>{money(known, intl)}</b></div>
      </div>
      {live && <p className="fine">{(site.exchange?.note || 'Converted from USD at today’s rate: 1 USD = ₹{rate}').replace('{rate}', live.toFixed(2))}</p>}
      {e.fine && <p className="fine"><Inline text={e.fine} /></p>}
      <div className="estimate__ctas">
        <SiteLink to={requestTo} label="Plan your journey" className="pill pill--solid-light" id="requestBtn">{e.cta} <span className="arrow">↗</span></SiteLink>
        <SiteLink to={bookTo} label="Reserve your journey" className="pill pill--ghost-light" id="bookBtn">{e.book || 'Book directly'} <span className="arrow">↗</span></SiteLink>
      </div>
    </form>
  );
}

/* A soft blurred strip behind each line of the hero text, so the words read on
   any photo while the photo itself stays sharp. Lines are measured, because
   where the title wraps depends on the screen. */
function WordBlur({ contentRef }) {
  const [lines, setLines] = useState([]);
  useLayoutEffect(() => {
    const box = contentRef.current;
    let alive = true;
    const measure = () => {
      if (!alive) return;
      const out = [];
      [...box.children].forEach(el => {
        const own = el.getBoundingClientRect();
        const size = parseFloat(getComputedStyle(el).fontSize);
        const range = document.createRange();
        range.selectNodeContents(el);
        const rows = [];
        [...range.getClientRects()].filter(r => r.width > 1).forEach(r => {
          const mid = (r.top + r.bottom) / 2, row = rows.find(x => Math.abs(x.mid - mid) < size * 0.4);
          if (row) { row.left = Math.min(row.left, r.left); row.right = Math.max(row.right, r.right); }
          else rows.push({ mid, left: r.left, right: r.right });
        });
        // the title's lines sit close together; small text needs a little more room
        const title = el.tagName === 'H1';
        const half = title ? size * 0.46 : size * 0.8, fy = title ? 12 : 8, fx = title ? 22 : 16;
        rows.forEach(r => out.push({
          // relative to the element, so the fade-in movement does not matter
          left: box.offsetLeft + el.offsetLeft + r.left - own.left - fx,
          top: box.offsetTop + el.offsetTop + r.mid - own.top - half - fy,
          width: r.right - r.left + fx * 2, height: (half + fy) * 2, '--fx': `${fx * 1.5}px`, '--fy': `${fy * 2}px`
        }));
      });
      setLines(out);
    };
    measure();
    document.fonts?.ready.then(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(box.parentElement);
    return () => { alive = false; ro.disconnect(); };
  }, [contentRef]);
  return lines.map((style, i) => <span key={i} className="thero__blur" style={style} aria-hidden="true" />);
}

function Journey({ j, next }) {
  const { finishLoad, setHeaderTop, scrollToEl } = useSite();
  const { places, tour: T = {}, site = {} } = useData();
  const H = T.hero || {}, F = T.facts || {}, I = T.intro || {}, G = T.gallery || {}, IT = T.itinerary || {};
  const X = T.extras || {}, E = T.estimate || {}, N = T.next || {};
  const brand = String(site.meta?.suffix ?? '| Wayabout Bhutan').replace(/^\s*[|·–-]\s*/, '');
  usePage('page-tour', useTitle(j.title), `${j.title}: ${j.concept} ${j.duration}.${brand ? ` A ${brand} signature journey.` : ''}`);
  const rootRef = useRef(null);
  const heroRef = useRef(null);
  const heroImgRef = useRef(null);
  const heroTextRef = useRef(null);
  const dayRefs = useRef([]);

  /* route data */
  const start = j.start || (j.slug === 'tsirang-pure-farmstay' ? 'thimphu' : 'paro');
  const route = [start];
  j.days.forEach(d => { if (d[2] && route[route.length - 1] !== d[2]) route.push(d[2]); });
  const stops = [...new Set(route)].filter(k => places[k]);
  const placeName = k => (places[k] ? places[k].name : '');
  // gallery photos are listed in itinerary order: photo 1 is day 1, photo 2 is day 2...
  const dayImg = i => j.gallery[i % j.gallery.length];
  const daysAt = k => j.days.map((d, i) => (d[2] === k ? i + 1 : 0)).filter(Boolean);
  const dayText = k => { const d = daysAt(k); return d.length ? `${d.length === 1 ? IT.day : IT.days} ${d.join(', ')}` : IT.start; };

  const [open, setOpen] = useState(() => new Set([0]));
  const [allOpen, setAllOpen] = useState(false);
  const [active, setActive] = useState(j.days[0][2]);
  const slides = useSlideshow(j.gallery.length);

  /* loader: wait for the hero photo */
  useEffect(() => {
    const img = heroImgRef.current;
    let t;
    const ready = () => { t = setTimeout(finishLoad, 350); };
    if (img.complete) ready();
    else { img.addEventListener('load', ready, { once: true }); img.addEventListener('error', ready, { once: true }); }
    return () => { clearTimeout(t); img.removeEventListener('load', ready); img.removeEventListener('error', ready); };
  }, [finishLoad]);

  /* header: transparent over the hero */
  useEffect(() => {
    setHeaderTop(() => heroRef.current && heroRef.current.getBoundingClientRect().bottom > 90 && window.scrollY < 10);
    return () => setHeaderTop(() => window.scrollY < 10);
  }, [setHeaderTop]);

  useReveals(rootRef);

  const openDay = (i, isOpen, focus = true) => {
    setOpen(prev => { const s = new Set(prev); if (isOpen) s.add(i); else s.delete(i); return s; });
    if (isOpen && focus) {
      if (j.days[i][2]) setActive(j.days[i][2]);
      slides.show(j.gallery.indexOf(dayImg(i)));
    }
  };
  const goToPlace = k => {
    const i = j.days.findIndex(d => d[2] === k);
    if (i < 0) return;
    openDay(i, true);
    const li = dayRefs.current[i];
    if (li && window.innerWidth > 860) {
      const r = li.getBoundingClientRect();
      if (r.top < 80 || r.bottom > window.innerHeight) scrollToEl(li, { offset: -120, duration: 1 });
    }
  };
  const toggleAll = () => {
    const v = !allOpen;
    setAllOpen(v);
    setOpen(new Set(j.days.map((_, i) => i).filter(i => v || i === 0)));
  };

  return (
    <main id="top" ref={rootRef}>
      <section className="thero" data-theme="dark" ref={heroRef}>
        <div className="thero__media"><img src={j.img} alt="" id="tHeroImg" ref={heroImgRef} /></div>
        <div className="thero__content" ref={heroTextRef}>
          <SiteLink to="/#journeys" back label="Signature journeys" className="thero__back">{H.back}</SiteLink>
          <p className="eyebrow eyebrow--light">{j.themeLabel} · {j.duration}</p>
          <h1>{j.title}</h1>
          <p className="thero__concept">{j.concept}</p>
        </div>
        {/* after the text: it measures it */}
        <WordBlur contentRef={heroTextRef} />
        <span className="thero__cue">{H.cue}</span>
      </section>

      <ul className="tfacts">
        <li><span>{F.duration}</span><strong>{j.duration}</strong></li>
        <li><span>{F.theme}</span><strong>{j.themeLabel}</strong></li>
        <li><span>{F.stays}</span><strong>{j.stay}</strong></li>
        <li><span>{F.route}</span><strong>{stops.map(placeName).join(' · ')}</strong></li>
      </ul>

      <section className="tintro">
        <p className="lead reveal">{j.intro || j.concept}</p>
        <div className="tintro__side reveal">
          <p><Inline text={I.side} /></p>
          {I.cta && <SiteLink to={`/tour/${j.slug}#estimate`} className="pill pill--solid">{I.cta} <span className="arrow">↗</span></SiteLink>}
        </div>
      </section>

      <RailSection
        id="galleryRail" className="tgallery" sectionLabel="Photo gallery"
        ariaLabel="Photos, scroll sideways" prevLabel="Previous photos" nextLabel="Next photos"
        head={<h2>{G.title}</h2>}
      >
        {j.gallery.map(src => <figure className="tshot" key={src}><img src={src} alt={altFor(src)} loading="lazy" draggable="false" /></figure>)}
      </RailSection>

      <section className="troute" id="itinerary">
        <div className="troute__head">
          <div>
            <p className="eyebrow">{IT.eyebrow}</p>
            <h2 className="title">{IT.title}</h2>
          </div>
          <div className="troute__tools">
            <button type="button" className="pill pill--ghost" id="expandAll" onClick={toggleAll}>{allOpen ? IT.closeAll : IT.openAll}</button>
          </div>
        </div>
        <div className="troute__grid">
          <ol className="timeline" id="days">
            {j.days.map(([t, d, p], i) => {
              const isOpen = open.has(i);
              return (
                <li key={i} className={isOpen ? 'is-open' : undefined} data-place={p || ''} ref={el => { dayRefs.current[i] = el; }}>
                  <button type="button" aria-expanded={isOpen} onClick={() => openDay(i, !isOpen)}>
                    <span className="d">{IT.day} {i + 1}</span>
                    <span className="t">{t}{p && <small>{placeName(p)}</small>}</span>
                    <span className="pm" aria-hidden="true">+</span>
                  </button>
                  <div className="body"><div><div className="inner">
                    <p>{d}</p>
                    <figure><img src={dayImg(i)} alt={altFor(dayImg(i))} loading="lazy" /></figure>
                  </div></div></div>
                </li>
              );
            })}
          </ol>
          <aside className="tmap" id="tmap" aria-label="Photos and stops">
            <p className="tmap__title">{IT.routeTitle} <strong id="mapNow">{placeName(active)}</strong></p>
            <div
              className="tshow" id="slideshow" aria-roledescription="carousel" aria-label="Photos from this journey"
              onMouseEnter={() => { slides.paused.current = true; }} onMouseLeave={() => { slides.paused.current = false; }}
            >
              {j.gallery.map((src, i) => (
                <img key={src} className={`tshow__slide${i === slides.cur ? ' is-on' : ''}`} src={src} alt={altFor(src)} loading={i ? 'lazy' : undefined} />
              ))}
              <div className="tshow__dots">
                {j.gallery.map((src, i) => (
                  <button key={src} type="button" aria-label={`Photo ${i + 1}`} aria-current={i === slides.cur ? 'true' : 'false'} onClick={() => slides.show(i)} />
                ))}
              </div>
            </div>
            <ol className="tmap__legend" id="mapLegend">
              {stops.map((k, n) => (
                <li key={k}>
                  <button type="button" className={k === active ? 'is-active' : undefined} onClick={() => goToPlace(k)}>
                    <span className="n">{n + 1}</span><span className="nm">{placeName(k)}</span><span className="dd">{dayText(k)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </section>

      {(j.farmhouse || j.packing || j.departures) && (
        <section className="textras">
          {j.farmhouse && (
            <div className="reveal">
              <p className="eyebrow">{X.farmEyebrow}</p>
              <h2 className="title">{X.farmTitle}</h2>
              <p>{j.farmhouse.style}</p>
              <ul className="tags">
                {j.farmhouse.amenities.map((a, n) => <li key={n}>{a}</li>)}
                <li className={j.farmhouse.dotsho ? 'on' : undefined}>{j.farmhouse.dotsho ? X.dotshoOn : X.dotshoOff}</li>
              </ul>
            </div>
          )}
          {j.packing && (
            <div className="reveal">
              <p className="eyebrow">{X.packingEyebrow}</p>
              <ul className="packing">
                {j.packing.map(([k, v], n) => <li key={n}><strong>{k}</strong><span>{v}</span></li>)}
              </ul>
            </div>
          )}
          {j.departures && (
            <div className="tdepart reveal">
              <p className="eyebrow">{(X.departEyebrow || '').replace('{day}', j.days.length)}</p>
              <h2 className="title">{X.departTitle}</h2>
              <div className="tdepart__opts">
                {j.departures.map((o, n) => (
                  <div className="tdepart__opt" key={n}>
                    <h3>{o.label}</h3>
                    <ol>{o.legs.map(([a, b, c], n) => <li key={n}><b>{a}</b><em>{b}</em><span>{c}</span></li>)}</ol>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="testimate" id="estimate" data-theme="dark">
        <div className="testimate__intro">
          <p className="eyebrow eyebrow--light">{E.eyebrow}</p>
          <h2 className="title">{E.title}</h2>
          <p><Inline text={E.text} /></p>
        </div>
        <Estimate j={j} e={E} rates={site.sdf} />
      </section>

      <SiteLink className="tnext" to={`/tour/${next.slug}`} label={next.title}>
        <img src={next.img} alt="" loading="lazy" />
        <span className="tnext__inner">
          <span className="eyebrow">{N.eyebrow} · {next.themeLabel}</span>
          <strong>{next.title}</strong>
          <span className="go">{N.explore}</span>
        </span>
      </SiteLink>
    </main>
  );
}

export default function Tour() {
  const { slug } = useParams();
  const { journeys } = useData();
  const idx = journeys.findIndex(j => j.slug === slug);
  if (idx < 0) return <MissingJourney />;
  // key: a fresh page (state, timers) for every journey
  return <Journey key={slug} j={journeys[idx]} next={journeys[(idx + 1) % journeys.length]} />;
}
