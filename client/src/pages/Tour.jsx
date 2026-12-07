/* =========================================================
   Single journey page: /tour/:slug   (was tour.html + js/tour.js)
   Hero, gallery rail, day-by-day accordion with route photos,
   farmstay extras and the estimate panel.
   ========================================================= */
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSite } from '../site/SiteContext.jsx';
import { useData } from '../site/DataContext.jsx';
import { usePage, useReveals } from '../hooks/usePage.js';
import { money, plural, reduced, sdf, toInt } from '../lib/util.js';
import SiteLink from '../components/SiteLink.jsx';
import RailSection from '../components/RailSection.jsx';
import { altFor } from '../lib/images.js';

export function MissingJourney() {
  const { finishLoad, setHeaderTop } = useSite();
  usePage('page-tour', 'Journey not found | Wayabout Bhutan');
  useEffect(() => { setHeaderTop(() => false); finishLoad(); }, [setHeaderTop, finishLoad]);
  return (
    <main id="top">
      <section className="tmissing">
        <p className="eyebrow">Signature journeys</p>
        <h1 className="title">This path is still unseen.</h1>
        <p>We couldn’t find that journey. Explore the full itinerary library instead.</p>
        <SiteLink to="/#journeys" label="Signature journeys" className="pill pill--solid">All journeys <span className="arrow">↗</span></SiteLink>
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

function Estimate({ j }) {
  const [f, setF] = useState({ nat: 'intl', tier: (j.tiers[1] || j.tiers[0]).id, adults: '2', kids: '0', infants: '0' });
  const set = e => setF(s => ({ ...s, [e.target.name]: e.target.value }));
  const intl = f.nat === 'intl';
  const adults = Math.max(1, toInt(f.adults)), kids = toInt(f.kids), infants = toInt(f.infants);
  const nights = j.nights;
  const tier = j.tiers.find(t => t.id === f.tier) || j.tiers[0];
  const fee = sdf({ nights, adults, kids, intl });
  // accommodation modifier = per-night delta × nights (blueprint §10B)
  const perNight = intl ? tier.usdPerNight : tier.inrPerNight;
  const acc = perNight == null ? null : perNight * nights;
  const base = intl ? j.baseUsd : j.baseInr;
  const guests = adults + kids + infants;
  const known = fee + (acc || 0) + (base || 0);
  const requestTo = `/?journey=${encodeURIComponent(j.slug)}&tier=${tier.id}&nat=${intl ? 'intl' : 'in'}#plan`;

  return (
    <form className="estimate" id="estimateForm" onSubmit={e => e.preventDefault()}>
      <div className="seg" role="radiogroup" aria-label="Passport">
        <label><input type="radio" name="nat" value="intl" checked={intl} onChange={set} /><span>International passport</span></label>
        <label><input type="radio" name="nat" value="in" checked={!intl} onChange={set} /><span>Indian national</span></label>
      </div>
      <div className="field">Hospitality tier
        <div className="opts opts--stack">
          {j.tiers.map(t => (
            <label key={t.id}><input type="radio" name="tier" value={t.id} checked={f.tier === t.id} onChange={set} /><span>{t.label}<small>{t.note}</small></span></label>
          ))}
        </div>
      </div>
      <div className="calc__grid">
        <label>Adults<input type="number" name="adults" min="1" max="30" value={f.adults} onChange={set} /></label>
        <label>Children 6–12<input type="number" name="kids" min="0" max="30" value={f.kids} onChange={set} /></label>
        <label>Children ≤5<input type="number" name="infants" min="0" max="30" value={f.infants} onChange={set} /></label>
      </div>
      <div className="estimate__lines" id="estimateLines" aria-live="polite">
        <div className="estimate__line"><span>Government SDF · {plural(guests, 'guest')} × {plural(nights, 'night')}</span><b>{money(fee, intl)}</b></div>
        <div className="estimate__line"><span>{tier.label}</span><b>{acc == null ? 'quoted on request' : `+ ${money(acc, intl)}`}</b></div>
        <div className="estimate__line"><span>Journey, guide &amp; private transport</span><b>{base == null ? 'quoted on request' : money(base, intl)}</b></div>
        <div className="estimate__line estimate__line--total"><span>{acc == null || base == null ? 'Government fee (SDF) only. Journey price to follow in your quotation' : 'Estimated total'}</span><b>{money(known, intl)}</b></div>
      </div>
      <p className="fine">SDF: USD 100 per night (international) or INR 1,200 per night (Indian nationals) per guest; children 6–12 receive 50% off and children 5 and under are exempt. Set by the Department of Tourism and subject to revision. International flights and the visa fee are not included in this estimate; your quotation lists every cost before you book.</p>
      <SiteLink to={requestTo} label="Plan your journey" className="pill pill--solid-light" id="requestBtn">Request this journey <span className="arrow">↗</span></SiteLink>
    </form>
  );
}

function Journey({ j, next }) {
  const { finishLoad, setHeaderTop, scrollToEl } = useSite();
  const { places } = useData();
  usePage('page-tour', `${j.title} | Wayabout Bhutan`, `${j.title}: ${j.concept} ${j.duration}. A Wayabout Bhutan signature journey.`);
  const rootRef = useRef(null);
  const heroRef = useRef(null);
  const heroImgRef = useRef(null);
  const dayRefs = useRef([]);

  /* route data */
  const start = j.start || (j.slug === 'tsirang-pure-farmstay' ? 'thimphu' : 'paro');
  const route = [start];
  j.days.forEach(d => { if (d[2] && route[route.length - 1] !== d[2]) route.push(d[2]); });
  const stops = [...new Set(route)].filter(k => places[k]);
  const placeName = k => (places[k] ? places[k].name : '');
  const dayImg = i => j.gallery[(i + 1) % j.gallery.length];
  const daysAt = k => j.days.map((d, i) => (d[2] === k ? i + 1 : 0)).filter(Boolean);
  const dayText = k => { const d = daysAt(k); return d.length ? (d.length === 1 ? 'Day ' : 'Days ') + d.join(', ') : 'Start'; };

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
        <div className="thero__content">
          <SiteLink to="/#journeys" back label="Signature journeys" className="thero__back">← Back</SiteLink>
          <p className="eyebrow eyebrow--light">{j.themeLabel} · {j.duration}</p>
          <h1>{j.title}</h1>
          <p className="thero__concept">{j.concept}</p>
        </div>
        <span className="thero__cue">scroll to explore</span>
      </section>

      <ul className="tfacts">
        <li><span>Duration</span><strong>{j.duration}</strong></li>
        <li><span>Theme</span><strong>{j.themeLabel}</strong></li>
        <li><span>Stays</span><strong>{j.stay}</strong></li>
        <li><span>Route</span><strong>{stops.map(placeName).join(' · ')}</strong></li>
      </ul>

      <section className="tintro">
        <p className="lead reveal">{j.intro || j.concept}</p>
        <div className="tintro__side reveal">
          <p>Every Wayabout journey is private and fully tailored. Use this itinerary as a starting point. Your travel designer will shape pace, stays and experiences around you.</p>
          <SiteLink to={`/tour/${j.slug}#estimate`} className="pill pill--solid">Estimate &amp; request <span className="arrow">↗</span></SiteLink>
        </div>
      </section>

      <RailSection
        id="galleryRail" className="tgallery" sectionLabel="Photo gallery"
        ariaLabel="Photos, scroll sideways" prevLabel="Previous photos" nextLabel="Next photos"
        head={<h2>moments along the way</h2>}
      >
        {j.gallery.map(src => <figure className="tshot" key={src}><img src={src} alt={altFor(src)} loading="lazy" draggable="false" /></figure>)}
      </RailSection>

      <section className="troute" id="itinerary">
        <div className="troute__head">
          <div>
            <p className="eyebrow">Day by day</p>
            <h2 className="title">The itinerary</h2>
          </div>
          <div className="troute__tools">
            <button type="button" className="pill pill--ghost" id="expandAll" onClick={toggleAll}>{allOpen ? 'Close all days' : 'Open all days'}</button>
          </div>
        </div>
        <div className="troute__grid">
          <ol className="timeline" id="days">
            {j.days.map(([t, d, p], i) => {
              const isOpen = open.has(i);
              return (
                <li key={i} className={isOpen ? 'is-open' : undefined} data-place={p || ''} ref={el => { dayRefs.current[i] = el; }}>
                  <button type="button" aria-expanded={isOpen} onClick={() => openDay(i, !isOpen)}>
                    <span className="d">Day {i + 1}</span>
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
            <p className="tmap__title">On the route <strong id="mapNow">{placeName(active)}</strong></p>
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
              <p className="eyebrow">Farmhouse specifications</p>
              <h2 className="title">Where you’ll stay</h2>
              <p>{j.farmhouse.style}</p>
              <ul className="tags">
                {j.farmhouse.amenities.map(a => <li key={a}>{a}</li>)}
                <li className={j.farmhouse.dotsho ? 'on' : undefined}>Dotsho hot stone bath {j.farmhouse.dotsho ? 'available' : 'unavailable'}</li>
              </ul>
            </div>
          )}
          {j.packing && (
            <div className="reveal">
              <p className="eyebrow">The essential packing checklist</p>
              <ul className="packing">
                {j.packing.map(([k, v]) => <li key={k}><strong>{k}</strong><span>{v}</span></li>)}
              </ul>
            </div>
          )}
          {j.departures && (
            <div className="tdepart reveal">
              <p className="eyebrow">Day {j.days.length} · departure choices</p>
              <h2 className="title">Two ways home</h2>
              <div className="tdepart__opts">
                {j.departures.map(o => (
                  <div className="tdepart__opt" key={o.label}>
                    <h3>{o.label}</h3>
                    <ol>{o.legs.map(([a, b, c]) => <li key={a}><b>{a}</b><em>{b}</em><span>{c}</span></li>)}</ol>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="testimate" id="estimate" data-theme="dark">
        <div className="testimate__intro">
          <p className="eyebrow eyebrow--light">Your journey</p>
          <h2 className="title">Shape it, then send it to us</h2>
          <p>Choose your hospitality tier and party. We calculate the government Sustainable Development Fee now; your travel designer confirms stays and journey pricing within 24 to 48 hours.</p>
        </div>
        <Estimate j={j} />
      </section>

      <SiteLink className="tnext" to={`/tour/${next.slug}`} label={next.title}>
        <img src={next.img} alt="" loading="lazy" />
        <span className="tnext__inner">
          <span className="eyebrow">Next journey · {next.themeLabel}</span>
          <strong>{next.title}</strong>
          <span className="go">Explore →</span>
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
