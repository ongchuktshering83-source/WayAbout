/* Photos & videos: upload, describe, delete; plus the picker used by every
   photo or video field in the admin area. Files are saved in
   client/public/assets/img and client/public/assets/video. */
import { useEffect, useRef, useState } from 'react';
import { adminApi, fmtBytes } from './api.js';

const ACCEPT = { image: 'image/jpeg,image/png,image/webp,image/gif,image/svg+xml', video: 'video/mp4,video/webm,video/quicktime' };
const fileName = src => String(src).split('/').pop();

/* upload one or more files; reports each finished file */
export function UploadButton({ type, onUploaded, label = 'Upload', className = 'adm-btn' }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const pick = async e => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    setError('');
    for (const [i, f] of files.entries()) {
      setBusy(files.length > 1 ? `Uploading ${i + 1} of ${files.length}…` : 'Uploading…');
      try { onUploaded(await adminApi.uploadMedia(f)); } catch (err) { setError(`${f.name}: ${err.message}`); }
    }
    setBusy('');
  };
  return (
    <span className="adm-upload">
      <button type="button" className={className} onClick={() => ref.current.click()} disabled={!!busy}>{busy || label}</button>
      <input ref={ref} type="file" hidden multiple accept={type ? ACCEPT[type] : `${ACCEPT.image},${ACCEPT.video}`} onChange={pick} />
      {error && <span className="adm-error">{error}</span>}
    </span>
  );
}

function Thumb({ item, src, type }) {
  const s = item ? item.src : src;
  const t = item ? item.type : type;
  if (!s) return <span className="adm-thumbbox adm-thumbbox--empty">None</span>;
  return t === 'video'
    ? <video className="adm-thumbbox" src={s} muted preload="metadata" />
    : <img className="adm-thumbbox" src={s} alt="" loading="lazy" />;
}

/* which photos belong to the hotels section and which are logos, so they can be kept apart */
const inHotels = home => new Set((home.value.hotels?.items || []).flatMap(h => [h.img, ...(h.gallery || []).map(g => g.img)]).filter(Boolean));
const inLogos = home => new Set((home.value.affiliations?.items || []).map(a => a.logo).filter(Boolean));
const GROUPS = [['travel', 'Travel photos'], ['hotels', 'Hotel photos'], ['logos', 'Logos'], ['all', 'All']];

/* pop-up library. Pick one file (onPick), or several (onPickMany; `taken` are
   already chosen, `max` is how many more fit) */
export function MediaPicker({ type, value, onPick, onPickMany, onClose, title, group = 'all', taken = [], max = Infinity }) {
  const many = !!onPickMany;
  const [list, setList] = useState(null);
  const [groups, setGroups] = useState({ hotels: new Set(), logos: new Set() });
  const [show, setShow] = useState(group);
  const [chosen, setChosen] = useState([]);
  const [q, setQ] = useState('');
  useEffect(() => { adminApi.media().then(all => setList(all.filter(m => m.type === type))).catch(() => setList([])); }, [type]);
  useEffect(() => { if (type === 'image') adminApi.content('home').then(h => setGroups({ hotels: inHotels(h), logos: inLogos(h) })).catch(() => {}); }, [type]);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const find = q.trim().toLowerCase();
  const groupOf = src => (groups.logos.has(src) ? 'logos' : groups.hotels.has(src) ? 'hotels' : 'travel');
  // a search looks through everything, whichever group is open
  const shown = (list || []).filter(m => (find
    ? `${m.src} ${m.alt || ''}`.toLowerCase().includes(find)
    : type !== 'image' || show === 'all' || show === groupOf(m.src)));
  const toggle = src => setChosen(c => (c.includes(src) ? c.filter(x => x !== src) : c.length < max ? [...c, src] : c));
  const word = type === 'video' ? 'video' : 'photo';
  return (
    <div className="adm-modal" role="dialog" aria-modal="true" aria-label={title || `Choose a ${word}`} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="adm-modal__box">
        <div className="adm-modal__head">
          <h2>{title || `Choose a ${word}`}</h2>
          <input className="adm-search" type="search" placeholder="Search, e.g. Punakha" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
          <UploadButton type={type} label={`Upload new ${word}${many ? 's' : ''}`}
            onUploaded={m => { setList(l => [m, ...(l || [])]); if (many) toggle(m.src); else onPick(m.src); }} />
          <button type="button" className="adm-btn" onClick={onClose}>{many ? 'Cancel' : 'Close'}</button>
          {type === 'image' && !find && (
            <div className="adm-modal__groups">
              {GROUPS.map(([k, l]) => <button type="button" key={k} className={`adm-chip${show === k ? ' is-on' : ''}`} aria-pressed={show === k} onClick={() => setShow(k)}>{l}</button>)}
            </div>
          )}
        </div>
        {!list ? <p className="adm-empty">Loading…</p> : !shown.length ? <p className="adm-empty">{find ? 'Nothing found. Try another word.' : 'Nothing here yet. Upload one with the button above.'}</p> : (
          <div className={`adm-pics adm-pics--big${show === 'logos' && !find ? ' adm-pics--logos' : ''}`}>
            {shown.map(m => {
              const n = chosen.indexOf(m.src), had = many && taken.includes(m.src);
              const on = many ? n >= 0 : value === m.src;
              return (
                <button type="button" key={m.src} disabled={had} className={`adm-pic${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => (many ? toggle(m.src) : onPick(m.src))} title={m.alt || fileName(m.src)}>
                  <Thumb item={m} />
                  <small>{had ? 'Already added' : m.alt || fileName(m.src)}</small>
                  {n >= 0 && <span>{n + 1}</span>}
                </button>
              );
            })}
          </div>
        )}
        {many && (
          <div className="adm-modal__foot">
            <span className="adm-msg">{max <= 0 ? 'This journey already has 12 photos, the most it can hold. Remove one first.' : chosen.length >= max ? `That is the most this journey can hold (12 photos).` : 'Click the photos you want, in the order you want them.'}</span>
            <button type="button" className="adm-btn adm-btn--primary" disabled={!chosen.length} onClick={() => onPickMany(chosen)}>{chosen.length ? `Add ${chosen.length} photo${chosen.length > 1 ? 's' : ''}` : 'Add photos'}</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* a photo or video field: preview, choose, clear */
export function MediaField({ type, logo, value, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`adm-mediafield${logo ? ' adm-mediafield--logo' : ''}`}>
      <Thumb src={value} type={type} />
      <div className="adm-mediafield__side">
        <span className="adm-mediafield__name">{value ? fileName(value) : `No ${type === 'video' ? 'video' : 'photo'} chosen`}</span>
        <span className="adm-mediafield__btns">
          <button type="button" className="adm-btn" onClick={() => setOpen(true)}>{value ? 'Change' : 'Choose'}</button>
          {value && <button type="button" className="adm-link adm-link--danger" onClick={() => onChange('')}>Remove</button>}
        </span>
      </div>
      {open && <MediaPicker type={type} group={logo ? 'logos' : 'all'} title={logo ? 'Choose a logo' : undefined} value={value} onPick={src => { onChange(src); setOpen(false); }} onClose={() => setOpen(false)} />}
    </div>
  );
}

/* ---------------- library page ---------------- */
function MediaRow({ m, onChange, onDelete }) {
  const [alt, setAlt] = useState(m.alt || '');
  const [credit, setCredit] = useState(m.credit || '');
  const [state, setState] = useState('');
  const dirty = alt !== (m.alt || '') || credit !== (m.credit || '');
  const save = async () => {
    setState('Saving…');
    try { await adminApi.saveAlt(m.src, alt, credit); onChange({ ...m, alt, credit }); setState('Saved'); } catch (err) { setState(err.message); }
  };
  const enter = e => { if (e.key === 'Enter') { e.preventDefault(); if (dirty) save(); } };
  return (
    <li className="adm-media">
      <a href={m.src} target="_blank" rel="noreferrer" className="adm-media__thumb"><Thumb item={m} /></a>
      <div className="adm-media__info">
        <strong>{fileName(m.src)}</strong>
        <small>{m.type === 'video' ? 'Video' : 'Photo'} · {fmtBytes(m.bytes)} · {m.used ? 'used on the website' : 'not used'}</small>
        <label className="adm-field">
          Description <small>What the photo shows, for screen readers and search engines</small>
          <input value={alt} onChange={e => { setAlt(e.target.value); setState(''); }} onKeyDown={enter} />
        </label>
        <label className="adm-field">
          Photo credit <small>Leave empty for your own photos. Shown in the footer of every page that uses it, e.g. Marcus Westberg / Department of Tourism – Bhutan</small>
          <input value={credit} onChange={e => { setCredit(e.target.value); setState(''); }} onKeyDown={enter} />
        </label>
        <span className="adm-media__actions">
          <button type="button" className="adm-btn" onClick={save} disabled={!dirty}>Save</button>
          <span className="adm-msg">{state}</span>
          <button type="button" className="adm-link adm-link--danger" disabled={m.used} title={m.used ? 'Replace it everywhere it is used first' : ''} onClick={() => onDelete(m)}>Delete</button>
        </span>
      </div>
    </li>
  );
}

/* photos the site uses whose file is not in the folder yet, with the stand-in shown meanwhile */
function MissingPhotos({ missing }) {
  if (!missing.length) return null;
  return (
    <section className="adm-card adm-missing">
      <h2>{missing.length} photo{missing.length > 1 ? 's' : ''} not on the site yet</h2>
      <p className="adm-note">These photos are chosen on the site but their files are not in the photo folder, so visitors see the stand-in photo instead. To show the real photo, upload a file with exactly the name listed. It then appears everywhere it is chosen.</p>
      <ul>
        {missing.map(m => (
          <li key={m.src}>
            <img className="adm-thumbbox" src={m.standIn} alt="" loading="lazy" />
            <div>
              <strong>{fileName(m.src)}</strong>
              {m.alt && <span>{m.alt}</span>}
              {m.credit && <small>Credit: {m.credit}</small>}
              <small>Showing meanwhile: {fileName(m.standIn)}</small>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function MediaLibrary() {
  const [list, setList] = useState(null);
  const [missing, setMissing] = useState([]);
  const [msg, setMsg] = useState('');
  const [show, setShow] = useState('all');
  const loadMissing = () => adminApi.missingMedia().then(setMissing).catch(() => setMissing([]));
  useEffect(() => { adminApi.media().then(setList).catch(err => setMsg(err.message)); loadMissing(); }, []);

  const remove = async m => {
    if (!window.confirm(`Permanently delete ${fileName(m.src)}? This cannot be undone.`)) return;
    try { await adminApi.deleteMedia(m.src); setList(l => l.filter(x => x.src !== m.src)); setMsg(`${fileName(m.src)} deleted.`); } catch (err) { setMsg(err.message); }
  };
  const shown = (list || []).filter(m => show === 'all' || (show === 'unused' ? !m.used : m.type === show));

  return (
    <div>
      <header className="adm-head adm-head--row">
        <div>
          <h1>Photos &amp; videos</h1>
          <p>Upload photos and videos here, then choose them anywhere on the site. Files that are in use cannot be deleted. Large photos load slowly: about 2000 pixels wide and under 1 MB works well.</p>
        </div>
        <UploadButton label="Upload files" className="adm-btn adm-btn--primary" onUploaded={m => { setList(l => [m, ...(l || [])]); setMsg(`${fileName(m.src)} uploaded.`); loadMissing(); }} />
      </header>
      {msg && <p className="adm-msg adm-msg--block">{msg}</p>}
      <MissingPhotos missing={missing} />
      <div className="adm-filters">
        {[['all', 'All'], ['image', 'Photos'], ['video', 'Videos'], ['unused', 'Not used']].map(([k, l]) => (
          <button type="button" key={k} className={`adm-chip${show === k ? ' is-on' : ''}`} onClick={() => setShow(k)}>{l}</button>
        ))}
      </div>
      {!list ? <p className="adm-empty">Loading…</p> : !shown.length ? <p className="adm-empty">Nothing to show.</p> : (
        <ul className="adm-medialist">
          {shown.map(m => <MediaRow key={m.src} m={m} onChange={n => setList(l => l.map(x => (x.src === n.src ? n : x)))} onDelete={remove} />)}
        </ul>
      )}
    </div>
  );
}
