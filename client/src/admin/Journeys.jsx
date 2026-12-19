import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminApi } from './api.js';
import { UploadButton } from './Media.jsx';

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
  slug: '', title: '', theme: [], themeLabel: '', duration: '', nights: 5, concept: '', intro: '', stay: '', metaDescription: '', liveExchange: false,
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
const swap = (list, i, d) => { const n = list.slice(); [n[i], n[i + d]] = [n[i + d], n[i]]; return n; };

/* small up / down / remove buttons for a row */
function RowTools({ list, i, onChange, canRemove = true }) {
  return (
    <span className="adm-list__tools">
      <button type="button" className="adm-icon" onClick={() => onChange(swap(list, i, -1))} disabled={i === 0} aria-label="Move up">↑</button>
      <button type="button" className="adm-icon" onClick={() => onChange(swap(list, i, 1))} disabled={i === list.length - 1} aria-label="Move down">↓</button>
      {canRemove && <button type="button" className="adm-link adm-link--danger" onClick={() => onChange(list.filter((_, n) => n !== i))}>Remove</button>}
    </span>
  );
}

/* farmhouse details, packing list and departure choices (optional sections) */
function Extras({ j, set, error }) {
  const farm = j.farmhouse;
  const packing = j.packing || [];
  const departures = j.departures || [];
  const setFarm = (k, v) => set('farmhouse', { ...farm, [k]: v });
  const setDep = (i, v) => set('departures', departures.map((d, n) => (n === i ? v : d)));

  return (
    <section className="adm-card adm-form">
      <h2>Extra sections <small>optional</small></h2>
      <p className="adm-note">Shown near the end of the journey page. Leave a section switched off or empty to hide it.</p>
      {error && <p className="adm-error">{error}</p>}

      <fieldset className="adm-sub">
        <legend>Where you’ll stay (farmhouse details)</legend>
        <label className="adm-switch adm-field">
          <input type="checkbox" checked={!!farm} onChange={e => set('farmhouse', e.target.checked ? { style: '', amenities: [], dotsho: false } : undefined)} />
          <span>Show this section</span>
        </label>
        {farm && <>
          <label className="adm-field">Description<textarea rows={3} value={farm.style || ''} onChange={e => setFarm('style', e.target.value)} /></label>
          <div className="adm-field">Amenities <small>Each one shows as a tag</small>
            <ol className="adm-list__simple">
              {(farm.amenities || []).map((a, i) => (
                <li className="adm-list__row" key={i}>
                  <input value={a} onChange={e => setFarm('amenities', farm.amenities.map((x, n) => (n === i ? e.target.value : x)))} aria-label={`Amenity ${i + 1}`} />
                  <RowTools list={farm.amenities} i={i} onChange={v => setFarm('amenities', v)} />
                </li>
              ))}
            </ol>
            <div><button type="button" className="adm-btn" onClick={() => setFarm('amenities', [...(farm.amenities || []), ''])}>Add an amenity</button></div>
          </div>
          <label className="adm-switch adm-field"><input type="checkbox" checked={!!farm.dotsho} onChange={e => setFarm('dotsho', e.target.checked)} /><span>Hot stone bath (dotsho) available</span></label>
        </>}
      </fieldset>

      <fieldset className="adm-sub">
        <legend>Packing checklist</legend>
        <table className="adm-table adm-table--edit">
          {packing.length > 0 && <thead><tr><th>Item</th><th>Why you need it</th><th aria-label="Tools" /></tr></thead>}
          <tbody>
            {packing.map(([item, why], i) => (
              <tr key={i}>
                <td><input value={item} onChange={e => set('packing', packing.map((p, n) => (n === i ? [e.target.value, p[1]] : p)))} aria-label="Item" /></td>
                <td><input value={why} onChange={e => set('packing', packing.map((p, n) => (n === i ? [p[0], e.target.value] : p)))} aria-label="Why you need it" /></td>
                <td><RowTools list={packing} i={i} onChange={v => set('packing', v)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="adm-btn" onClick={() => set('packing', [...packing, ['', '']])}>Add an item</button>
      </fieldset>

      <fieldset className="adm-sub">
        <legend>Ways home (departure choices on the last day)</legend>
        {departures.map((d, i) => (
          <div className="adm-depart" key={i}>
            <div className="adm-days__head">
              <strong>Choice {i + 1}</strong>
              <RowTools list={departures} i={i} onChange={v => set('departures', v)} />
            </div>
            <label className="adm-field">Title<input value={d.label} placeholder="e.g. Choice A: North via Paro" onChange={e => setDep(i, { ...d, label: e.target.value })} /></label>
            <table className="adm-table adm-table--edit">
              <thead><tr><th>Leg (from – to)</th><th>Time</th><th>Details</th><th aria-label="Tools" /></tr></thead>
              <tbody>
                {d.legs.map((leg, n) => (
                  <tr key={n}>
                    {[0, 1, 2].map(c => (
                      <td key={c}><input value={leg[c] || ''} aria-label={['Leg', 'Time', 'Details'][c]}
                        onChange={e => setDep(i, { ...d, legs: d.legs.map((l, x) => (x === n ? l.map((v, y) => (y === c ? e.target.value : v)) : l)) })} /></td>
                    ))}
                    <td><RowTools list={d.legs} i={n} onChange={v => setDep(i, { ...d, legs: v })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" className="adm-btn" onClick={() => setDep(i, { ...d, legs: [...d.legs, ['', '', '']] })}>Add a leg</button>
          </div>
        ))}
        <button type="button" className="adm-btn" onClick={() => set('departures', [...departures, { label: '', legs: [['', '', '']] }])}>Add a choice</button>
      </fieldset>
    </section>
  );
}

/* drop empty rows and switched-off sections before saving */
function tidyExtras(body) {
  const out = { ...body };
  if (out.farmhouse) out.farmhouse = { ...out.farmhouse, amenities: (out.farmhouse.amenities || []).map(a => a.trim()).filter(Boolean) };
  else delete out.farmhouse;
  const packing = (out.packing || []).filter(([a, b]) => a.trim() || b.trim());
  if (packing.length) out.packing = packing; else delete out.packing;
  const departures = (out.departures || [])
    .map(d => ({ label: d.label.trim(), legs: d.legs.filter(l => l.some(c => (c || '').trim())) }))
    .filter(d => d.label || d.legs.length);
  if (departures.length) out.departures = departures; else delete out.departures;
  if (!out.start) delete out.start;
  return out;
}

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
  const [images, setImages] = useState([]);
  const [places, setPlaces] = useState({});
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.images().then(setImages).catch(() => {});
    adminApi.places().then(setPlaces).catch(() => {});
    if (isNew) { setJ(EMPTY); return; }
    adminApi.journeys().then(all => {
      const found = all.find(x => x.slug === slug);
      if (!found) { setMsg('Journey not found'); return; }
      setJ(found);
    }).catch(err => setMsg(err.message));
  }, [slug, isNew]);

  if (!j) return <p className="adm-empty">{msg || 'Loading…'}</p>;

  const set = (k, v) => setJ(x => ({ ...x, [k]: v }));
  const addImage = m => { if (m.type === 'image') setImages(list => [m.src, ...list.filter(x => x !== m.src)]); };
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
    const body = tidyExtras(j);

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
        <Field label="Search description" hint="What Google and link previews show for this journey (about 150 characters). The concept is used if empty." wide>
          <textarea rows={2} maxLength={300} value={j.metaDescription || ''} onChange={e => set('metaDescription', e.target.value)} placeholder={j.concept} />
          <small>{(j.metaDescription || '').length} / 160 recommended</small>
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
        <div className="adm-head--row adm-section-title">
          <h2>Photos</h2>
          <UploadButton type="image" label="Upload new photos" onUploaded={addImage} />
        </div>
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
          <Field label="Base price (INR)" hint={j.liveExchange ? 'Not used: converted from USD at the live rate' : ''}><input type="number" min="0" value={j.baseInr ?? ''} disabled={!!j.liveExchange} onChange={e => set('baseInr', numOrNull(e.target.value))} /></Field>
        </div>
        <label className="adm-switch">
          <input type="checkbox" checked={!!j.liveExchange} onChange={e => set('liveExchange', e.target.checked)} />
          <span>Convert from USD at the live rate for Indian guests (the INR prices are then ignored; if the rate cannot be fetched, the fallback rate under Site title &amp; settings is used)</span>
        </label>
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
        <div className="adm-grid">
          <Field label="Stay chosen at first" hint="Which tier the price estimate starts on, and so which one the trip planner shows when a visitor requests this journey">
            <select value={j.defaultTier || ''} onChange={e => set('defaultTier', e.target.value)}>
              <option value="">The second tier (usual)</option>
              {j.tiers.filter(t => t.id).map(t => <option key={t.id} value={t.id}>{t.label || t.id}</option>)}
            </select>
          </Field>
        </div>
      </section>

      <section className="adm-card adm-form">
        <h2>Day by day</h2>
        {errors.days && <p className="adm-error">{errors.days}</p>}
        <div className="adm-grid">
          <Field label="Starting point" hint="The first stop on the route list, before Day 1" error={errors.start}>
            <select value={j.start || ''} onChange={e => set('start', e.target.value)}>
              <option value="">Automatic ({j.slug === 'tsirang-pure-farmstay' ? 'Thimphu' : 'Paro'})</option>
              {Object.entries(places).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}
            </select>
          </Field>
        </div>
        <p className="adm-note">Missing a place? Add it under <Link to="/admin/places">Places</Link>.</p>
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

      <Extras j={j} set={set} error={errors.extras} />

      <div className="adm-actions adm-sticky">
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy}>{busy ? 'Saving…' : isNew ? 'Create journey' : 'Save journey'}</button>
        <span className="adm-msg">{msg}</span>
        {!isNew && <button type="button" className="adm-btn adm-btn--danger" onClick={remove}>Delete journey</button>}
      </div>
    </form>
  );
}
