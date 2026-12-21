/* Full-screen photo viewer: prev / next buttons, arrow keys, swipe, a
   caption and counter. Esc, the close button or a click on the backdrop
   closes it; the page underneath does not scroll while it is open, and
   focus goes back to whatever opened it. */
import { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSite } from '../site/SiteContext.jsx';

const pad = n => String(n).padStart(2, '0');

export default function Lightbox({ photos, index, onIndex, onClose, label = 'Photos' }) {
  const { lockScroll } = useSite();
  const closeRef = useRef(null);
  const swipe = useRef(null);
  const swiped = useRef(false);
  const open = index != null && photos.length > 0;
  const count = photos.length;

  const go = useCallback(dir => onIndex((index + dir + count) % count), [index, count, onIndex]);

  // lock the page, focus the close button, give focus back on close
  useEffect(() => {
    if (!open) return undefined;
    const back = document.activeElement;
    lockScroll(true);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      lockScroll(false);
      if (back && back.focus) back.focus({ preventScroll: true });
    };
  }, [open, lockScroll]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      else if (e.key === 'ArrowRight' && count > 1) { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' && count > 1) { e.preventDefault(); go(-1); }
      else if (e.key === 'Tab') {
        // keep keyboard focus inside the viewer
        const els = [...document.querySelectorAll('.lbox button')];
        const i = els.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); els[els.length - 1].focus(); }
        else if (!e.shiftKey && i === els.length - 1) { e.preventDefault(); els[0].focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, count, go, onClose]);

  // preload the neighbours so next / previous feel instant
  useEffect(() => {
    if (!open || count < 2) return;
    [1, -1].forEach(d => { const im = new Image(); im.src = photos[(index + d + count) % count].img; });
  }, [open, index, count, photos]);

  if (!open) return null;
  const p = photos[index];

  const onPointerDown = e => { swipe.current = { x: e.clientX, y: e.clientY }; swiped.current = false; };
  const onPointerUp = e => {
    const s = swipe.current; swipe.current = null;
    if (!s || count < 2) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { swiped.current = true; go(dx < 0 ? 1 : -1); }
  };

  return createPortal(
    <div className="lbox" role="dialog" aria-modal="true" aria-label={label}
      onPointerDown={onPointerDown} onPointerUp={onPointerUp}
      onClick={e => {
        // a swipe that ends on the backdrop is not a click to close
        if (swiped.current) { swiped.current = false; return; }
        if (e.target === e.currentTarget || e.target.classList.contains('lbox__stage')) onClose();
      }}>
      <div className="lbox__bar">
        <p className="lbox__count" aria-live="polite">{pad(index + 1)} <span>/ {pad(count)}</span></p>
        <button type="button" className="lbox__close" ref={closeRef} onClick={onClose} aria-label="Close photo viewer">
          <span aria-hidden="true">Close</span> ✕
        </button>
      </div>
      <figure className="lbox__stage">
        <img key={p.img} className="lbox__img" src={p.img} alt={p.alt || ''} draggable="false" />
      </figure>
      {p.alt && <p className="lbox__caption">{p.alt}</p>}
      {count > 1 && (
        <>
          <button type="button" className="lbox__nav lbox__nav--prev" onClick={() => go(-1)} aria-label="Previous photo">←</button>
          <button type="button" className="lbox__nav lbox__nav--next" onClick={() => go(1)} aria-label="Next photo">→</button>
        </>
      )}
    </div>,
    document.body
  );
}
