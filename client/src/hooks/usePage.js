import { useEffect, useLayoutEffect } from 'react';
import { clamp, ease } from '../lib/util.js';

/* body class, <title> and meta description for a page */
export function usePage(pageClass, title, description) {
  useLayoutEffect(() => {
    document.body.classList.add(pageClass);
    return () => document.body.classList.remove(pageClass);
  }, [pageClass]);
  useEffect(() => {
    if (title) document.title = title;
    const meta = document.querySelector('meta[name="description"]');
    if (meta && description) meta.setAttribute('content', description);
  }, [title, description]);
}

function countUp(el) {
  const to = +el.dataset.count;
  const t0 = performance.now();
  const dur = 1400;
  const tick = now => {
    const t = clamp((now - t0) / dur);
    el.textContent = Math.round(ease(t) * to);
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* .reveal / .clip-reveal elements fade in as they enter the viewport */
export function useReveals(rootRef, deps = []) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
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
    root.querySelectorAll('.reveal').forEach(el => io.observe(el));
    // clipped elements report no visible area, so watch their parent instead
    root.querySelectorAll('.clip-reveal').forEach(el => {
      const host = el.parentElement;
      host.__revealEl = el;
      io.observe(host);
    });
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
