/* A styled drop-down that replaces the browser's own <select> list, which
   cannot be styled and opens upward when the page is short below it.
   It always opens downward, matches the planner's glass look, and posts
   its value through a hidden input so FormData still sees `name`.
   Keyboard: Enter / Space / ↓ open; ↑ ↓ Home End move; Enter picks; Esc closes;
   typing a letter jumps to the next option starting with it. */
import { useEffect, useId, useRef, useState } from 'react';

export default function Select({ name, label, options, value, defaultValue, onChange, id }) {
  const uid = useId();
  const baseId = id || `sel${uid.replace(/:/g, '')}`;
  const opts = options.map(o => (typeof o === 'string' ? { value: o, label: o } : o));
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue ?? opts[0]?.value ?? '');
  const current = controlled ? value : inner;
  const selIndex = Math.max(0, opts.findIndex(o => o.value === current));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selIndex);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);

  const pick = i => {
    const v = opts[i]?.value;
    if (v === undefined) return;
    if (!controlled) setInner(v);
    if (onChange) onChange(v);
    setOpen(false);
    btnRef.current?.focus();
  };

  const openList = () => { setActive(selIndex); setOpen(true); };

  // close when clicking anywhere else
  useEffect(() => {
    if (!open) return;
    const away = e => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  // keep the highlighted option in view
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.children[active];
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const onKey = e => {
    const last = opts.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openList(); }
      return;
    }
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setActive(a => Math.min(last, a + 1)); break;
      case 'ArrowUp': e.preventDefault(); setActive(a => Math.max(0, a - 1)); break;
      case 'Home': e.preventDefault(); setActive(0); break;
      case 'End': e.preventDefault(); setActive(last); break;
      case 'Enter': case ' ': e.preventDefault(); pick(active); break;
      case 'Escape': e.preventDefault(); setOpen(false); break;
      case 'Tab': setOpen(false); break;
      default:
        if (e.key.length === 1) {
          const k = e.key.toLowerCase();
          const n = opts.length;
          for (let s = 1; s <= n; s++) {
            const i = (active + s) % n;
            if (String(opts[i].label).toLowerCase().startsWith(k)) { setActive(i); break; }
          }
        }
    }
  };

  return (
    <div className="field" ref={rootRef}>
      <span id={`${baseId}-label`}>{label}</span>
      <div className={`dsel${open ? ' is-open' : ''}`}>
        <input type="hidden" name={name} value={current} />
        <button
          type="button" ref={btnRef} className="dsel__btn" id={`${baseId}-btn`}
          aria-haspopup="listbox" aria-expanded={open} aria-controls={`${baseId}-list`}
          aria-labelledby={`${baseId}-label ${baseId}-btn`}
          aria-activedescendant={open ? `${baseId}-o${active}` : undefined}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onKey}
        >
          <span className="dsel__value">{opts[selIndex]?.label}</span>
          <span className="dsel__chev" aria-hidden="true" />
        </button>
        <ul className="dsel__list" id={`${baseId}-list`} role="listbox" ref={listRef} aria-labelledby={`${baseId}-label`} data-lenis-prevent hidden={!open}>
          {opts.map((o, i) => (
            <li
              key={`${o.value}-${i}`} id={`${baseId}-o${i}`} role="option"
              aria-selected={i === selIndex}
              className={`dsel__opt${i === active ? ' is-active' : ''}`}
              onPointerEnter={() => setActive(i)}
              onPointerDown={e => e.preventDefault()}
              onClick={() => pick(i)}
            >{o.label}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
