import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminApi } from './api.js';
import { MediaPicker } from './Media.jsx';
import { useUnsaved } from './useUnsaved.js';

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

/* ---------- photos: only the ones this journey uses ---------- */
function Photos({ j, setJ, errors }) {
  const [picking, setPicking] = useState('');   // '' | cover | gallery
  const [alts, setAlts] = useState({});
  useEffect(() => { adminApi.media().then(all => setAlts(Object.fromEntries(all.map(m => [m.src, m.alt])))).catch(() => {}); }, []);
  const nameOf = src => alts[src] || src.split('/').pop();
  const setGallery = gallery => setJ(x => ({ ...x, gallery }));
  const days = j.days.length, n = j.gallery.length;

  return (
    <>
      <section className="adm-card adm-form">
        <h2>Cover photo</h2>
        <p className="adm-note">The big photo at the top of the journey page, and on its card on the home page.</p>
        {errors.img && <p className="adm-error">{errors.img}</p>}
        <div className="adm-cover">
          {j.img ? <img src={j.img} alt={nameOf(j.img)} /> : <span className="adm-cover__none">No cover photo yet</span>}
          <button type="button" className="adm-btn adm-btn--primary" onClick={() => setPicking('cover')}>{j.img ? 'Change cover' : 'Choose a cover'}</button>
        </div>
      </section>

      <section className="adm-card adm-form">
        <div className="adm-head--row adm-section-title">
          <h2>Photos for each day</h2>
          <button type="button" className="adm-btn adm-btn--primary" onClick={() => setPicking('gallery')}>+ Add photos</button>
        </div>
        <p className="adm-note">The first photo goes with Day 1, the second with Day 2, and so on. Use the arrows to change the order.
          {n > 0 && n < days && ` This journey has ${days} days and ${n} photos, so the photos start again from Day ${n + 1}.`}</p>
        {errors.gallery && <p className="adm-error">{errors.gallery}</p>}
        {n === 0 ? <p className="adm-note adm-note--empty">No photos yet.</p> : (
          <ol className="adm-shots">
            {j.gallery.map((src, i) => (
              <li key={src}>
                <span className="adm-shots__day">{i < days ? `Day ${i + 1}` : 'Extra'}</span>
                <img src={src} alt={nameOf(src)} loading="lazy" />
                <small title={nameOf(src)}>{nameOf(src)}</small>
                <span className="adm-shots__tools">
                  <button type="button" className="adm-icon" onClick={() => setGallery(swap(j.gallery, i, -1))} disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`}>←</button>
                  <button type="button" className="adm-icon" onClick={() => setGallery(swap(j.gallery, i, 1))} disabled={i === n - 1} aria-label={`Move photo ${i + 1} later`}>→</button>
                  <button type="button" className="adm-link adm-link--danger" onClick={() => setGallery(j.gallery.filter(g => g !== src))}>Remove</button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {picking === 'cover' && (
        <MediaPicker type="image" group="travel" title="Choose the cover photo" value={j.img}
          onPick={src => { setJ(x => ({ ...x, img: src })); setPicking(''); }} onClose={() => setPicking('')} />
      )}
      {picking === 'gallery' && (
        <MediaPicker type="image" group="travel" title="Add photos" taken={j.gallery} max={12 - n}
          onPickMany={list => { setGallery([...j.gallery, ...list]); setPicking(''); }} onClose={() => setPicking('')} />
      )}
    </>
  );
}

/* the steps of the editor, and which fields (as named by the server) are on each */
const STEPS = [
  ['basics', 'Basics', ['title', 'slug', 'themeLabel', 'theme', 'duration', 'nights', 'concept', 'stay']],
  ['photos', 'Photos', ['img', 'gallery']],
  ['days', 'Day by day', ['days', 'start']],
  ['prices', 'Prices', ['price', 'tiers']],
  ['extras', 'Extras', ['extras']]
];

export function JourneyEditor() {
  const { slug } = useParams();
  const isNew = !slug;
  const navigate = useNavigate();
  const [j, setJ] = useState(isNew ? EMPTY : null);
  const [saved, setSaved] = useState(isNew ? JSON.stringify(EMPTY) : '');
  const [step, setStep] = useState('basics');
  const [openDay, setOpenDay] = useState(isNew ? 0 : -1);
  const [places, setPlaces] = useState({});
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.places().then(setPlaces).catch(() => {});
    if (isNew) { setJ(EMPTY); setSaved(JSON.stringify(EMPTY)); return; }
    adminApi.journeys().then(all => {
      const found = all.find(x => x.slug === slug);
      if (!found) { setMsg('Journey not found'); return; }
      setJ(found); setSaved(JSON.stringify(found));
    }).catch(err => setMsg(err.message));
  }, [slug, isNew]);

  const dirty = !!j && JSON.stringify(j) !== saved;
  useUnsaved(dirty);

  if (!j) return <p className="adm-empty">{msg || 'Loading…'}</p>;

  const set = (k, v) => setJ(x => ({ ...x, [k]: v }));
  const setTier = (i, k, v) => set('tiers', j.tiers.map((t, n) => (n === i ? { ...t, [k]: v } : t)));
  const setDay = (i, n, v) => set('days', j.days.map((d, x) => (x === i ? d.map((c, y) => (y === n ? v : c)) : d)));
  const moveDay = (i, dir) => { set('days', swap(j.days, i, dir)); setOpenDay(o => (o === i ? i + dir : o === i + dir ? i : o)); };

  const save = async e => {
    e.preventDefault();
    const body = tidyExtras(j);
    setBusy(true); setMsg(''); setErrors({});
    try {
      const done = isNew ? await adminApi.createJourney(body) : await adminApi.saveJourney(slug, body);
      setJ(done); setSaved(JSON.stringify(done));
      setMsg('Saved. Reload the website to see the change.');
      if (isNew || done.slug !== slug) navigate(`/admin/journeys/${done.slug}`, { replace: true });
    } catch (err) {
      const f = err.fields || {};
      setErrors(f); setMsg(err.message);
      // go to the first step that needs attention
      const bad = STEPS.find(([, , keys]) => keys.some(k => f[k]));
      if (bad && !bad[2].some(k => f[k] && STEPS.find(s => s[0] === step)[2].includes(k))) setStep(bad[0]);
    } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!window.confirm(`Permanently delete “${j.title}”? It will disappear from the website. To keep it but hide it, untick “Show on website” instead.`)) return;
    try { await adminApi.deleteJourney(slug); navigate('/admin/journeys'); } catch (err) { setMsg(err.message); }
  };

  const at = STEPS.findIndex(s => s[0] === step);
  const placeName = k => places[k]?.name || '';

  return (
    <form onSubmit={save} noValidate>
      <header className="adm-head adm-head--row">
        <div>
          <p className="adm-crumb"><Link to="/admin/journeys">← All journeys</Link></p>
          <h1>{isNew ? 'New journey' : j.title}</h1>
        </div>
        <span className="adm-head__btns">
          <label className="adm-switch adm-pubswitch">
            <input type="checkbox" checked={j.published !== false} onChange={e => set('published', e.target.checked)} />
            <span>Show on website</span>
          </label>
          {!isNew && <a className="adm-btn" href={`/tour/${slug}`} target="_blank" rel="noreferrer">View on website ↗</a>}
        </span>
      </header>

      <div className="adm-steps" role="tablist" aria-label="Parts of the journey">
        {STEPS.map(([id, label, keys], i) => (
          <button type="button" role="tab" key={id} aria-selected={step === id}
            className={`${step === id ? 'is-on' : ''}${keys.some(k => errors[k]) ? ' is-invalid' : ''}`} onClick={() => setStep(id)}>
            <span>{i + 1}</span>{label}
          </button>
        ))}
      </div>

      {step === 'basics' && (
        <section className="adm-card adm-form adm-grid">
          <Field label="Name of the journey" error={errors.title} wide>
            <input value={j.title} onChange={e => { set('title', e.target.value); if (isNew) set('slug', slugify(e.target.value)); }} />
          </Field>
          <Field label="Short sentence" hint="Shown under the name" error={errors.concept} wide>
            <textarea rows={2} value={j.concept} onChange={e => set('concept', e.target.value)} />
          </Field>
          <Field label="Length" hint="As shown on the website, e.g. 6 Nights / 7 Days" error={errors.duration}>
            <input value={j.duration} onChange={e => set('duration', e.target.value)} />
          </Field>
          <Field label="Number of nights" hint="Used to work out the government fee (SDF)" error={errors.nights}>
            <input type="number" min="1" max="60" value={j.nights} onChange={e => set('nights', e.target.value)} />
          </Field>
          <Field label="Where guests stay" hint="e.g. Amankora (Paro / Thimphu) & Six Senses (Punakha)" error={errors.stay} wide>
            <input value={j.stay} onChange={e => set('stay', e.target.value)} />
          </Field>
          <Field label="Type of trip" hint="Shown on the card, e.g. Wellness" error={errors.themeLabel}>
            <input value={j.themeLabel} onChange={e => set('themeLabel', e.target.value)} />
          </Field>
          <div className={`adm-field${errors.theme ? ' is-invalid' : ''}`}>
            Show under these filter buttons <small>On the home page</small>
            <div className="adm-checks">
              {THEMES.map(([id, label]) => (
                <label key={id}><input type="checkbox" checked={j.theme.includes(id)} onChange={e => set('theme', e.target.checked ? [...j.theme, id] : j.theme.filter(t => t !== id))} />{label}</label>
              ))}
            </div>
            {errors.theme && <span className="adm-error">{errors.theme}</span>}
          </div>
          <details className="adm-more adm-field--wide" open={errors.slug ? true : undefined}>
            <summary>More options</summary>
            <Field label="Longer introduction" hint="Optional. The short sentence is used if this is empty">
              <textarea rows={3} value={j.intro || ''} onChange={e => set('intro', e.target.value)} />
            </Field>
            <Field label="Text for Google" hint="Optional, about 150 characters. The short sentence is used if this is empty">
              <textarea rows={2} maxLength={300} value={j.metaDescription || ''} onChange={e => set('metaDescription', e.target.value)} placeholder={j.concept} />
            </Field>
            <Field label="Web address" hint={`/tour/${j.slug || '…'}${isNew ? '' : '. Changing it breaks links people already have'}`} error={errors.slug}>
              <input value={j.slug} onChange={e => set('slug', e.target.value)} />
            </Field>
          </details>
        </section>
      )}

      {step === 'photos' && <Photos j={j} setJ={setJ} errors={errors} />}

      {step === 'days' && (
        <section className="adm-card adm-form">
          <h2>Day by day</h2>
          <p className="adm-note">Click a day to change it.</p>
          {errors.days && <p className="adm-error">{errors.days}</p>}
          <ol className="adm-daylist">
            {j.days.map((d, i) => {
              const isOpen = openDay === i;
              const photo = j.gallery.length ? j.gallery[i % j.gallery.length] : '';
              return (
                <li key={i} className={`${isOpen ? 'is-open' : ''}${errors.days && (!d[0] || !d[1]) ? ' is-invalid' : ''}`}>
                  <div className="adm-daylist__head">
                    <button type="button" className="adm-daylist__open" onClick={() => setOpenDay(isOpen ? -1 : i)} aria-expanded={isOpen}>
                      {photo ? <img src={photo} alt="" loading="lazy" /> : <span className="adm-daylist__nophoto" />}
                      <span><small>Day {i + 1}{placeName(d[2]) && ` · ${placeName(d[2])}`}</small><strong>{d[0] || 'No title yet'}</strong></span>
                    </button>
                    <span className="adm-list__tools">
                      <button type="button" className="adm-icon" onClick={() => moveDay(i, -1)} disabled={i === 0} aria-label={`Move day ${i + 1} up`}>↑</button>
                      <button type="button" className="adm-icon" onClick={() => moveDay(i, 1)} disabled={i === j.days.length - 1} aria-label={`Move day ${i + 1} down`}>↓</button>
                    </span>
                  </div>
                  {isOpen && (
                    <div className="adm-daylist__body adm-grid">
                      <Field label="Title"><input value={d[0]} onChange={e => setDay(i, 0, e.target.value)} /></Field>
                      <Field label="Place">
                        <select value={d[2] || ''} onChange={e => setDay(i, 2, e.target.value)}>
                          <option value="">No place</option>
                          {Object.entries(places).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}
                        </select>
                      </Field>
                      <Field label="What happens" wide><textarea rows={4} value={d[1]} onChange={e => setDay(i, 1, e.target.value)} /></Field>
                      <p className="adm-field--wide adm-daylist__foot">
                        <button type="button" className="adm-link" onClick={() => setStep('photos')}>Change photos</button>
                        <button type="button" className="adm-link adm-link--danger" disabled={j.days.length === 1}
                          onClick={() => { if (window.confirm(`Remove Day ${i + 1}${d[0] ? `, “${d[0]}”` : ''}?`)) { set('days', j.days.filter((_, n) => n !== i)); setOpenDay(-1); } }}>Remove this day</button>
                      </p>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <button type="button" className="adm-btn" onClick={() => { set('days', [...j.days, ['', '', '']]); setOpenDay(j.days.length); }}>+ Add a day</button>
          <details className="adm-more" open={errors.start ? true : undefined}>
            <summary>More options</summary>
            <Field label="Starting point" hint="The first stop on the route, before Day 1" error={errors.start}>
              <select value={j.start || ''} onChange={e => set('start', e.target.value)}>
                <option value="">Automatic ({j.slug === 'tsirang-pure-farmstay' ? 'Thimphu' : 'Paro'})</option>
                {Object.entries(places).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}
              </select>
            </Field>
            <p className="adm-note adm-note--empty">Is a place missing from the list? Add it under <Link to="/admin/places">Places</Link>.</p>
          </details>
        </section>
      )}

      {step === 'prices' && (
        <section className="adm-card adm-form">
          <h2>Prices</h2>
          <p className="adm-note">Total = journey price + (price per night × nights) + government fee. Leave a price empty to show “quoted on request”.</p>
          {errors.price && <p className="adm-error">{errors.price}</p>}
          <label className="adm-switch adm-field">
            <input type="checkbox" checked={!!j.liveExchange} onChange={e => set('liveExchange', e.target.checked)} />
            <span>Work out the rupee prices for me, from the dollar prices at today’s rate</span>
          </label>
          <div className="adm-grid">
            <Field label="Journey price (USD)" hint="Guide, transport and activities"><input type="number" min="0" value={j.baseUsd ?? ''} onChange={e => set('baseUsd', numOrNull(e.target.value))} /></Field>
            {!j.liveExchange && <Field label="Journey price (INR)" hint="For Indian guests"><input type="number" min="0" value={j.baseInr ?? ''} onChange={e => set('baseInr', numOrNull(e.target.value))} /></Field>}
          </div>
          {j.tiers.map((t, i) => (
            <fieldset className="adm-sub" key={t.id || i}>
              <legend>{t.label || `Stay ${i + 1}`}</legend>
              <div className="adm-grid">
                <Field label="Price per night (USD)"><input type="number" min="0" value={t.usdPerNight ?? ''} onChange={e => setTier(i, 'usdPerNight', numOrNull(e.target.value))} /></Field>
                {!j.liveExchange && <Field label="Price per night (INR)"><input type="number" min="0" value={t.inrPerNight ?? ''} onChange={e => setTier(i, 'inrPerNight', numOrNull(e.target.value))} /></Field>}
              </div>
            </fieldset>
          ))}
          {errors.tiers && <p className="adm-error">{errors.tiers}</p>}
          <details className="adm-more" open={errors.tiers ? true : undefined}>
            <summary>More options</summary>
            <div className="adm-grid">
              {j.tiers.map((t, i) => [
                <Field key={`l${i}`} label={`Stay ${i + 1}: name`}><input value={t.label} onChange={e => setTier(i, 'label', e.target.value)} /></Field>,
                <Field key={`n${i}`} label={`Stay ${i + 1}: small note`}><input value={t.note} onChange={e => setTier(i, 'note', e.target.value)} /></Field>
              ])}
              <Field label="Stay selected first" hint="On the journey page’s price box">
                <select value={j.defaultTier || ''} onChange={e => set('defaultTier', e.target.value)}>
                  <option value="">The second one (usual)</option>
                  {j.tiers.filter(t => t.id).map(t => <option key={t.id} value={t.id}>{t.label || t.id}</option>)}
                </select>
              </Field>
            </div>
          </details>
        </section>
      )}

      {step === 'extras' && <Extras j={j} set={set} error={errors.extras} />}

      <div className="adm-stepnav">
        {at > 0 && <button type="button" className="adm-btn" onClick={() => { setStep(STEPS[at - 1][0]); window.scrollTo(0, 0); }}>← {STEPS[at - 1][1]}</button>}
        {at < STEPS.length - 1 && <button type="button" className="adm-btn" onClick={() => { setStep(STEPS[at + 1][0]); window.scrollTo(0, 0); }}>{STEPS[at + 1][1]} →</button>}
      </div>

      <div className="adm-actions adm-sticky">
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy || (!dirty && !isNew)}>{busy ? 'Saving…' : isNew ? 'Create journey' : dirty ? 'Save journey' : 'Saved'}</button>
        <span className={Object.keys(errors).length ? 'adm-error' : 'adm-msg'}>{msg && (!dirty || Object.keys(errors).length || !msg.startsWith('Saved')) ? msg : dirty ? 'You have unsaved changes.' : ''}</span>
        {!isNew && <button type="button" className="adm-btn adm-btn--danger" onClick={remove}>Delete journey</button>}
      </div>
    </form>
  );
}
