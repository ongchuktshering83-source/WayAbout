/* =========================================================
   Policy pages: /terms, /privacy, /refunds
   The text lives in server/data/pages.json and is edited in the admin
   (Website content). Company details come from settings.json; anything
   not supplied yet shows a highlighted "to be confirmed" marker.
   ========================================================= */
import { Fragment, useEffect, useRef } from 'react';
import { useSite } from '../site/SiteContext.jsx';
import { useData } from '../site/DataContext.jsx';
import { usePage, useReveals } from '../hooks/usePage.js';
import SiteLink from '../components/SiteLink.jsx';
import RichText from '../components/RichText.jsx';

const fmtDate = iso => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const withBreaks = text => String(text || '').split('\n').map((l, i, all) => <Fragment key={i}>{l}{i < all.length - 1 && <br />}</Fragment>);

function LegalPage({ pageKey, path }) {
  const { settings, pages } = useData();
  const page = pages?.[pageKey] || {};
  const sections = Array.isArray(page.sections) ? page.sections : [];
  usePage('page-legal', `${page.title || 'Policies'} | Wayabout Bhutan`, page.description || '');
  const { finishLoad, setHeaderTop } = useSite();
  const rootRef = useRef(null);
  useEffect(() => { setHeaderTop(() => false); finishLoad(); }, [setHeaderTop, finishLoad]);
  useReveals(rootRef);

  return (
    <main id="top" ref={rootRef}>
      <section className="lhead">
        <p className="eyebrow eyebrow--light">{page.eyebrow}</p>
        <h1>{withBreaks(page.heading)}</h1>
        <p>{page.intro}</p>
        {settings.policiesUpdated && <p className="small">Last updated {fmtDate(settings.policiesUpdated)}</p>}
      </section>
      <section className="lbody">
        <nav className="ltoc" aria-label="On this page">
          {sections.map((s, i) => <SiteLink key={s.id} to={`${path}#${s.id}`}>{i + 1}. {s.toc || s.title}</SiteLink>)}
        </nav>
        <div className="lclauses">
          {sections.map((s, i) => (
            <article className="lclause" id={s.id} key={s.id}>
              <span className="num">Section {i + 1}</span>
              <h2>{s.title}</h2>
              <RichText text={s.body} settings={settings} />
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export const Terms = () => <LegalPage pageKey="terms" path="/terms" />;
export const Privacy = () => <LegalPage pageKey="privacy" path="/privacy" />;
export const Refunds = () => <LegalPage pageKey="refunds" path="/refunds" />;
