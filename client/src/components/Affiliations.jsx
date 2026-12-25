/* Affiliations: the logos of the associations, airlines and names Wayabout
   Bhutan is affiliated with, on a near-white band so every logo keeps its
   own colours. Edited in the admin under Home page → 11b. Affiliations. */
import Inline from './Inline.jsx';

export default function Affiliations({ t }) {
  const items = (Array.isArray(t.items) ? t.items : []).filter(a => a.logo);
  if (!t.show || !items.length) return null;
  // as many in a row as fills the rows evenly: 6 = one row of six, 8 = two rows of four
  const n = items.length;
  const cols = n <= 6 ? n : [6, 5, 4].find(c => n % c === 0) || 4;
  const colsMid = n < 4 ? n : n % 3 === 0 || n % 4 ? 3 : 4;
  return (
    <section className="affil" id="affiliations" aria-labelledby="affilTitle">
      <div className="affil__head reveal">
        <h2 className="title" id="affilTitle"><Inline text={t.title} /></h2>
        {t.intro && <p className="affil__intro"><Inline text={t.intro} /></p>}
      </div>
      <ul className="affil__grid reveal" style={{ '--cols': cols, '--cols-mid': colsMid }}>
        {items.map((a, i) => {
          // the name is written under the logo, so the picture itself needs no description
          const tile = <><span className="affil__logo"><img src={a.logo} alt="" loading="lazy" /></span><span className="affil__name">{a.name}</span></>;
          return (
            <li key={i} style={{ '--i': i }}>
              {/^https?:\/\//.test(a.link || '')
                ? <a className="affil__tile" href={a.link} target="_blank" rel="noopener noreferrer">{tile}</a>
                : <div className="affil__tile">{tile}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
