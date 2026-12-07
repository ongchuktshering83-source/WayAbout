/* =========================================================
   Wayabout Bhutan — single journey page (tour.html?j=<slug>)
   Renders the hero, gallery rail, day-by-day accordion with an
   interactive route map, farmstay extras and the estimate panel.
   ========================================================= */
(() => {
  'use strict';

  const { $, $$, initRail, observeReveals, sdf, money } = window.WB;
  const root = $('#tour');
  const data = window.JOURNEYS || [];
  const PLACES = window.PLACES || {};
  const slug = new URLSearchParams(location.search).get('j');
  const idx = data.findIndex(j => j.slug === slug);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------------- unknown journey ---------------- */
  if (idx < 0) {
    root.innerHTML = `
      <section class="tmissing">
        <p class="eyebrow">Signature journeys</p>
        <h1 class="title">This path is still unseen.</h1>
        <p>We couldn’t find that journey. Explore the full itinerary library instead.</p>
        <a href="index.html#journeys" class="pill pill--solid" data-page data-label="Signature journeys">All journeys <span class="arrow">↗</span></a>
      </section>`;
    $('#header').classList.remove('at-top');
    window.WB.headerState.top = () => false;
    window.WB.updateHeader();
    window.WB.finishLoad();
    return;
  }

  const j = data[idx];
  const next = data[(idx + 1) % data.length];
  document.title = `${j.title} | Wayabout Bhutan`;
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute('content', `${j.title}: ${j.concept} ${j.duration}. A Wayabout Bhutan signature journey.`);

  /* ---------------- route data ---------------- */
  const start = j.slug === 'tsirang-pure-farmstay' ? 'thimphu' : 'paro';
  const route = [start];
  j.days.forEach(d => { if (d[2] && route[route.length - 1] !== d[2]) route.push(d[2]); });
  const stops = [...new Set(route)].filter(k => PLACES[k]);

  /* ---------------- render ---------------- */
  const dayImg = i => j.gallery[(i + 1) % j.gallery.length];
  const placeName = k => (PLACES[k] ? PLACES[k].name : '');

  root.innerHTML = `
    <section class="thero" data-theme="dark">
      <div class="thero__media"><img src="${j.img}" alt="" id="tHeroImg"></div>
      <div class="thero__content">
        <a href="index.html#journeys" class="thero__back" data-back data-label="Signature journeys">← Back</a>
        <p class="eyebrow eyebrow--light">${esc(j.themeLabel)} · ${esc(j.duration)}</p>
        <h1>${esc(j.title)}</h1>
        <p class="thero__concept">${esc(j.concept)}</p>
      </div>
      <span class="thero__cue">scroll to explore</span>
    </section>

    <ul class="tfacts">
      <li><span>Duration</span><strong>${esc(j.duration)}</strong></li>
      <li><span>Theme</span><strong>${esc(j.themeLabel)}</strong></li>
      <li><span>Stays</span><strong>${esc(j.stay)}</strong></li>
      <li><span>Route</span><strong>${stops.map(placeName).join(' · ')}</strong></li>
    </ul>

    <section class="tintro">
      <p class="lead reveal">${esc(j.intro || j.concept)}</p>
      <div class="tintro__side reveal">
        <p>Every Wayabout journey is private and fully tailored. Use this itinerary as a starting point. Your travel designer will shape pace, stays and experiences around you.</p>
        <a href="#estimate" class="pill pill--solid" data-scrollto>Estimate &amp; request <span class="arrow">↗</span></a>
      </div>
    </section>

    <section class="rail-section tgallery" aria-label="Photo gallery">
      <div class="rail-head">
        <h2>moments along the way</h2>
        <div class="rail-ctrl" data-rail-ctrl="galleryRail">
          <span class="rail-ctrl__hint">swipe or scroll sideways</span>
          <button type="button" class="rail-btn" data-dir="-1" aria-label="Previous photos">←</button>
          <button type="button" class="rail-btn" data-dir="1" aria-label="Next photos">→</button>
        </div>
      </div>
      <div class="rail" id="galleryRail" data-rail data-lenis-prevent-horizontal tabindex="0" aria-label="Photos, scroll sideways">
        <div class="rail__track">
          ${j.gallery.map(src => `<figure class="tshot"><img src="${src}" alt="" loading="lazy" draggable="false"></figure>`).join('')}
        </div>
      </div>
      <div class="rail-progress" aria-hidden="true"><span data-rail-bar="galleryRail"></span></div>
    </section>

    <section class="troute" id="itinerary">
      <div class="troute__head">
        <div>
          <p class="eyebrow">Day by day</p>
          <h2 class="title">The itinerary</h2>
        </div>
        <div class="troute__tools">
          <button type="button" class="pill pill--ghost" id="expandAll">Open all days</button>
        </div>
      </div>
      <div class="troute__grid">
        <ol class="timeline" id="days">
          ${j.days.map(([t, d, p], i) => `
            <li class="${i === 0 ? 'is-open' : ''}" data-place="${p || ''}">
              <button type="button" aria-expanded="${i === 0}">
                <span class="d">Day ${i + 1}</span>
                <span class="t">${esc(t)}${p ? `<small>${esc(placeName(p))}</small>` : ''}</span>
                <span class="pm" aria-hidden="true">+</span>
              </button>
              <div class="body"><div><div class="inner">
                <p>${esc(d)}</p>
                <figure><img src="${dayImg(i)}" alt="" loading="lazy"></figure>
              </div></div></div>
            </li>`).join('')}
        </ol>
        <aside class="tmap" id="tmap" aria-label="Photos and stops">
          <p class="tmap__title">On the route <strong id="mapNow">${esc(placeName(j.days[0][2]))}</strong></p>
          <div class="tshow" id="slideshow" aria-roledescription="carousel" aria-label="Photos from this journey">
            ${j.gallery.map((src, i) => `<img class="tshow__slide${i === 0 ? ' is-on' : ''}" src="${src}" alt="" ${i ? 'loading="lazy"' : ''}>`).join('')}
            <div class="tshow__dots">${j.gallery.map((_, i) => `<button type="button" aria-label="Photo ${i + 1}"></button>`).join('')}</div>
          </div>
          <ol class="tmap__legend" id="mapLegend"></ol>
        </aside>
      </div>
    </section>

    ${j.farmhouse || j.packing || j.departures ? `
    <section class="textras">
      ${j.farmhouse ? `
      <div class="reveal">
        <p class="eyebrow">Farmhouse specifications</p>
        <h2 class="title">Where you’ll stay</h2>
        <p>${esc(j.farmhouse.style)}</p>
        <ul class="tags">
          ${j.farmhouse.amenities.map(a => `<li>${esc(a)}</li>`).join('')}
          <li class="${j.farmhouse.dotsho ? 'on' : ''}">Dotsho hot stone bath ${j.farmhouse.dotsho ? 'available' : 'unavailable'}</li>
        </ul>
      </div>` : ''}
      ${j.packing ? `
      <div class="reveal">
        <p class="eyebrow">The essential packing checklist</p>
        <ul class="packing">
          ${j.packing.map(([k, v]) => `<li><strong>${esc(k)}</strong><span>${esc(v)}</span></li>`).join('')}
        </ul>
      </div>` : ''}
      ${j.departures ? `
      <div class="tdepart reveal">
        <p class="eyebrow">Day 5 · departure choices</p>
        <h2 class="title">Two ways home</h2>
        <div class="tdepart__opts">
          ${j.departures.map(o => `
            <div class="tdepart__opt">
              <h3>${esc(o.label)}</h3>
              <ol>${o.legs.map(([a, b, c]) => `<li><b>${esc(a)}</b><em>${esc(b)}</em><span>${esc(c)}</span></li>`).join('')}</ol>
            </div>`).join('')}
        </div>
      </div>` : ''}
    </section>` : ''}

    <section class="testimate" id="estimate" data-theme="dark">
      <div class="testimate__intro">
        <p class="eyebrow eyebrow--light">Your journey</p>
        <h2 class="title">Shape it, then send it to us</h2>
        <p>Choose your hospitality tier and party. We calculate the government Sustainable Development Fee now; your travel designer confirms stays and journey pricing within 24 to 48 hours.</p>
      </div>
      <form class="estimate" id="estimateForm" onsubmit="return false">
        <div class="seg" role="radiogroup" aria-label="Passport">
          <label><input type="radio" name="nat" value="intl" checked><span>International passport</span></label>
          <label><input type="radio" name="nat" value="in"><span>Indian national</span></label>
        </div>
        <div class="field">Hospitality tier
          <div class="opts opts--stack">
            ${j.tiers.map((t, i) => `<label><input type="radio" name="tier" value="${t.id}" ${i === 1 ? 'checked' : ''}><span>${esc(t.label)}<small>${esc(t.note)}</small></span></label>`).join('')}
          </div>
        </div>
        <div class="calc__grid">
          <label>Adults<input type="number" name="adults" min="1" max="30" value="2"></label>
          <label>Children 6–12<input type="number" name="kids" min="0" max="30" value="0"></label>
          <label>Children ≤5<input type="number" name="infants" min="0" max="30" value="0"></label>
        </div>
        <div class="estimate__lines" id="estimateLines" aria-live="polite"></div>
        <p class="fine">SDF: USD 100 per night (international) or INR 1,200 per night (Indian nationals) per guest; children 6–12 receive 50% off and children 5 and under are exempt. Set by the Department of Tourism and subject to revision.</p>
        <a href="#" class="pill pill--solid-light" id="requestBtn" data-page data-label="Plan your journey">Request this journey <span class="arrow">↗</span></a>
      </form>
    </section>

    <a class="tnext" href="tour.html?j=${next.slug}" data-page data-label="${esc(next.title)}">
      <img src="${next.img}" alt="" loading="lazy">
      <span class="tnext__inner">
        <span class="eyebrow">Next journey · ${esc(next.themeLabel)}</span>
        <strong>${esc(next.title)}</strong>
        <span class="go">Explore →</span>
      </span>
    </a>`;

  /* ---------------- loader: wait for the hero photo ---------------- */
  const heroImg = $('#tHeroImg');
  const ready = () => setTimeout(window.WB.finishLoad, 350);
  if (heroImg.complete) ready(); else { heroImg.addEventListener('load', ready, { once: true }); heroImg.addEventListener('error', ready, { once: true }); }

  /* ---------------- header: transparent over the hero ---------------- */
  const hero = $('.thero');
  window.WB.headerState.top = () => hero.getBoundingClientRect().bottom > 90 && window.WB.scrollY() < 10;
  window.WB.updateHeader();
  // highlight the journeys link in the menu
  $$('.menu__links a[href$="#journeys"]').forEach(a => a.classList.add('is-current'));

  /* ---------------- gallery rail ---------------- */
  initRail($('#galleryRail'));

  /* ---------------- route photos ----------------
     Photos from the journey crossfade every 4 seconds. Opening a day (or
     picking a stop) jumps to that day's photo and restarts the timer. */
  const tmap = $('#tmap');
  const show = $('#slideshow');
  const mapNow = $('#mapNow');
  const legend = $('#mapLegend');
  const slides = $$('.tshow__slide', show);
  const dots = $$('.tshow__dots button', show);
  const daysAt = k => j.days.map((d, i) => (d[2] === k ? i + 1 : 0)).filter(Boolean);
  const dayText = k => { const d = daysAt(k); return d.length ? (d.length === 1 ? 'Day ' : 'Days ') + d.join(', ') : 'Start'; };

  // ordered list of stops, clickable
  legend.innerHTML = stops.map((k, n) => `
    <li><button type="button" data-place="${k}"><span class="n">${n + 1}</span><span class="nm">${esc(placeName(k))}</span><span class="dd">${dayText(k)}</span></button></li>`).join('');
  legend.addEventListener('click', e => { const b2 = e.target.closest('button'); if (b2) goToPlace(b2.dataset.place); });

  let cur = 0, timer = null, paused = false;
  const showSlide = n => {
    cur = (n + slides.length) % slides.length;
    slides.forEach((s2, i) => s2.classList.toggle('is-on', i === cur));
    dots.forEach((d2, i) => d2.setAttribute('aria-current', i === cur ? 'true' : 'false'));
  };
  const restart = () => {
    clearInterval(timer);
    if (window.WB.reduced || slides.length < 2) return;
    timer = setInterval(() => { if (!paused && !document.hidden) showSlide(cur + 1); }, 4000);
  };
  dots.forEach((d2, i) => d2.addEventListener('click', () => { showSlide(i); restart(); }));
  show.addEventListener('mouseenter', () => { paused = true; });
  show.addEventListener('mouseleave', () => { paused = false; });
  showSlide(0);
  restart();

  const setActive = k => {
    $$('button', legend).forEach(x => x.classList.toggle('is-active', x.dataset.place === k));
    mapNow.textContent = placeName(k);
  };
  const showDay = i => { showSlide(j.gallery.indexOf(dayImg(i))); restart(); };

  /* ---------------- day accordion ---------------- */
  const days = $('#days');
  const items = $$('li', days);
  const openDay = (li, open, focusMap = true) => {
    li.classList.toggle('is-open', open);
    $('button', li).setAttribute('aria-expanded', open);
    if (open && focusMap && li.dataset.place) setActive(li.dataset.place);
    if (open && focusMap) showDay(items.indexOf(li));
  };
  days.addEventListener('click', e => {
    const btn = e.target.closest('button'); if (!btn) return;
    const li = btn.parentElement;
    openDay(li, !li.classList.contains('is-open'));
  });
  const goToPlace = k => {
    const li = items.find(x => x.dataset.place === k);
    if (!li) return;
    openDay(li, true);
    if (window.innerWidth > 860) {
      const r2 = li.getBoundingClientRect();
      if (r2.top < 80 || r2.bottom > window.innerHeight) window.WB.scrollToEl(li, { offset: -120, duration: 1 });
    }
  };
  $$('.stop', tmap).forEach(g => {
    g.addEventListener('click', () => goToPlace(g.dataset.place));
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goToPlace(g.dataset.place); } });
  });
  let allOpen = false;
  $('#expandAll').addEventListener('click', e => {
    allOpen = !allOpen;
    items.forEach((li, i) => openDay(li, allOpen || i === 0, false));
    e.currentTarget.textContent = allOpen ? 'Close all days' : 'Open all days';
  });
  setActive(j.days[0][2]);

  /* ---------------- estimate (SDF + accommodation modifier) ---------------- */
  const form = $('#estimateForm');
  const lines = $('#estimateLines');
  const req = $('#requestBtn');
  const calc = () => {
    const f = new FormData(form);
    const n = v => Math.max(0, parseInt(f.get(v), 10) || 0);
    const intl = f.get('nat') === 'intl';
    const adults = Math.max(1, n('adults')), kids = n('kids'), infants = n('infants');
    const nights = j.nights;
    const tier = j.tiers.find(t => t.id === f.get('tier')) || j.tiers[0];
    const fee = sdf({ nights, adults, kids, intl });
    // accommodation modifier = per-night delta × nights (blueprint §10B)
    const perNight = intl ? tier.usdPerNight : tier.inrPerNight;
    const acc = perNight == null ? null : perNight * nights;
    const base = intl ? j.baseUsd : j.baseInr;
    const guests = adults + kids + infants;
    const known = fee + (acc || 0) + (base || 0);
    lines.innerHTML = `
      <div class="estimate__line"><span>Government SDF · ${guests} guest${guests === 1 ? '' : 's'} × ${nights} night${nights === 1 ? '' : 's'}</span><b>${money(fee, intl)}</b></div>
      <div class="estimate__line"><span>${esc(tier.label)}</span><b>${acc == null ? 'quoted on request' : '+ ' + money(acc, intl)}</b></div>
      <div class="estimate__line"><span>Journey, guide &amp; private transport</span><b>${base == null ? 'quoted on request' : money(base, intl)}</b></div>
      <div class="estimate__line estimate__line--total"><span>${acc == null || base == null ? 'Confirmed so far' : 'Estimated total'}</span><b>${money(known, intl)}</b></div>`;
    req.href = `index.html?journey=${encodeURIComponent(j.slug)}&tier=${tier.id}&nat=${intl ? 'intl' : 'in'}#plan`;
  };
  form.addEventListener('input', calc);
  form.addEventListener('change', calc);
  calc();

  observeReveals(root);
})();
