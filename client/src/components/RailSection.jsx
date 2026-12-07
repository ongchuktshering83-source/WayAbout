/* Sideways rail: buttons, arrow keys, click-and-drag, progress bar. */
import { useCallback, useEffect, useRef } from 'react';
import { clamp, reduced } from '../lib/util.js';

export default function RailSection({
  id, sectionId, className = '', head, ariaLabel, sectionLabel, prevLabel, nextLabel,
  trackClassName = '', resetKey, onRailScroll, children
}) {
  const railRef = useRef(null);
  const barRef = useRef(null);
  const btns = useRef([]);

  const refresh = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    const max = rail.scrollWidth - rail.clientWidth;
    const frac = rail.scrollWidth ? clamp(rail.clientWidth / rail.scrollWidth) : 1;
    const p = max > 0 ? clamp(rail.scrollLeft / max) : 0;
    if (barRef.current) {
      barRef.current.style.width = `${frac * 100}%`;
      barRef.current.style.transform = `translateX(${p * (1 / frac - 1) * 100}%)`;
    }
    btns.current.forEach((b, i) => {
      if (!b) return;
      const dir = i === 0 ? -1 : 1;
      b.disabled = max <= 2 || (dir < 0 ? rail.scrollLeft <= 2 : rail.scrollLeft >= max - 2);
    });
    rail.classList.toggle('at-start', rail.scrollLeft <= 2);
    rail.classList.toggle('at-end', rail.scrollLeft >= max - 2);
  }, []);

  const step = () => {
    const rail = railRef.current;
    const card = rail.querySelector('.rail__track > :not(.is-out)');
    const w = card ? card.getBoundingClientRect().width + 32 : rail.clientWidth * 0.8;
    return Math.max(w, rail.clientWidth * 0.5);
  };
  const move = dir => railRef.current.scrollBy({ left: dir * step(), behavior: reduced ? 'auto' : 'smooth' });

  /* click-and-drag for mouse users */
  useEffect(() => {
    const rail = railRef.current;
    let down = false, startX = 0, startL = 0, moved = 0;
    const onDown = e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = 0; startX = e.clientX; startL = rail.scrollLeft;
      rail.dataset.dragged = '0';
    };
    const onMove = e => {
      if (!down) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 6) {
        rail.classList.add('is-dragging');
        rail.dataset.dragged = '1';
        rail.scrollLeft = startL - dx;
      }
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      rail.classList.remove('is-dragging');
      setTimeout(() => { rail.dataset.dragged = '0'; }, 50);
    };
    const noDrag = e => e.preventDefault();
    // a rail that was just dragged should not open a page
    const swallow = e => { if (rail.dataset.dragged === '1') { e.preventDefault(); e.stopPropagation(); } };

    rail.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    rail.addEventListener('dragstart', noDrag);
    rail.addEventListener('click', swallow, true);
    window.addEventListener('resize', refresh);
    window.addEventListener('load', refresh);
    refresh();
    return () => {
      rail.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      rail.removeEventListener('dragstart', noDrag);
      rail.removeEventListener('click', swallow, true);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('load', refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (resetKey === undefined) return;
    railRef.current.scrollTo({ left: 0, behavior: 'auto' });
    refresh();
  }, [resetKey, refresh]);

  return (
    <section className={`rail-section ${className}`} id={sectionId} aria-label={sectionLabel}>
      <div className="rail-head">
        {head}
        <div className="rail-ctrl">
          <span className="rail-ctrl__hint">swipe or scroll sideways</span>
          <button type="button" className="rail-btn" ref={el => { btns.current[0] = el; }} onClick={() => move(-1)} aria-label={prevLabel}>←</button>
          <button type="button" className="rail-btn" ref={el => { btns.current[1] = el; }} onClick={() => move(1)} aria-label={nextLabel}>→</button>
        </div>
      </div>
      <div
        className="rail" id={id} ref={railRef} data-rail="" data-lenis-prevent-horizontal="" tabIndex={0} aria-label={ariaLabel}
        onScroll={() => { refresh(); if (onRailScroll) onRailScroll(); }}
        onKeyDown={e => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); }
        }}
      >
        <div className={`rail__track ${trackClassName}`}>{children}</div>
      </div>
      <div className="rail-progress" aria-hidden="true"><span ref={barRef} /></div>
    </section>
  );
}
