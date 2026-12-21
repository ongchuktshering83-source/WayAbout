/* What makes a sideways rail work: prev / next buttons, arrow keys,
   click-and-drag for mouse users (a drag never counts as a click), and a
   progress line. Shared by RailSection and the hotel photo strips.

   const rail = useRail();
   <button ref={rail.btn(0)} onClick={() => rail.move(-1)} />
   <div ref={rail.railRef} onScroll={rail.refresh} onKeyDown={rail.onKeyDown}>…</div>
   <span ref={rail.barRef} />                                                  */
import { useCallback, useEffect, useRef } from 'react';
import { clamp, reduced } from '../lib/util.js';

export function useRail({ itemSelector = '.rail__track > :not(.is-out)', gap = 32 } = {}) {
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

  const move = useCallback(dir => {
    const rail = railRef.current;
    if (!rail) return;
    const card = rail.querySelector(itemSelector);
    const w = card ? card.getBoundingClientRect().width + gap : rail.clientWidth * 0.8;
    rail.scrollBy({ left: dir * Math.max(w, rail.clientWidth * 0.5), behavior: reduced ? 'auto' : 'smooth' });
  }, [itemSelector, gap]);

  const onKeyDown = useCallback(e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); }
  }, [move]);

  const btn = i => el => { btns.current[i] = el; };

  /* click-and-drag for mouse users */
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return undefined;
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
    // a rail that was just dragged should not open anything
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

  return { railRef, barRef, btn, move, refresh, onKeyDown };
}
