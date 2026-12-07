/* Editors for the policy pages (terms, privacy, refunds) and the footer. */
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { adminApi } from './api.js';
import { BLOCKS, DETAILS } from '../components/RichText.jsx';

export const PAGES = { terms: 'Terms of service', privacy: 'Privacy policy', refunds: 'Refund policy' };
const PUBLIC = { terms: '/terms', privacy: '/privacy', refunds: '/refunds' };

let uid = 0;
const withKeys = list => list.map(x => ({ ...x, _k: ++uid }));
const stripKeys = list => list.map(({ _k, ...x }) => x);
const move = (list, i, d) => { const n = list.slice(); [n[i], n[i + d]] = [n[i + d], n[i]]; return n; };

function FormatHelp() {
  return (
    <details className="adm-help">
      <summary>How to format the text</summary>
      <ul>
        <li>Leave an empty line between paragraphs.</li>
        <li>Start lines with <code>- </code> for a bullet list.</li>
        <li><code>**words**</code> makes them <strong>bold</strong>.</li>
        <li><code>[Privacy policy](/privacy)</code> makes a link. Website pages start with <code>/</code>; other sites with <code>https://</code>.</li>
        <li>Use the buttons under each text box to insert company details from <em>Company settings</em>. They update everywhere when the settings change.</li>
      </ul>
    </details>
  );
}

/* a textarea with buttons that insert {{tokens}} at the cursor */
function BodyField({ value, onChange, invalid }) {
  const ref = useRef(null);
  const insert = token => {
    const el = ref.current;
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    const block = token in BLOCKS;
    const text = block ? `\n\n{{${token}}}\n\n` : `{{${token}}}`;
    const next = (value.slice(0, start) + text + value.slice(end)).replace(/\n{3,}/g, '\n\n');
    onChange(block ? next.trim() : next);
    requestAnimationFrame(() => { if (el) { el.focus(); const p = start + text.length; el.setSelectionRange(p, p); } });
  };
  return (
    <>
      <textarea ref={ref} rows={Math.min(18, Math.max(5, value.split('\n').length + 2))} value={value} onChange={e => onChange(e.target.value)} className={invalid ? 'is-invalid' : ''} />
      <div className="adm-tokens">
        <span>Insert:</span>
        {Object.entries(DETAILS).map(([k, label]) => <button type="button" key={k} onClick={() => insert(k)}>{label}</button>)}
        {Object.entries(BLOCKS).map(([k, label]) => <button type="button" key={k} className="is-block" onClick={() => insert(k)}>{label}</button>)}
      </div>
    </>
  );
}

export function PageEditor() {
  const { key } = useParams();
  const [page, setPage] = useState(null);
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [touchDate, setTouchDate] = useState(true);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    setPage(null); setErrors({}); setMsg(''); setOpen(null);
    adminApi.pages().then(all => {
      const p = all[key] || { title: PAGES[key] || '', sections: [] };
      setPage({ ...p, sections: withKeys(p.sections || []) });
    }).catch(err => setMsg(err.message));
  }, [key]);

  if (!PAGES[key]) return <p className="adm-empty">Unknown page.</p>;
  if (!page) return <p className="adm-empty">{msg || 'Loading…'}</p>;

  const set = (k, v) => setPage(p => ({ ...p, [k]: v }));
  const setSec = (i, k, v) => setPage(p => ({ ...p, sections: p.sections.map((s, n) => (n === i ? { ...s, [k]: v } : s)) }));
  const secs = page.sections;

  const addSection = () => {
    setPage(p => ({ ...p, sections: [...p.sections, ...withKeys([{ id: '', toc: '', title: '', body: '' }])] }));
    setOpen(secs.length);
  };
  const removeSection = i => {
    if (!window.confirm(`Remove the section “${secs[i].title || 'untitled'}”? It is only deleted from the website when you save.`)) return;
    setPage(p => ({ ...p, sections: p.sections.filter((_, n) => n !== i) }));
  };

  const save = async e => {
    e.preventDefault();
    setBusy(true); setMsg(''); setErrors({});
    try {
      const saved = await adminApi.savePage(key, { ...page, sections: stripKeys(page.sections), touchDate });
      setPage({ ...saved, sections: withKeys(saved.sections) });
      setMsg('Saved. The website shows the new text on its next page load.');
    } catch (err) {
      setErrors(err.fields || {}); setMsg(err.message);
      const bad = Object.keys(err.fields || {}).find(k => k.startsWith('section'));
      if (bad) setOpen(Number(bad.slice(7)));
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save}>
      <header className="adm-head adm-head--row">
        <div>
          <h1>{PAGES[key]}</h1>
          <p>Edit the wording of this page. Company details (name, licence, emails, refund schedule) come from Company settings.</p>
        </div>
        <a className="adm-btn" href={PUBLIC[key]} target="_blank" rel="noreferrer">View page ↗</a>
      </header>

      <section className="adm-card adm-form">
        <h2>Page heading</h2>
        <div className="adm-grid">
          <label className={`adm-field${errors.title ? ' is-invalid' : ''}`}>Page name <small>Browser tab and search results</small>
            <input value={page.title || ''} onChange={e => set('title', e.target.value)} />
            {errors.title && <span className="adm-error">{errors.title}</span>}
          </label>
          <label className="adm-field">Small label above the heading
            <input value={page.eyebrow || ''} onChange={e => set('eyebrow', e.target.value)} />
          </label>
          <label className={`adm-field${errors.heading ? ' is-invalid' : ''}`}>Heading <small>Press Enter for a line break</small>
            <textarea rows={2} value={page.heading || ''} onChange={e => set('heading', e.target.value)} />
            {errors.heading && <span className="adm-error">{errors.heading}</span>}
          </label>
          <label className="adm-field">Introduction
            <textarea rows={2} value={page.intro || ''} onChange={e => set('intro', e.target.value)} />
          </label>
          <label className="adm-field adm-field--wide">Search description <small>Shown by Google under the page name</small>
            <input value={page.description || ''} onChange={e => set('description', e.target.value)} />
          </label>
        </div>
      </section>

      <section className="adm-card adm-form">
        <h2>Sections <small>({secs.length})</small></h2>
        <FormatHelp />
        {errors.sections && <p className="adm-error">{errors.sections}</p>}
        <ol className="adm-sections">
          {secs.map((s, i) => {
            const err = errors[`section${i}`];
            const isOpen = open === i;
            return (
              <li key={s._k} className={`${isOpen ? 'is-open' : ''}${err ? ' is-invalid' : ''}`}>
                <div className="adm-sections__head">
                  <button type="button" className="adm-sections__toggle" onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen}>
                    <span className="adm-sections__num">{i + 1}</span>
                    <span>{s.title || <em>Untitled section</em>}</span>
                    <span className="adm-sections__chev" aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
                  </button>
                  <span className="adm-order">
                    <button type="button" className="adm-icon" disabled={i === 0} onClick={() => setPage(p => ({ ...p, sections: move(p.sections, i, -1) }))} aria-label="Move up">↑</button>
                    <button type="button" className="adm-icon" disabled={i === secs.length - 1} onClick={() => setPage(p => ({ ...p, sections: move(p.sections, i, 1) }))} aria-label="Move down">↓</button>
                  </span>
                </div>
                {err && <p className="adm-error">{err}</p>}
                {isOpen && (
                  <div className="adm-sections__body">
                    <div className="adm-grid">
                      <label className="adm-field">Section title
                        <input value={s.title} onChange={e => setSec(i, 'title', e.target.value)} />
                      </label>
                      <label className="adm-field">Short name in the page menu <small>Leave empty to use the title</small>
                        <input value={s.toc || ''} onChange={e => setSec(i, 'toc', e.target.value)} />
                      </label>
                    </div>
                    <div className="adm-field">Text
                      <BodyField value={s.body || ''} onChange={v => setSec(i, 'body', v)} invalid={!!err} />
                    </div>
                    <div className="adm-actions">
                      <label className="adm-field adm-field--inline">Link name
                        <input value={s.id || ''} placeholder="made from the title" onChange={e => setSec(i, 'id', e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
                        <small>{PUBLIC[key]}#{s.id || '…'}</small>
                      </label>
                      <button type="button" className="adm-btn adm-btn--danger" onClick={() => removeSection(i)}>Remove section</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <button type="button" className="adm-btn" onClick={addSection}>Add a section</button>
      </section>

      <div className="adm-actions adm-sticky">
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save page'}</button>
        <label className="adm-switch"><input type="checkbox" checked={touchDate} onChange={e => setTouchDate(e.target.checked)} /> Set “last updated” to today</label>
        <span className="adm-msg">{msg}</span>
      </div>
    </form>
  );
}

/* ---------------- footer ---------------- */
export function FooterEditor() {
  const [f, setF] = useState(null);
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.footer().then(x => setF({ ...x, columns: withKeys((x.columns || []).map(c => ({ ...c, links: c.links ? withKeys(c.links) : undefined }))) })).catch(err => setMsg(err.message));
  }, []);
  if (!f) return <p className="adm-empty">{msg || 'Loading…'}</p>;

  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const setCol = (i, fn) => setF(x => ({ ...x, columns: x.columns.map((c, n) => (n === i ? fn(c) : c)) }));
  const setLink = (i, j, k, v) => setCol(i, c => ({ ...c, links: c.links.map((l, n) => (n === j ? { ...l, [k]: v } : l)) }));

  const save = async e => {
    e.preventDefault();
    setBusy(true); setMsg(''); setErrors({});
    try {
      const body = { ...f, columns: stripKeys(f.columns).map(c => (c.links ? { ...c, links: stripKeys(c.links) } : c)) };
      const saved = await adminApi.saveFooter(body);
      setF({ ...saved, columns: withKeys(saved.columns.map(c => ({ ...c, links: c.links ? withKeys(c.links) : undefined }))) });
      setMsg('Saved. The website shows the new footer on its next page load.');
    } catch (err) { setErrors(err.fields || {}); setMsg(err.message); } finally { setBusy(false); }
  };

  const text = (k, label, hint) => (
    <label className="adm-field">{label}{hint && <small>{hint}</small>}
      <input value={f[k] || ''} onChange={e => set(k, e.target.value)} />
    </label>
  );

  return (
    <form onSubmit={save}>
      <header className="adm-head adm-head--row">
        <div>
          <h1>Footer</h1>
          <p>The bottom of every page. The company name, address, licence, email and phone in the last column come from Company settings.</p>
        </div>
        <a className="adm-btn" href="/#plan" target="_blank" rel="noreferrer">View website ↗</a>
      </header>

      <section className="adm-card adm-form">
        <h2>Brand &amp; newsletter</h2>
        <div className="adm-grid">
          {text('tagline', 'Tagline', 'Under the logo')}
          {text('newsletterTitle', 'Newsletter heading')}
          <label className="adm-field">Newsletter note <small>Under the sign-up box. Links: [Privacy policy](/privacy)</small>
            <textarea rows={2} value={f.newsletterNote || ''} onChange={e => set('newsletterNote', e.target.value)} />
          </label>
          {text('newsletterThanks', 'Thank-you message', 'Shown after someone subscribes')}
        </div>
      </section>

      <section className="adm-card adm-form">
        <h2>Link columns</h2>
        <p className="adm-note">Shown left to right before the contact column. The Journeys column lists the published journeys automatically.</p>
        <div className="adm-cols">
          {f.columns.map((c, i) => (
            <div className={`adm-col${errors[`column${i}`] ? ' is-invalid' : ''}`} key={c._k}>
              <div className="adm-col__head">
                <input value={c.title} aria-label="Column heading" placeholder="Column heading" onChange={e => setCol(i, x => ({ ...x, title: e.target.value }))} />
                <span className="adm-order">
                  <button type="button" className="adm-icon" disabled={i === 0} onClick={() => set('columns', move(f.columns, i, -1))} aria-label="Move left">←</button>
                  <button type="button" className="adm-icon" disabled={i === f.columns.length - 1} onClick={() => set('columns', move(f.columns, i, 1))} aria-label="Move right">→</button>
                </span>
              </div>
              {errors[`column${i}`] && <p className="adm-error">{errors[`column${i}`]}</p>}
              {c.type === 'journeys'
                ? <p className="adm-note">Lists the published journeys automatically.</p>
                : <>
                    {c.links.map((l, j) => (
                      <div className="adm-col__link" key={l._k}>
                        <input value={l.label} placeholder="Label" aria-label="Link label" onChange={e => setLink(i, j, 'label', e.target.value)} />
                        <input value={l.to} placeholder="/#about" aria-label="Link address" onChange={e => setLink(i, j, 'to', e.target.value)} />
                        <button type="button" className="adm-link adm-link--danger" onClick={() => setCol(i, x => ({ ...x, links: x.links.filter((_, n) => n !== j) }))}>Remove</button>
                      </div>
                    ))}
                    <div className="adm-actions">
                      <button type="button" className="adm-btn" onClick={() => setCol(i, x => ({ ...x, links: [...x.links, ...withKeys([{ label: '', to: '' }])] }))}>Add a link</button>
                      <button type="button" className="adm-link adm-link--danger" onClick={() => { if (window.confirm(`Remove the “${c.title || 'untitled'}” column?`)) set('columns', f.columns.filter((_, n) => n !== i)); }}>Remove column</button>
                    </div>
                  </>}
            </div>
          ))}
        </div>
        <div className="adm-actions">
          <button type="button" className="adm-btn" onClick={() => set('columns', [...f.columns, ...withKeys([{ type: 'links', title: '', links: withKeys([{ label: '', to: '' }]) }])])}>Add a column</button>
          {!f.columns.some(c => c.type === 'journeys') && (
            <button type="button" className="adm-btn" onClick={() => set('columns', [...f.columns, ...withKeys([{ type: 'journeys', title: 'Journeys' }])])}>Add the Journeys column</button>
          )}
        </div>
        <p className="adm-note adm-note--after">Link addresses: website sections like <code>/#about</code>, pages like <code>/terms</code>, or <code>https://…</code>, <code>mailto:…</code>, <code>tel:…</code>.</p>
      </section>

      <section className="adm-card adm-form">
        <h2>Contact column &amp; bottom line</h2>
        <div className="adm-grid">
          {text('visitTitle', 'Contact column heading')}
          {text('ctaLabel', 'Enquiry link text', 'Opens the trip planner')}
          {text('copyright', 'Copyright name', `Shown as © ${new Date().getFullYear()} …`)}
          {text('greeting', 'Greeting', 'Centre of the bottom line')}
        </div>
      </section>

      <div className="adm-actions adm-sticky">
        <button className="adm-btn adm-btn--primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save footer'}</button>
        <span className="adm-msg">{msg}</span>
      </div>
    </form>
  );
}
