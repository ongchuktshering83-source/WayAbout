/* Editors for the home page, journey page text and site settings.
   The form is built from the schema the server sends with the data
   (server/src/schemas.js), so every field the website uses appears here. */
import { useEffect, useMemo, useState } from 'react';
import { adminApi } from './api.js';
import { MediaField } from './Media.jsx';
import { useUnsaved } from './useUnsaved.js';

const PREVIEW = { home: '/', tour: null, site: '/' };

function emptyOf(node) {
  switch (node.type) {
    case 'group': return Object.fromEntries(Object.entries(node.fields).map(([k, f]) => [k, emptyOf(f)]));
    case 'list': return [];
    case 'bool': return false;
    case 'number': return 0;
    default: return '';
  }
}

function Label({ node, children, as: Tag = 'label', wide }) {
  return (
    <Tag className={`adm-field${wide ? ' adm-field--wide' : ''}`}>
      {node.label}{node.hint && <small>{node.hint}</small>}
      {children}
    </Tag>
  );
}

function Leaf({ node, value, onChange, ctx }) {
  switch (node.type) {
    case 'text':
      return (
        <Label node={node} wide={!!node.rows}>
          {node.rows
            ? <textarea rows={Math.max(node.rows, Math.min(14, String(value || '').split('\n').length + Math.ceil(String(value || '').length / 110)))} value={value} onChange={e => onChange(e.target.value)} />
            : <input value={value} onChange={e => onChange(e.target.value)} />}
        </Label>
      );
    case 'number':
      return <Label node={node}><input type="number" min="0" step="any" value={value} onChange={e => onChange(e.target.value === '' ? 0 : Number(e.target.value))} /></Label>;
    case 'bool':
      return (
        <label className="adm-switch adm-field">
          <input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} />
          <span>{node.label}</span>
        </label>
      );
    case 'image':
    case 'video':
      return <Label node={node} as="div"><MediaField type={node.type} logo={node.logo} value={value} onChange={onChange} /></Label>;
    case 'journey':
      return (
        <Label node={node}>
          <select value={value} onChange={e => onChange(e.target.value)}>
            <option value="">None (hide the buttons)</option>
            {ctx.journeys.map(j => <option key={j.slug} value={j.slug}>{j.title}</option>)}
          </select>
        </Label>
      );
    default: return null;
  }
}

const numbered = (node, i) => `${node.itemLabel || 'Item'} ${i + 1}`;
function itemTitle(node, item, i) {
  const base = numbered(node, i);
  const t = item && (item[node.titleKey] || item.name || item.role || item.label);
  return t || base;
}

function ListField({ node, value, onChange, ctx }) {
  const list = Array.isArray(value) ? value : [];
  const [openItem, setOpenItem] = useState(-1);   // items show as one line until opened
  const set = (i, v) => onChange(list.map((x, n) => (n === i ? v : x)));
  const move = (i, d) => { const n = list.slice(); [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); setOpenItem(o => (o === i ? i + d : o === i + d ? i : o)); };
  const remove = i => {
    if (node.item.type === 'group' && !node.item.inline && !window.confirm(`Remove “${itemTitle(node, list[i], i)}”?`)) return;
    onChange(list.filter((_, n) => n !== i));
    setOpenItem(-1);
  };
  const simple = node.item.type !== 'group';

  return (
    <div className="adm-field adm-field--wide adm-list">
      <span>{node.label}{node.hint && <small> {node.hint}</small>}</span>
      {list.length === 0 && <p className="adm-note adm-note--empty">None yet.</p>}
      <ol className={simple ? 'adm-list__simple' : 'adm-list__items'}>
        {list.map((item, i) => {
          const tools = (
            <span className="adm-list__tools">
              <button type="button" className="adm-icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
              <button type="button" className="adm-icon" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Move down">↓</button>
              <button type="button" className="adm-link adm-link--danger" onClick={() => remove(i)}>Remove</button>
            </span>
          );
          if (simple) {
            return (
              <li key={i} className="adm-list__row">
                {node.item.rows
                  ? <textarea rows={3} value={item} onChange={e => set(i, e.target.value)} aria-label={`${node.item.label} ${i + 1}`} />
                  : <input value={item} onChange={e => set(i, e.target.value)} aria-label={`${node.item.label} ${i + 1}`} />}
                {tools}
              </li>
            );
          }
          return (
            <li key={i} className={!node.item.inline && openItem === i ? 'is-open' : ''}>
              <div className="adm-days__head">
                {node.item.inline ? <strong>{i + 1}</strong> : (
                  <button type="button" className="adm-fold" aria-expanded={openItem === i} onClick={() => setOpenItem(openItem === i ? -1 : i)}>
                    {(item?.img || item?.photo || item?.logo) && <img className={item.logo ? 'is-logo' : undefined} src={item.img || item.photo || item.logo} alt="" loading="lazy" />}
                    <span>
                      {itemTitle(node, item, i) !== numbered(node, i) && <small>{numbered(node, i)}</small>}
                      <b>{itemTitle(node, item, i)}</b>
                    </span>
                    <i>{openItem === i ? 'Close' : 'Edit'}</i>
                  </button>
                )}
                {tools}
              </div>
              {(node.item.inline || openItem === i) && <Fields node={node.item} value={item} onChange={v => set(i, v)} ctx={ctx} />}
              {!node.item.inline && openItem === i && (
                <div className="adm-list__done"><button type="button" className="adm-btn" onClick={() => setOpenItem(-1)}>Close {itemTitle(node, item, i).length <= 32 ? itemTitle(node, item, i) : numbered(node, i).toLowerCase()}</button></div>
              )}
            </li>
          );
        })}
      </ol>
      <div><button type="button" className="adm-btn" onClick={() => { onChange([...list, emptyOf(node.item)]); setOpenItem(list.length); }}>{node.add || 'Add'}</button></div>
    </div>
  );
}

/* the fields of a group, laid out in a grid */
function Fields({ node, value, onChange, ctx }) {
  const v = value && typeof value === 'object' ? value : {};
  const cols = node.columns || 2;
  return (
    <div className={`adm-grid adm-grid--${cols}`}>
      {node.note && <p className="adm-note adm-field--wide">{node.note}</p>}
      {Object.entries(node.fields).map(([k, f]) => {
        const change = nv => onChange({ ...v, [k]: nv });
        if (f.type === 'group') {
          return (
            <fieldset key={k} className="adm-sub adm-field--wide">
              {f.label && <legend>{f.label}</legend>}
              <Fields node={f} value={v[k]} onChange={change} ctx={ctx} />
            </fieldset>
          );
        }
        if (f.type === 'list') return <ListField key={k} node={f} value={v[k]} onChange={change} ctx={ctx} />;
        return <Leaf key={k} node={f} value={v[k] ?? emptyOf(f)} onChange={change} ctx={ctx} />;
      })}
    </div>
  );
}

/* `part` shows just one part of a page, e.g. ['about', 'team'], under its own title */
export default function ContentEditor({ contentKey, part, title, intro }) {
  const [data, setData] = useState(null);
  const [value, setValue] = useState(null);
  const [saved, setSaved] = useState('');
  const [journeys, setJourneys] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(() => new Set());

  useEffect(() => {
    setData(null); setValue(null); setMsg(''); setOpen(new Set());
    adminApi.content(contentKey).then(d => { setData(d); setValue(d.value); setSaved(JSON.stringify(d.value)); }).catch(err => setMsg(err.message));
    adminApi.journeys().then(setJourneys).catch(() => {});
  }, [contentKey]);

  const dirty = value != null && JSON.stringify(value) !== saved;
  useUnsaved(dirty);

  const ctx = useMemo(() => ({ journeys }), [journeys]);
  if (!data || !value) return <p className="adm-empty">{msg || 'Loading…'}</p>;

  const sections = part ? [] : Object.entries(data.schema.fields);
  // the hotels or people themselves come first, the section's own wording after them
  const partFields = part && Object.entries(part.reduce((n, k) => n.fields[k], data.schema).fields);
  const main = ([k]) => ['items', 'members'].includes(k);
  const asNode = list => ({ type: 'group', columns: 2, fields: Object.fromEntries(list) });
  const cards = part && [partFields.filter(main), partFields.filter(x => !main(x))].filter(c => c.length);
  const partValue = part && part.reduce((v, k) => v?.[k], value);
  const setIn = (obj, [k, ...rest], v) => ({ ...obj, [k]: rest.length ? setIn(obj?.[k], rest, v) : v });
  const toggle = k => setOpen(s => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const allOpen = open.size === sections.length;

  const save = async e => {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const v = await adminApi.saveContent(contentKey, value);
      setValue(v); setSaved(JSON.stringify(v));
      setMsg('Saved. Reload the website to see the change.');
    } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save}>
      <header className="adm-head adm-head--row">
        <div>
          <h1>{title || data.title}</h1>
          <p>{intro || data.intro}</p>
        </div>
        <span className="adm-head__btns">
          {sections.length > 1 && <button type="button" className="adm-btn" onClick={() => setOpen(allOpen ? new Set() : new Set(sections.map(([k]) => k)))}>{allOpen ? 'Close all' : 'Open all'}</button>}
          {PREVIEW[contentKey] && <a className="adm-btn" href={PREVIEW[contentKey]} target="_blank" rel="noreferrer">View website ↗</a>}
        </span>
      </header>
      <details className="adm-help">
        <summary>How to format the text</summary>
        <ul>
          <li><code>*words*</code> makes them <em>italic</em>, <code>**words**</code> makes them <strong>bold</strong>.</li>
          <li><code>[Privacy policy](/privacy)</code> makes a link. Website pages start with <code>/</code>; other sites with <code>https://</code>.</li>
          <li>Press Enter in a big text box to start a new line.</li>
          <li>Leave a field empty to hide it on the website.</li>
        </ul>
      </details>
      {part && cards.map((list, n) => (
        <section className="adm-card adm-form" key={n}>
          {n > 0 && <h2>Text around this section</h2>}
          <Fields node={asNode(list)} value={partValue} onChange={v => setValue(x => setIn(x, part, v))} ctx={ctx} />
        </section>
      ))}
      {sections.map(([k, f]) => (
        <section className={`adm-card adm-form adm-section${open.has(k) ? ' is-open' : ''}`} key={k}>
          <button type="button" className="adm-section__head" onClick={() => toggle(k)} aria-expanded={open.has(k)}>
            <h2>{f.label}</h2><span aria-hidden="true">{open.has(k) ? '−' : '+'}</span>
          </button>
          {open.has(k) && (
            f.type === 'group'
              ? <Fields node={f} value={value[k]} onChange={v => setValue(x => ({ ...x, [k]: v }))} ctx={ctx} />
              : <div className="adm-grid"><Leaf node={f} value={value[k]} onChange={v => setValue(x => ({ ...x, [k]: v }))} ctx={ctx} /></div>
          )}
        </section>
      ))}
      <div className="adm-actions adm-sticky">
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy || !dirty}>{busy ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}</button>
        <span className="adm-msg">{dirty ? 'You have unsaved changes.' : msg}</span>
      </div>
    </form>
  );
}
