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

/* modal grid of files of one type */
export function MediaPicker({ type, value, onPick, onClose }) {
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  useEffect(() => { adminApi.media().then(all => setList(all.filter(m => m.type === type))).catch(() => setList([])); }, [type]);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const shown = (list || []).filter(m => !q || m.src.toLowerCase().includes(q.toLowerCase()) || (m.alt || '').toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="adm-modal" role="dialog" aria-modal="true" aria-label={`Choose a ${type}`} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="adm-modal__box">
        <div className="adm-modal__head">
          <h2>Choose a {type === 'video' ? 'video' : 'photo'}</h2>
          <input className="adm-search" placeholder="Search by name or description" value={q} onChange={e => setQ(e.target.value)} />
          <UploadButton type={type} label={`Upload a new ${type === 'video' ? 'video' : 'photo'}`} className="adm-btn adm-btn--primary"
            onUploaded={m => { setList(l => [m, ...(l || [])]); onPick(m.src); }} />
          <button type="button" className="adm-btn" onClick={onClose}>Close</button>
        </div>
        {!list ? <p className="adm-empty">Loading…</p> : !shown.length ? <p className="adm-empty">Nothing here yet. Upload one with the button above.</p> : (
          <div className="adm-pics adm-pics--big">
            {shown.map(m => (
              <button type="button" key={m.src} className={`adm-pic${value === m.src ? ' is-on' : ''}`} onClick={() => onPick(m.src)} title={m.alt || fileName(m.src)}>
                <Thumb item={m} />
                <small>{fileName(m.src)}</small>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* a photo or video field: preview, choose, clear */
export function MediaField({ type, value, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="adm-mediafield">
      <Thumb src={value} type={type} />
      <div className="adm-mediafield__side">
        <span className="adm-mediafield__name">{value ? fileName(value) : `No ${type === 'video' ? 'video' : 'photo'} chosen`}</span>
        <span className="adm-mediafield__btns">
          <button type="button" className="adm-btn" onClick={() => setOpen(true)}>{value ? 'Change' : 'Choose'}</button>
          {value && <button type="button" className="adm-link adm-link--danger" onClick={() => onChange('')}>Remove</button>}
        </span>
      </div>
      {open && <MediaPicker type={type} value={value} onPick={src => { onChange(src); setOpen(false); }} onClose={() => setOpen(false)} />}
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
