/* =========================================================
   Shared behaviour for every page (was js/site.js)
   smooth scroll · loader · page transitions · menu · header
   scroll restoration · in-page anchors
   ========================================================= */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import Lenis from 'lenis';
import { easeInOut, reduced } from '../lib/util.js';

const SiteCtx = createContext(null);
export const useSite = () => useContext(SiteCtx);

const body = () => document.body;

export function SiteProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const navType = useNavigationType();

  const lenisRef = useRef(null);
  const loadedRef = useRef(false);
  const loadHooks = useRef([]);
  const scrollFns = useRef(new Set());
  const headerRef = useRef(null);
  const headerTop = useRef(() => window.scrollY < 10);
  const lastY = useRef(0);
  const positions = useRef({});          // scroll position per history entry
  const keyRef = useRef(location.key);
  const busy = useRef(false);            // a page transition is running
  const [loaderLabel, setLoaderLabel] = useState('');
  const [ptLabel, setPtLabel] = useState('');
  const [menuOpen, setMenuOpenState] = useState(false);
  const menuOpenRef = useRef(false);

  /* ---------------- smooth scroll ---------------- */
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (reduced) return undefined;
    const lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.4 });
    lenisRef.current = lenis;
    let id;
    const raf = t => { lenis.raf(t); id = requestAnimationFrame(raf); };
    id = requestAnimationFrame(raf);
    return () => { cancelAnimationFrame(id); lenis.destroy(); lenisRef.current = null; };
  }, []);

  // Lenis caches the page height; after a route change it would clamp to the
  // previous page's height, so re-measure before every programmatic scroll.
  const jumpTo = useCallback(y => {
    const lenis = lenisRef.current;
    if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); }
    else window.scrollTo(0, y);
  }, []);

  const scrollToEl = useCallback((target, opts = {}) => {
    const el = typeof target === 'string'
      ? (target === '#top' ? document.body : document.getElementById(decodeURIComponent(target.replace(/^#/, ''))))
      : target;
    if (!el) return;
    const { offset = 0, ...rest } = opts;
    const top = el === document.body || el.id === 'top' ? 0 : el.getBoundingClientRect().top + window.scrollY + offset;
    if (lenisRef.current) { lenisRef.current.resize(); lenisRef.current.scrollTo(top, { duration: 1.6, easing: easeInOut, ...rest }); }
    else window.scrollTo({ top, behavior: reduced || rest.immediate ? 'auto' : 'smooth' });
  }, []);

  const lockScroll = useCallback(on => {
    const lenis = lenisRef.current;
    if (lenis) { if (on) lenis.stop(); else lenis.start(); }
    document.documentElement.style.overflow = on ? 'hidden' : '';
  }, []);

  /* ---------------- loader ---------------- */
  const finishLoad = useCallback(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    body().classList.remove('is-loading');
    const hooks = loadHooks.current;
    loadHooks.current = [];
    hooks.forEach(fn => fn());
  }, []);
  const onLoaded = useCallback(fn => {
    if (loadedRef.current) fn(); else loadHooks.current.push(fn);
  }, []);

  // safety net: never leave the loader up for long
  useEffect(() => {
    if (loadedRef.current) return undefined;
    const t = setTimeout(finishLoad, 3200);
    return () => clearTimeout(t);
  }, [location.key, finishLoad]);

  /* ---------------- header: hide on scroll down, keep contrast ---------------- */
  const updateHeader = useCallback(() => {
    const header = headerRef.current;
    if (!header) return;
    const y = window.scrollY;
    const atTop = headerTop.current();
    header.classList.toggle('at-top', atTop);
    if (!menuOpenRef.current && !atTop && y > window.innerHeight * 0.6) {
      if (y > lastY.current + 6) header.classList.add('is-hidden');
      else if (y < lastY.current - 6) header.classList.remove('is-hidden');
    } else header.classList.remove('is-hidden');
    lastY.current = y;
  }, []);
  const setHeaderTop = useCallback(fn => { headerTop.current = fn; updateHeader(); }, [updateHeader]);

  /* ---------------- one throttled scroll loop for the whole site ---------------- */
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!busy.current) positions.current[keyRef.current] = window.scrollY;
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        updateHeader();
        scrollFns.current.forEach(fn => fn());
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [updateHeader]);
  const onScrollFrame = useCallback(fn => {
    scrollFns.current.add(fn);
    return () => scrollFns.current.delete(fn);
  }, []);

  /* ---------------- menu ---------------- */
  const setMenu = useCallback(open => {
    menuOpenRef.current = open;
    setMenuOpenState(open);
    body().classList.toggle('menu-open', open);
    lockScroll(open);
  }, [lockScroll]);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && menuOpenRef.current) setMenu(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [setMenu]);

  /* ---------------- page-to-page transitions ---------------- */
  // `to` is a path, or -1 for "back". The curtain (.pt) closes, then is swapped
  // for the loader without any fade so both read as one loading screen.
  const leaveTo = useCallback((to, label = '', delay = 950) => {
    if (busy.current) return;
    const go = () => (to === -1 ? navigate(-1) : navigate(to));
    if (reduced) { go(); return; }
    busy.current = true;
    setPtLabel(label);
    body().classList.add('is-leaving');
    lockScroll(true);
    setTimeout(() => {
      setLoaderLabel(label);
      loadedRef.current = false;
      const b = body();
      b.classList.add('is-swapping', 'is-loading');
      b.classList.remove('is-leaving');
      void b.offsetHeight;   // apply without transitions
      requestAnimationFrame(() => b.classList.remove('is-swapping'));
      lockScroll(false);
      busy.current = false;
      go();
    }, delay);
  }, [navigate, lockScroll]);

  /* every link on the site goes through here */
  const goTo = useCallback((to, { label = '', back = false } = {}) => {
    const url = new URL(to, window.location.origin);
    const samePage = url.pathname === location.pathname && url.search === location.search;
    if (samePage && url.hash) {
      const go = () => scrollToEl(url.hash);
      if (menuOpenRef.current) { setMenu(false); setTimeout(go, 450); } else go();
      return;
    }
    const run = () => {
      // "Back": return to the previous page on this site (keeps its scroll position);
      // if the visitor arrived directly, follow the link instead.
      if (back && location.key !== 'default') leaveTo(-1, label, 750);
      else leaveTo(url.pathname + url.search + url.hash, label);
    };
    if (menuOpenRef.current) { setMenu(false); setTimeout(run, 300); } else run();
  }, [location, scrollToEl, setMenu, leaveTo]);

  /* ---------------- scroll position on every route change ---------------- */
  useLayoutEffect(() => {
    keyRef.current = location.key;
    const saved = navType === 'POP' ? positions.current[location.key] : undefined;
    if (saved != null) {
      jumpTo(saved);
      onLoaded(() => jumpTo(saved));
    } else {
      jumpTo(0);
      if (location.hash.length > 1) {
        onLoaded(() => setTimeout(() => scrollToEl(location.hash, { immediate: true }), 60));
      }
    }
    lastY.current = window.scrollY;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  const value = useMemo(() => ({
    reduced, lenis: () => lenisRef.current, scrollToEl, lockScroll,
    finishLoad, onLoaded, loaderLabel, ptLabel,
    headerRef, setHeaderTop, updateHeader, onScrollFrame,
    menuOpen, setMenu, goTo
  }), [scrollToEl, lockScroll, finishLoad, onLoaded, loaderLabel, ptLabel, setHeaderTop, updateHeader, onScrollFrame, menuOpen, setMenu, goTo]);

  return <SiteCtx.Provider value={value}>{children}</SiteCtx.Provider>;
}
