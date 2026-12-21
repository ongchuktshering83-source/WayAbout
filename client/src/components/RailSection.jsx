/* Sideways rail: buttons, arrow keys, click-and-drag, progress bar. */
import { useEffect } from 'react';
import { useRail } from '../hooks/useRail.js';

export default function RailSection({
  id, sectionId, className = '', head, ariaLabel, sectionLabel, prevLabel, nextLabel,
  trackClassName = '', resetKey, onRailScroll, children
}) {
  const { railRef, barRef, btn, move, refresh, onKeyDown } = useRail();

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
          <button type="button" className="rail-btn" ref={btn(0)} onClick={() => move(-1)} aria-label={prevLabel}>←</button>
          <button type="button" className="rail-btn" ref={btn(1)} onClick={() => move(1)} aria-label={nextLabel}>→</button>
        </div>
      </div>
      <div
        className="rail" id={id} ref={railRef} data-rail="" data-lenis-prevent-horizontal="" tabIndex={0} aria-label={ariaLabel}
        onScroll={() => { refresh(); if (onRailScroll) onRailScroll(); }}
        onKeyDown={onKeyDown}
      >
        <div className={`rail__track ${trackClassName}`}>{children}</div>
      </div>
      <div className="rail-progress" aria-hidden="true"><span ref={barRef} /></div>
    </section>
  );
}
