/* =========================================================
   Wayabout Bhutan — home page interactions
   (shared behaviour lives in js/site.js)
   ========================================================= */
(() => {
  'use strict';

  const { $, $$, clamp, ease, scrollY, scrollToEl, headerState, initRail, observeReveals, sdf, money } = window.WB;
  const body = document.body;

  let W = window.innerWidth, H = window.innerHeight;
  const isMobile = () => W <= 860;
  const params = new URLSearchParams(location.search);

  /* ---------------- hero video drives the loader ---------------- */
  const video = $('#heroVideo');
  if (video) {
    video.addEventListener('canplay', () => setTimeout(window.WB.finishLoad, 400), { once: true });
    window.WB.onLoaded(() => { const p = video.play(); if (p && p.catch) p.catch(() => {}); });
  }

  /* ---------------- journeys: build cards (each opens its own page) ---------------- */
  const track = $('#journeyTrack');
  const select = $('#journeySelect');
  const data = window.JOURNEYS || [];
  data.forEach((j, i) => {
    const a = document.createElement('a');
    a.className = 'jcard';
    a.href = `tour.html?j=${j.slug}`;
    a.dataset.page = '';
    a.dataset.label = j.title;
    a.dataset.theme = j.theme.join(' ');
    a.setAttribute('aria-label', `Explore the journey: ${j.title}`);
    a.innerHTML = `
      <figure>
        <img src="${j.img}" alt="" loading="lazy" draggable="false">
        <span class="jcard__n">${String(i + 1).padStart(2, '0')}</span>
        <span class="jcard__view" aria-hidden="true">↗</span>
        <span class="jcard__cta" aria-hidden="true">explore journey</span>
      </figure>
      <h3>${j.title}</h3>
      <p class="jcard__meta">${j.themeLabel} · ${j.duration}</p>`;
    track.appendChild(a);
    const o = document.createElement('option');
    o.value = j.title; o.textContent = j.title; o.dataset.slug = j.slug;
    select.appendChild(o);
  });

  /* ---------------- sideways rails ---------------- */
  const journeyRail = $('#journeyRail');
  const expRail = $('#experiencesRail');
  const refreshJourneys = initRail(journeyRail);
  initRail(expRail);

  /* filter chips */
  $$('.chip').forEach(chip => chip.addEventListener('click', () => {
    $$('.chip').forEach(c => c.classList.toggle('is-active', c === chip));
    const f = chip.dataset.filter;
    $$('.jcard').forEach(card => {
      const show = f === 'all' || card.dataset.theme.split(' ').includes(f);
      card.classList.toggle('is-out', !show);
    });
    journeyRail.scrollTo({ left: 0, behavior: 'auto' });
    refreshJourneys();
  }));

  /* portfolio images drift as their rail moves sideways */
  const portfolioPanels = $$('.portfolios .panel--card');
  const driftPanels = () => {
    portfolioPanels.forEach(panel => {
      const r = panel.getBoundingClientRect();
      if (r.right < -200 || r.left > W + 200) return;
      const c = clamp((r.left + r.width / 2 - W / 2) / W, -1, 1);
      panel.querySelector('img').style.transform = `translateX(${-8 - c * 8}%)`;
    });
  };
  expRail.addEventListener('scroll', () => requestAnimationFrame(driftPanels), { passive: true });

  /* ---------------- planner prefill ---------------- */
  window.WB.onPrefill(a => { if (a.dataset.prefill) select.value = a.dataset.prefill; });

  /* ---------------- split words ---------------- */
  const splitWords = el => {
    const words = [];
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const s = document.createElement('span');
            s.className = 'w'; s.textContent = part;
            frag.appendChild(s); words.push(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return words;
  };
  const poemWords = splitWords($('#poemVerse'));
  poemWords.forEach(w => { if (/^(burning|bright)$/i.test(w.textContent.replace(/[^a-z]/gi, ''))) w.dataset.burn = '1'; });
  const maniWords = splitWords($('#manifesto'));

  /* ---------------- scroll-driven scenes ---------------- */
  const hero = $('#hero');
  const heroMedia = $('#heroMedia');
  const heroContent = $('#heroContent');
  const heroCue = $('#heroCue');
  const heroCaption = $('#heroCaption');
  const hw = { a: $('.hw--a'), b: $('.hw--b'), c: $('.hw--c'), d: $('.hw--d') };
  const poem = $('#poem');
  const ghost = $('.poem__ghost span');
  const cite = $('.poem__cite');
  const legend = $('#poemLegend');
  const manifesto = $('#manifesto');
  const footer = $('.footer');
  const darkSections = $$('[data-theme="dark"]').filter(s => s !== hero);
  const pxEls = $$('[data-px]');
  const pyEls = $$('[data-py]');

  const sectionProgress = el => {
    const r = el.getBoundingClientRect();
    const total = el.offsetHeight - H;
    return total > 0 ? clamp(-r.top / total) : (r.top <= 0 ? 1 : 0);
  };

  // the header sits transparent over the hero, then turns into a dark glass bar
  headerState.top = () => sectionProgress(hero) < 0.3 && hero.getBoundingClientRect().bottom > 0;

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
    hw.b.style.opacity = w2; hw.b.style.transform = `translateX(${(1 - w2) * -25 + drift * .5}vw)`;
    hw.d.style.opacity = w2; hw.d.style.transform = `translateX(${(1 - w2) * 25 - drift * .5}vw)`;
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
      const host = el.parentElement;
      const r = host.getBoundingClientRect();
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
    body.classList.toggle('at-footer', footer.getBoundingClientRect().top < H - 40);

    driftPanels();
  }

  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { update(); ticking = false; });
  };
  if (window.WB.lenis) window.WB.lenis.on('scroll', onScroll);
  window.addEventListener('scroll', onScroll, { passive: true });

  let lastW = W, lastH = H;
  window.addEventListener('resize', () => {
    const nw = window.innerWidth, nh = window.innerHeight;
    if (nw === lastW && Math.abs(nh - lastH) < 120) return;   // mobile toolbar wobble
    lastW = nw; lastH = nh; W = nw; H = nh;
    update(); window.WB.updateHeader();
  });

  observeReveals();

  /* ---------------- SDF calculator ---------------- */
  const sdfForm = $('#sdfForm');
  const sdfOut = $('#sdfOut');
  const calcSDF = () => {
    const f = new FormData(sdfForm);
    const n = v => Math.max(0, parseInt(f.get(v), 10) || 0);
    const intl = f.get('nat') === 'intl';
    const nights = n('nights'), adults = n('adults'), kids = n('kids'), infants = n('infants');
    const total = sdf({ nights, adults, kids, intl });
    const guests = adults + kids + infants;
    sdfOut.innerHTML = `${money(total, intl)}<small>${guests} guest${guests === 1 ? '' : 's'} · ${nights} night${nights === 1 ? '' : 's'}</small>`;
  };
  sdfForm.addEventListener('input', calcSDF);
  calcSDF();

  /* ---------------- 5-step planner ---------------- */
  const planner = $('#planner');
  const steps = $$('.step[data-step]', planner).filter(s => s.dataset.step !== 'done');
  const done = $('.step--done', planner);
  const bar = $('#plannerBar');
  const nums = $$('.planner__steps span', planner);
  const next = $('#nextStep');
  const prev = $('#prevStep');
  const err = $('#plannerError');
  let cur = 0;
  const showStep = i => {
    cur = i;
    steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
    nums.forEach((s, k) => s.classList.toggle('is-active', k <= i));
    bar.style.width = `${(i + 1) * 20}%`;
    planner.classList.toggle('step-gt1', i > 0);
    next.innerHTML = i === steps.length - 1 ? 'Send enquiry <span class="arrow">↗</span>' : 'Next <span class="arrow">→</span>';
    err.textContent = '';
  };
  next.addEventListener('click', () => {
    if (cur < steps.length - 1) { showStep(cur + 1); return; }
    const { name, email, phone } = planner.elements;
    const okName = name.value.trim().length > 1;
    const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    // international format: optional +, country code and 6–15 digits (spaces, dashes, brackets allowed)
    const digits = phone.value.replace(/[\s\-().]/g, '');
    const okPhone = !phone.value.trim() || /^\+?\d{7,15}$/.test(digits);
    name.classList.toggle('is-invalid', !okName);
    email.classList.toggle('is-invalid', !okEmail);
    phone.classList.toggle('is-invalid', !okPhone);
    if (!okName || !okEmail) { err.textContent = 'Please add your name and a valid email address.'; return; }
    if (!okPhone) { err.textContent = 'Please add your phone number in international format, e.g. +975 17 123 456.'; return; }
    // Front-end only: connect this to your backend / email service.
    steps.forEach(s => s.classList.remove('is-active'));
    done.classList.add('is-active');
    $('#doneTitle').textContent = `Thank you, ${name.value.trim().split(' ')[0]}.`;
    planner.classList.add('is-done');
    err.textContent = '';
  });
  prev.addEventListener('click', () => { if (cur > 0) showStep(cur - 1); });
  showStep(0);

  /* arriving from a journey page: index.html?journey=slug&tier=…&nat=…#plan */
  const pj = params.get('journey');
  if (pj) {
    const opt = $$('option', select).find(o => o.dataset.slug === pj);
    if (opt) select.value = opt.value;
  }
  const tierMap = { farmhouse: 'Authentic upgraded farmhouses', boutique: 'Boutique 5-star properties', luxury: 'Ultra-luxury Aman / Six Senses' };
  const pt = params.get('tier');
  if (pt && tierMap[pt]) { const r = $(`input[name="tier"][value="${tierMap[pt]}"]`, planner); if (r) r.checked = true; }
  const pn = params.get('nat');
  if (pn === 'in' || pn === 'intl') planner.elements.citizenship.value = pn;

  /* ---------------- init ---------------- */
  update();
  window.WB.updateHeader();
  window.addEventListener('load', update);
  if (location.hash && location.hash.length > 1) {
    window.WB.onLoaded(() => setTimeout(() => {
      const target = $(location.hash);
      if (target) scrollToEl(target, { immediate: true });
    }, 60));
  }
})();
