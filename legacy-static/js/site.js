/* =========================================================
   Wayabout Bhutan — shared behaviour for every page
   smooth scroll · loader · page transitions · menu · header
   sideways rails · footer journey links
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;

  /* ---------------- smooth scroll ---------------- */
  let lenis = null;
  if (!reduced && typeof window.Lenis === 'function') {
    lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.4 });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const scrollY = () => window.scrollY || window.pageYOffset;
  const scrollToEl = (target, opts = {}) => {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    const top = el === body || el.id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY();
    if (lenis) lenis.scrollTo(top, { duration: 1.6, easing: easeInOut, ...opts });
    else window.scrollTo({ top, behavior: reduced || opts.immediate ? 'auto' : 'smooth' });
  };
  const lockScroll = on => {
    if (lenis) on ? lenis.stop() : lenis.start();
    document.documentElement.style.overflow = on ? 'hidden' : '';
  };

  /* ---------------- loader ---------------- */
  let loaded = false;
  const loadHooks = [];
  const finishLoad = () => {
    if (loaded) return; loaded = true;
    body.classList.remove('is-loading');
    loadHooks.forEach(fn => fn());
  };
  // pages may call WB.finishLoad() earlier (e.g. once the hero media is ready)
  window.addEventListener('load', () => setTimeout(finishLoad, 500));
  setTimeout(finishLoad, 3200);

  // arriving from a page transition: show the same caption the previous page
  // showed, so the two screens read as one continuous loading screen
  const LABEL_KEY = 'wb-transition-label';
  try {
    const carried = sessionStorage.getItem(LABEL_KEY);
    sessionStorage.removeItem(LABEL_KEY);
    const ll = $('.loader__label');
    if (carried && ll) ll.textContent = carried;
  } catch (err) { /* storage unavailable: loader simply shows no caption */ }
  const carryLabel = label => { try { sessionStorage.setItem(LABEL_KEY, label || ''); } catch (err) { /* ignore */ } };

  /* ---------------- page-to-page transitions ---------------- */
  const pt = $('.pt');
  const ptLabel = pt && $('.pt__label', pt);
  const leaveTo = (href, label) => {
    if (!pt || reduced) { location.href = href; return; }
    if (ptLabel) ptLabel.textContent = label || '';
    carryLabel(label);
    body.classList.add('is-leaving');
    lockScroll(true);
    setTimeout(() => { location.href = href; }, 950);
  };
  // "Back" links: return to the previous page on this site (keeps its scroll
  // position); if the visitor arrived from elsewhere, follow the link's href.
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-back]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    let sameSite = false;
    try { sameSite = !!document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1; } catch (err) { /* ignore */ }
    if (!sameSite) { leaveTo(a.href, a.dataset.label); return; }
    if (pt && !reduced) {
      if (ptLabel) ptLabel.textContent = a.dataset.label || '';
      carryLabel(a.dataset.label);
      body.classList.add('is-leaving');
      setTimeout(() => history.back(), 750);
    } else history.back();
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-page]');
    if (!a || e.defaultPrevented) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || a.target === '_blank') return;
    // a rail that was just dragged should not open a page
    if (a.closest('[data-rail]')?.dataset.dragged === '1') { e.preventDefault(); return; }
    e.preventDefault();
    const go = () => leaveTo(a.href, a.dataset.label);
    if (body.classList.contains('menu-open')) { setMenu(false); setTimeout(go, 300); } else go();
  });
  // coming back via the browser's back button (bfcache) — clear the curtain
  window.addEventListener('pageshow', e => {
    if (e.persisted) { body.classList.remove('is-leaving'); lockScroll(false); }
  });

  /* ---------------- menu ---------------- */
  const burger = $('#burger');
  const menu = $('#menu');
  const menuImg = $('[data-menu-img]');
  function setMenu(open) {
    if (!menu) return;
    body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', !open);
    lockScroll(open);
  }
  if (burger && menu) {
    burger.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
    $$('.menu__links a').forEach(a => {
      a.addEventListener('mouseenter', () => {
        if (!a.dataset.img || menuImg.getAttribute('src') === a.dataset.img) return;
        menuImg.style.opacity = 0;
        setTimeout(() => { menuImg.src = a.dataset.img; menuImg.style.opacity = 1; }, 220);
      });
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && body.classList.contains('menu-open')) setMenu(false);
    });
  }

  /* ---------------- in-page anchor links ---------------- */
  const prefillHooks = [];
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-scrollto]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href[0] !== '#') return;
    e.preventDefault();
    prefillHooks.forEach(fn => fn(a));
    const go = () => scrollToEl(href === '#top' ? body : href);
    if (body.classList.contains('menu-open')) { setMenu(false); setTimeout(go, 450); }
    else go();
  });

  /* ---------------- header: hide on scroll down, keep contrast ---------------- */
  const header = $('#header');
  let lastY = scrollY();
  const headerState = { top: () => scrollY() < 10 };   // pages can override (index uses the hero)
  const updateHeader = () => {
    if (!header) return;
    const y = scrollY();
    const atTop = headerState.top();
    header.classList.toggle('at-top', atTop);
    if (!body.classList.contains('menu-open') && !atTop && y > H() * 0.6) {
      if (y > lastY + 6) header.classList.add('is-hidden');
      else if (y < lastY - 6) header.classList.remove('is-hidden');
    } else header.classList.remove('is-hidden');
    lastY = y;
  };
  const H = () => window.innerHeight;

  /* ---------------- sideways rails ---------------- */
  const rails = [];
  function initRail(rail) {
    const id = rail.id;
    const ctrl = id && $(`[data-rail-ctrl="${id}"]`);
    const bar = id && $(`[data-rail-bar="${id}"]`);
    const btns = ctrl ? $$('.rail-btn', ctrl) : [];
    const refresh = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      const frac = rail.scrollWidth ? clamp(rail.clientWidth / rail.scrollWidth) : 1;
      const p = max > 0 ? clamp(rail.scrollLeft / max) : 0;
      if (bar) {
        bar.style.width = `${frac * 100}%`;
        bar.style.transform = `translateX(${p * (1 / frac - 1) * 100}%)`;
      }
      btns.forEach(b => {
        const dir = +b.dataset.dir;
        b.disabled = max <= 2 || (dir < 0 ? rail.scrollLeft <= 2 : rail.scrollLeft >= max - 2);
      });
      rail.classList.toggle('at-start', rail.scrollLeft <= 2);
      rail.classList.toggle('at-end', rail.scrollLeft >= max - 2);
    };
    const step = () => {
      const card = $('.rail__track > :not(.is-out)', rail);
      const w = card ? card.getBoundingClientRect().width + 32 : rail.clientWidth * 0.8;
      return Math.max(w, rail.clientWidth * 0.5);
    };
    btns.forEach(b => b.addEventListener('click', () => rail.scrollBy({ left: +b.dataset.dir * step(), behavior: reduced ? 'auto' : 'smooth' })));
    rail.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        rail.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * step(), behavior: reduced ? 'auto' : 'smooth' });
      }
    });

    /* click-and-drag for mouse users */
    let down = false, startX = 0, startL = 0, moved = 0;
    rail.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = 0; startX = e.clientX; startL = rail.scrollLeft;
      rail.dataset.dragged = '0';
    });
    window.addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 6) {
        rail.classList.add('is-dragging');
        rail.dataset.dragged = '1';
        rail.scrollLeft = startL - dx;
      }
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      rail.classList.remove('is-dragging');
      setTimeout(() => { rail.dataset.dragged = '0'; }, 50);
    });
    rail.addEventListener('dragstart', e => e.preventDefault());
    rail.addEventListener('click', e => { if (rail.dataset.dragged === '1') { e.preventDefault(); e.stopPropagation(); } }, true);

    rail.addEventListener('scroll', refresh, { passive: true });
    rails.push(refresh);
    refresh();
    return refresh;
  }
  const refreshRails = () => rails.forEach(fn => fn());
  window.addEventListener('resize', refreshRails);
  window.addEventListener('load', refreshRails);

  /* ---------------- footer: journey links ---------------- */
  const fj = $('#footerJourneys');
  if (fj && window.JOURNEYS) {
    fj.innerHTML = window.JOURNEYS.map(j => `<a href="tour.html?j=${j.slug}" data-page data-label="${j.title}">${j.title}</a>`).join('');
  }
  const yr = $('#year'); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------------- reveal on enter ---------------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target.__revealEl || en.target;
      el.classList.add('in');
      io.unobserve(en.target);
      const n = el.querySelector('[data-count]');
      if (n) countUp(n);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  const observeReveals = (root = document) => {
    $$('.reveal', root).forEach(el => io.observe(el));
    // clipped elements report no visible area, so watch their parent instead
    $$('.clip-reveal', root).forEach(el => { const host = el.parentElement; host.__revealEl = el; io.observe(host); });
  };
  function countUp(el) {
    const to = +el.dataset.count; const t0 = performance.now(); const dur = 1400;
    const tick = now => {
      const t = clamp((now - t0) / dur);
      el.textContent = Math.round(ease(t) * to);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------------- SDF (blueprint module A) ---------------- */
  // Total SDF = nights × Σ(guest rate). Intl USD 100, Indian INR 1,200;
  // children 6–12 pay 50%, children 5 and under are exempt.
  const sdf = ({ nights, adults, kids, intl }) => {
    const rate = intl ? 100 : 1200;
    return nights * (adults * rate + kids * rate * 0.5);
  };
  const money = (n, intl) => `${intl ? 'USD' : 'INR'} ${Math.round(n).toLocaleString('en-US')}`;

  window.WB = {
    $, $$, clamp, ease, easeInOut, reduced, lenis, scrollY, scrollToEl, lockScroll,
    finishLoad, onLoaded: fn => (loaded ? fn() : loadHooks.push(fn)),
    onPrefill: fn => prefillHooks.push(fn),
    headerState, updateHeader, initRail, refreshRails, observeReveals, sdf, money, leaveTo, setMenu
  };

  // keep the header in sync on every page
  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { updateHeader(); ticking = false; });
  };
  if (lenis) lenis.on('scroll', onScroll);
  window.addEventListener('scroll', onScroll, { passive: true });
  updateHeader();
})();
