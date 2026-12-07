import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminApi } from './api.js';

const THEMES = [['wellness', 'Wellness'], ['cultural', 'Cultural'], ['festival', 'Festivals'], ['adventure', 'Adventure'], ['agricultural', 'Agricultural']];

/* ---------------- list ---------------- */
export function JourneyList() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { adminApi.journeys().then(setList).catch(err => setError(err.message)); }, []);

  const save = async (j, patch) => {
    try {
      const saved = await adminApi.saveJourney(j.slug, { ...j, ...patch });
      setList(l => l.map(x => (x.slug === j.slug ? saved : x)).sort((a, b) => a.order - b.order));
    } catch (err) { setError(err.message); }
  };
  const move = async (i, dir) => {
    const a = list[i], b = list[i + dir];
    if (!a || !b) return;
    await save(a, { order: b.order });
    await save(b, { order: a.order });
  };

  return (
    <div>
      <header className="adm-head adm-head--row">
        <div>
          <h1>Journeys</h1>
          <p>The signature journeys shown on the website, in this order. Hidden journeys stay here but disappear from the site.</p>
        </div>
        <Link className="adm-btn adm-btn--primary" to="/admin/journeys/new">New journey</Link>
      </header>
      {error && <p className="adm-error">{error}</p>}
      {list && (
        <div className="adm-card adm-tablewrap">
          <table className="adm-table">
            <thead><tr><th>Order</th><th aria-label="Photo" /><th>Journey</th><th>Theme</th><th>Price</th><th>On website</th></tr></thead>
            <tbody>
              {list.map((j, i) => (
                <tr key={j.slug}>
                  <td className="adm-order">
                    <button type="button" className="adm-icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${j.title} up`}>↑</button>
                    <button type="button" className="adm-icon" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Move ${j.title} down`}>↓</button>
                  </td>
                  <td><img className="adm-thumb" src={j.img} alt="" /></td>
                  <td><Link to={`/admin/journeys/${j.slug}`}><strong>{j.title}</strong></Link><br /><small>{j.duration}</small></td>
                  <td>{j.themeLabel}</td>
                  <td>{j.baseUsd == null ? <small>on request</small> : `USD ${j.baseUsd.toLocaleString('en-US')}`}</td>
                  <td>
                    <label className="adm-switch">
                      <input type="checkbox" checked={j.published !== false} onChange={e => save(j, { published: e.target.checked })} />
                      <span>{j.published !== false ? 'Shown' : 'Hidden'}</span>
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ---------------- editor ---------------- */
const EMPTY = {
  slug: '', title: '', theme: [], themeLabel: '', duration: '', nights: 5, concept: '', intro: '', stay: '',
  img: '', gallery: [], baseUsd: null, baseInr: null, published: false,
  tiers: [
    { id: 'farmhouse', label: 'Authentic upgraded farmhouses', note: 'Mud-and-wood homesteads with modern comforts', usdPerNight: null, inrPerNight: null },
    { id: 'boutique', label: 'Boutique 5-star properties', note: 'Intimate lodges and design hotels', usdPerNight: null, inrPerNight: null },
    { id: 'luxury', label: 'Ultra-luxury portfolio', note: '', usdPerNight: null, inrPerNight: null }
  ],
  days: [['', '', '']]
};
const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
const numOrNull = v => (v === '' ? null : Number(v));
const EXTRAS = [
  ['farmhouse', 'Farmhouse details', '{ "style": "…", "amenities": ["…"], "dotsho": true }'],
  ['packing', 'Packing checklist', '[["Item", "Why you need it"]]'],
  ['departures', 'Departure choices', '[{ "label": "Choice A: …", "legs": [["From – to", "Time", "Details"]] }]']
];

function Field({ label, hint, error, children, wide, group }) {
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className={`adm-field${error ? ' is-invalid' : ''}${wide ? ' adm-field--wide' : ''}`}>
      {label}{hint && <small>{hint}</small>}
      {children}
      {error && <span className="adm-error">{error}</span>}
    </Tag>
  );
}

export function JourneyEditor() {
  const { slug } = useParams();
  const isNew = !slug;
  const navigate = useNavigate();
  const [j, setJ] = useState(isNew ? EMPTY : null);
  const [extras, setExtras] = useState({});
  const [images, setImages] = useState([]);
  const [places, setPlaces] = useState({});
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.images().then(setImages).catch(() => {});
    adminApi.places().then(setPlaces).catch(() => {});
    if (isNew) { setJ(EMPTY); setExtras({}); return; }
    adminApi.journeys().then(all => {
      const found = all.find(x => x.slug === slug);
      if (!found) { setMsg('Journey not found'); return; }
      setJ(found);
      setExtras(Object.fromEntries(EXTRAS.map(([k]) => [k, found[k] ? JSON.stringify(found[k], null, 2) : ''])));
    }).catch(err => setMsg(err.message));
  }, [slug, isNew]);

  if (!j) return <p className="adm-empty">{msg || 'Loading…'}</p>;

  const set = (k, v) => setJ(x => ({ ...x, [k]: v }));
  const setTier = (i, k, v) => set('tiers', j.tiers.map((t, n) => (n === i ? { ...t, [k]: v } : t)));
  const setDay = (i, n, v) => set('days', j.days.map((d, x) => (x === i ? d.map((c, y) => (y === n ? v : c)) : d)));
  const moveDay = (i, dir) => {
    const d = j.days.slice(); const k = i + dir;
    if (k < 0 || k >= d.length) return;
    [d[i], d[k]] = [d[k], d[i]];
    set('days', d);
  };
  const toggleGallery = src => setJ(x => ({ ...x, gallery: x.gallery.includes(src) ? x.gallery.filter(g => g !== src) : [...x.gallery, src] }));

  const save = async e => {
    e.preventDefault();
    const body = { ...j };
    const extraErrors = {};
    EXTRAS.forEach(([k, label]) => {
      const text = (extras[k] || '').trim();
      if (!text) { delete body[k]; return; }
      try { body[k] = JSON.parse(text); } catch { extraErrors.extras = `${label} is not valid JSON`; }
    });
    if (extraErrors.extras) { setErrors(extraErrors); setMsg('Please fix the highlighted fields'); return; }

    setBusy(true); setMsg(''); setErrors({});
    try {
      const saved = isNew ? await adminApi.createJourney(body) : await adminApi.saveJourney(slug, body);
      setMsg('Saved. The website shows the change on its next page load.');
      if (isNew || saved.slug !== slug) navigate(`/admin/journeys/${saved.slug}`, { replace: true });
      else setJ(saved);
    } catch (err) { setErrors(err.fields || {}); setMsg(err.message); } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!window.confirm(`Permanently delete “${j.title}”? It will disappear from the website. To keep it but hide it, untick “Show on website” instead.`)) return;
    try { await adminApi.deleteJourney(slug); navigate('/admin/journeys'); } catch (err) { setMsg(err.message); }
  };

  return (
    <form onSubmit={save}>
      <header className="adm-head adm-head--row">
        <div>
          <p className="adm-crumb"><Link to="/admin/journeys">Journeys</Link> /</p>
          <h1>{isNew ? 'New journey' : j.title}</h1>
        </div>
        {!isNew && <a className="adm-btn" href={`/tour/${slug}`} target="_blank" rel="noreferrer">View on website ↗</a>}
      </header>

      <section className="adm-card adm-form adm-grid">
        <h2>Basics</h2>
        <Field label="Title" error={errors.title} wide>
          <input value={j.title} onChange={e => { set('title', e.target.value); if (isNew) set('slug', slugify(e.target.value)); }} />
        </Field>
        <Field label="Web address" hint={`/tour/${j.slug || '…'}`} error={errors.slug}>
          <input value={j.slug} onChange={e => set('slug', e.target.value)} />
        </Field>
        <Field label="Theme label" hint="Shown on cards, e.g. Wellness, Helicopter safari" error={errors.themeLabel}>
          <input value={j.themeLabel} onChange={e => set('themeLabel', e.target.value)} />
        </Field>
        <div className={`adm-field${errors.theme ? ' is-invalid' : ''}`}>
          Filter themes <small>Which filter buttons on the home page show this journey</small>
          <div className="adm-checks">
            {THEMES.map(([id, label]) => (
              <label key={id}><input type="checkbox" checked={j.theme.includes(id)} onChange={e => set('theme', e.target.checked ? [...j.theme, id] : j.theme.filter(t => t !== id))} />{label}</label>
            ))}
          </div>
          {errors.theme && <span className="adm-error">{errors.theme}</span>}
        </div>
        <Field label="Duration" hint="e.g. 6 Nights / 7 Days" error={errors.duration}>
          <input value={j.duration} onChange={e => set('duration', e.target.value)} />
        </Field>
        <Field label="Nights" hint="Used to calculate the SDF" error={errors.nights}>
          <input type="number" min="1" max="60" value={j.nights} onChange={e => set('nights', e.target.value)} />
        </Field>
        <Field label="Concept" hint="One sentence under the title" error={errors.concept} wide>
          <textarea rows={2} value={j.concept} onChange={e => set('concept', e.target.value)} />
        </Field>
        <Field label="Introduction" hint="Optional longer paragraph; the concept is used if empty" wide>
          <textarea rows={3} value={j.intro || ''} onChange={e => set('intro', e.target.value)} />
        </Field>
        <Field label="Stays" hint="e.g. Amankora (Paro / Thimphu) & Six Senses (Punakha)" error={errors.stay} wide>
          <input value={j.stay} onChange={e => set('stay', e.target.value)} />
        </Field>
        <label className="adm-switch adm-field--wide">
          <input type="checkbox" checked={j.published !== false} onChange={e => set('published', e.target.checked)} />
          <span>Show on website</span>
        </label>
      </section>

      <section className="adm-card adm-form">
        <h2>Photos</h2>
        <Field label="Cover photo" error={errors.img} group>
          <div className="adm-pics">
            {images.map(src => (
              <button type="button" key={src} className={`adm-pic${j.img === src ? ' is-on' : ''}`} onClick={() => set('img', src)} aria-pressed={j.img === src} title={src.split('/').pop()}>
                <img src={src} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </Field>
        <Field group label="Gallery" hint="Click to add or remove; the order you pick is the order on the page" error={errors.gallery}>
          <div className="adm-pics">
            {images.map(src => {
              const n = j.gallery.indexOf(src);
              return (
                <button type="button" key={src} className={`adm-pic${n >= 0 ? ' is-on' : ''}`} onClick={() => toggleGallery(src)} aria-pressed={n >= 0} title={src.split('/').pop()}>
                  <img src={src} alt="" loading="lazy" />{n >= 0 && <span>{n + 1}</span>}
                </button>
              );
            })}
          </div>
        </Field>
      </section>

      <section className="adm-card adm-form">
        <h2>Prices</h2>
        <p className="adm-note">Leave a price empty to show “quoted on request”. Tier prices are per night, on top of the base price.</p>
        {errors.price && <p className="adm-error">{errors.price}</p>}
        <div className="adm-grid">
          <Field label="Base price (USD)"><input type="number" min="0" value={j.baseUsd ?? ''} onChange={e => set('baseUsd', numOrNull(e.target.value))} /></Field>
          <Field label="Base price (INR)"><input type="number" min="0" value={j.baseInr ?? ''} onChange={e => set('baseInr', numOrNull(e.target.value))} /></Field>
        </div>
        <table className="adm-table adm-table--edit">
          <thead><tr><th>Tier id</th><th>Label</th><th>Note</th><th>USD / night</th><th>INR / night</th></tr></thead>
          <tbody>
            {j.tiers.map((t, i) => (
              <tr key={i}>
                <td><input value={t.id} onChange={e => setTier(i, 'id', e.target.value)} aria-label="Tier id" /></td>
                <td><input value={t.label} onChange={e => setTier(i, 'label', e.target.value)} aria-label="Tier label" /></td>
                <td><input value={t.note} onChange={e => setTier(i, 'note', e.target.value)} aria-label="Tier note" /></td>
                <td><input type="number" min="0" value={t.usdPerNight ?? ''} onChange={e => setTier(i, 'usdPerNight', numOrNull(e.target.value))} aria-label="USD per night" /></td>
                <td><input type="number" min="0" value={t.inrPerNight ?? ''} onChange={e => setTier(i, 'inrPerNight', numOrNull(e.target.value))} aria-label="INR per night" /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {errors.tiers && <p className="adm-error">{errors.tiers}</p>}
      </section>

      <section className="adm-card adm-form">
        <h2>Day by day</h2>
        {errors.days && <p className="adm-error">{errors.days}</p>}
        <ol className="adm-days">
          {j.days.map((d, i) => (
            <li key={i}>
              <div className="adm-days__head">
                <strong>Day {i + 1}</strong>
                <span>
                  <button type="button" className="adm-icon" onClick={() => moveDay(i, -1)} disabled={i === 0} aria-label={`Move day ${i + 1} up`}>↑</button>
                  <button type="button" className="adm-icon" onClick={() => moveDay(i, 1)} disabled={i === j.days.length - 1} aria-label={`Move day ${i + 1} down`}>↓</button>
                  <button type="button" className="adm-link adm-link--danger" onClick={() => set('days', j.days.filter((_, n) => n !== i))} disabled={j.days.length === 1}>Remove</button>
                </span>
              </div>
              <div className="adm-grid">
                <Field label="Title"><input value={d[0]} onChange={e => setDay(i, 0, e.target.value)} /></Field>
                <Field label="Place" hint="Builds the route list">
                  <select value={d[2] || ''} onChange={e => setDay(i, 2, e.target.value)}>
                    <option value="">No place</option>
                    {Object.entries(places).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}
                  </select>
                </Field>
                <Field label="Description" wide><textarea rows={3} value={d[1]} onChange={e => setDay(i, 1, e.target.value)} /></Field>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="adm-btn" onClick={() => set('days', [...j.days, ['', '', '']])}>Add a day</button>
      </section>

      <section className="adm-card adm-form">
        <h2>Farmstay extras <small>optional</small></h2>
        <p className="adm-note">Only the farmstay uses these today. They are written in JSON; leave a box empty to hide that section.</p>
        {errors.extras && <p className="adm-error">{errors.extras}</p>}
        {EXTRAS.map(([k, label, example]) => (
          <Field key={k} label={label} hint={`Format: ${example}`}>
            <textarea className="adm-code" rows={k === 'farmhouse' ? 5 : 7} value={extras[k] || ''} onChange={e => setExtras(x => ({ ...x, [k]: e.target.value }))} spellCheck={false} />
          </Field>
        ))}
      </section>

      <div className="adm-actions adm-sticky">
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy}>{busy ? 'Saving…' : isNew ? 'Create journey' : 'Save journey'}</button>
        <span className="adm-msg">{msg}</span>
        {!isNew && <button type="button" className="adm-btn adm-btn--danger" onClick={remove}>Delete journey</button>}
      </div>
    </form>
  );
}
