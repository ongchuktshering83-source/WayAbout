/* Our hotels (B2B): the two Thimphu hotels that share Wayabout Bhutan's
   proprietor, shown to agencies and tour operators.

   Every hotel is a [data-stay] block. The home page's scroll loop sets two
   numbers on it, --p (0 as it enters from below, 1 as it leaves at the top)
   and --o (how far its main photo has "opened"), and the CSS turns those into
   the window-opening photo, floating photos at different depths, the drifting
   numeral. The photo strip under each hotel scrolls sideways (drag, swipe,
   buttons or arrow keys), and any photo opens full-screen in the Lightbox.
   Everything is edited under Home page → 9b. Our hotels. */
import { useState } from 'react';
import SiteLink from './SiteLink.jsx';
import Lightbox from './Lightbox.jsx';
import { useRail } from '../hooks/useRail.js';
import Inline from './Inline.jsx';
import Tbc from './Tbc.jsx';

const arr = v => (Array.isArray(v) ? v : []);
const pad = n => String(n).padStart(2, '0');
// "The Residencia" → R, "Hotel White Tara" → W
const monogram = name => {
  const words = String(name || '').split(/\s+/).filter(w => w && !/^(the|hotel|resort|and|&)$/i.test(w));
  return (words[0] || name || '✦')[0].toUpperCase();
};

function Action({ to, className, children }) {
  if (!to) return null;
  return to.startsWith('/')
    ? <SiteLink to={to} className={className}>{children}</SiteLink>
    : <a href={to} className={className}>{children}</a>;
}

/* a photo that opens the viewer when pressed */
function Shot({ photo, onOpen, className = '' }) {
  return (
    <button type="button" className={`stay__open ${className}`} onClick={onOpen} aria-label={`Enlarge photo${photo.alt ? `: ${photo.alt}` : ''}`}>
      <img src={photo.img} alt={photo.alt || ''} loading="lazy" draggable="false" />
      <span className="stay__zoom" aria-hidden="true">+</span>
    </button>
  );
}

/* the sideways photo strip */
function Strip({ name, photos, onOpen }) {
  const rail = useRail({ itemSelector: '.stay__track > *', gap: 16 });
  return (
    <div className="stay__strip">
      <div className="stay__strip-head">
        <p className="stay__strip-hint">{photos.length} photos · drag or swipe, press to enlarge</p>
        <div className="rail-ctrl">
          <button type="button" className="rail-btn rail-btn--light" ref={rail.btn(0)} onClick={() => rail.move(-1)} aria-label={`Previous photos of ${name}`}>←</button>
          <button type="button" className="rail-btn rail-btn--light" ref={rail.btn(1)} onClick={() => rail.move(1)} aria-label={`More photos of ${name}`}>→</button>
        </div>
      </div>
      <div className="rail stay__rail" ref={rail.railRef} data-lenis-prevent-horizontal="" tabIndex={0}
        aria-label={`Photos of ${name}, scroll sideways`} onScroll={rail.refresh} onKeyDown={rail.onKeyDown}>
        <div className="stay__track">
          {photos.map((p, k) => (
            <Shot key={k} photo={p} onOpen={() => onOpen(p)} className="reveal" />
          ))}
        </div>
      </div>
      <div className="rail-progress rail-progress--light" aria-hidden="true"><span ref={rail.barRef} /></div>
    </div>
  );
}

function Stay({ h, i, t }) {
  const gallery = arr(h.gallery).filter(g => g.img);
  // every photo of the hotel, in order, for the full-screen viewer
  const all = [...(h.img ? [{ img: h.img, alt: h.alt || h.name }] : []), ...gallery];
  const [shown, setShown] = useState(null);
  const openPhoto = p => setShown(Math.max(0, all.findIndex(x => x.img === p.img)));
  const floats = gallery.slice(0, 2);
  // the strip shows the photos not already floating beside the main one
  const rest = gallery.slice(2);
  const strip = rest.length >= 3 ? rest : gallery.length >= 3 ? gallery : [];
  const facts = arr(h.facts).filter(f => f.label || f.value);
  const stars = Math.max(0, Math.min(5, Number(h.stars) || 0));

  return (
    <article className={`stay${i % 2 ? ' stay--flip' : ''}${h.img ? '' : ' stay--soon'}`} data-stay>
      <span className="stay__n" aria-hidden="true">{pad(i + 1)}</span>

      <div className="stay__media">
        <figure className="stay__frame">
          {h.img
            ? <Shot photo={all[0]} onOpen={() => setShown(0)} className="stay__open--main" />
            : (
              <div className="stay__mono" aria-hidden="true">
                <span className="stay__mono-l">{monogram(h.name)}</span>
                <span className="stay__mono-name">{h.name}</span>
              </div>
            )}
        </figure>
        {floats.map((g, k) => (
          <figure key={k} className={`stay__float stay__float--${k ? 'b' : 'a'}`}>
            <Shot photo={g} onOpen={() => openPhoto(g)} />
          </figure>
        ))}
      </div>

      <div className="stay__text">
        <p className="stay__place reveal">
          <span>{h.place}</span>
          {stars > 0 && <span className="stay__stars" role="img" aria-label={`${stars}-star hotel`}>{'★'.repeat(stars)}</span>}
        </p>
        <h3 className="stay__name reveal">{h.name}</h3>
        <p className="stay__desc reveal">{h.text ? <Inline text={h.text} /> : <Tbc value="" label="hotel description" />}</p>
        {facts.length > 0 && (
          <dl className="stay__facts">
            {facts.map((f, k) => (
              <div className="reveal" key={k} style={{ transitionDelay: `${k * 0.08}s` }}><dt>{f.label}</dt><dd>{f.value}</dd></div>
            ))}
          </dl>
        )}
        <div className="stay__ctas reveal">
          {h.website && (
            <a className="pill pill--ghost-light" href={h.website} target="_blank" rel="noopener noreferrer">
              {t.websiteLabel || 'Visit the hotel'} <span className="arrow">↗</span>
            </a>
          )}
          <Action to={t.ratesLink} className="pill pill--solid-light">{t.ratesLabel || 'Request B2B rates'} <span className="arrow">↗</span></Action>
        </div>
      </div>

      {strip.length > 0 && <Strip name={h.name} photos={strip} onOpen={openPhoto} />}

      <Lightbox photos={all} index={shown} onIndex={setShown} onClose={() => setShown(null)} label={`Photos of ${h.name}`} />
    </article>
  );
}

export default function Hotels({ t }) {
  const items = arr(t.items).filter(h => h.name);
  if (!t.show || !items.length) return null;
  return (
    <section className="stays" id="hotels" data-theme="dark" aria-labelledby="staysTitle">
      <div className="stays__head">
        {t.eyebrow && <p className="eyebrow reveal">{t.eyebrow}</p>}
        <h2 className="stays__title reveal" id="staysTitle"><Inline text={t.title} /></h2>
        <div className="stays__side">
          {t.intro && <p className="stays__intro reveal"><Inline text={t.intro} /></p>}
          {arr(t.perks).length > 0 && (
            <ol className="stays__perks">
              {arr(t.perks).map((p, k) => (
                <li className="reveal" key={k} style={{ transitionDelay: `${k * 0.1}s` }}>
                  <span className="num">{pad(k + 1)}</span>
                  <strong>{p.title}</strong>
                  <span>{p.text}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
      {items.map((h, i) => <Stay key={i} h={h} i={i} t={t} />)}
    </section>
  );
}
