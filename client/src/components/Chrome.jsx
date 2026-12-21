/* Loader, page-transition curtain, header, menu overlay and side tools. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSite } from '../site/SiteContext.jsx';
import SiteLink from './SiteLink.jsx';
import { useData } from '../site/DataContext.jsx';

const LOGO = '/assets/img/logo.png';
const useLogo = () => useData().site?.logos?.main || LOGO;

export function Loader() {
  const { loaderLabel } = useSite();
  return (
    <div className="loader" aria-hidden="true">
      <img src="/assets/img/logo.png" alt="" className="loader__logo" />
      <span className="loader__bar"><span /></span>
      <span className="loader__label">{loaderLabel}</span>
    </div>
  );
}

export function PageTransition() {
  const { ptLabel } = useSite();
  const logo = useLogo();
  return (
    <div className="pt" aria-hidden="true">
      <img src={logo} alt="" className="pt__logo" />
      <span className="pt__bar"><span /></span>
      <span className="pt__label">{ptLabel}</span>
    </div>
  );
}

const pageOf = pathname => (pathname === '/' ? 'home' : pathname.startsWith('/tour/') ? 'tour' : 'other');

export function Header() {
  const { headerRef, menuOpen, setMenu, updateHeader } = useSite();
  const { pathname } = useLocation();
  const page = pageOf(pathname);
  const logo = useLogo();
  useLayoutEffect(updateHeader, [pathname, updateHeader]);

  return (
    <header className="header at-top" id="header" ref={headerRef}>
      <button
        className="burger" id="burger" type="button"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="menu"
        onClick={() => setMenu(!menuOpen)}
      >
        <span /><span />
      </button>
      <SiteLink to={page === 'home' ? '/#top' : '/'} label="Home" className="header__logo" aria-label="Wayabout Bhutan home">
        <img src={logo} alt="Wayabout Bhutan" />
      </SiteLink>
      <div className="header__actions">
        {page === 'home' && <>
          <SiteLink to="/#journeys" className="pill pill--ghost hide-sm">Journeys</SiteLink>
          <SiteLink to="/#plan" className="pill pill--solid">Plan your journey <span className="arrow">↗</span></SiteLink>
        </>}
        {page === 'tour' && <>
          <SiteLink to="/#journeys" back label="Signature journeys" className="pill pill--ghost hide-sm"><span className="arrow">←</span> Back</SiteLink>
          <SiteLink to={`${pathname}#estimate`} className="pill pill--solid">Plan this journey <span className="arrow">↗</span></SiteLink>
        </>}
        {page === 'other' && <>
          <SiteLink to="/" back label="Back" className="pill pill--ghost"><span className="arrow">←</span> Back</SiteLink>
          <SiteLink to="/#plan" label="Plan your journey" className="pill pill--solid">Plan your journey <span className="arrow">↗</span></SiteLink>
        </>}
      </div>
    </header>
  );
}

/* The menu: the main chapters of the home page as large links, then the
   smaller sections in three short groups. Hovering any link swaps the photo
   and its caption. Links to sections that are switched off in the admin
   (contact, hotels, guides) are left out. */
const MENU_MAIN = [
  ['/#top', 'Home', 'punakha-riverside', 'Where the journey begins'],
  ['/#about', 'About us', 'prayer-wheels', 'A Bhutanese team, rooted in Thimphu'],
  ['/#experiences', 'Experiences', 'temple-altar', 'Festivals, crafts, treks and quiet places'],
  ['/#journeys', 'Signature journeys', 'misty-dzong', 'Our routes across the kingdom'],
  ['/#farmstay', 'Tsirang farmstay', 'golden-terraces', 'Village life in the warm south'],
  ['/#plan', 'Plan your journey', 'snow-peak', 'Shape your own trip, step by step']
];
const MENU_GROUPS = [
  ['For partners', [
    ['/#partners', 'Partnerships', 'palace-archery', 'Agencies, tour operators and white-label'],
    ['/#hotels', 'Our hotels', 'residencia-exterior', 'Hotel White Tara and The Residencia', 'hotels']
  ]],
  ['Before you go', [
    ['/#guide', "Traveller's guide", 'artisan-craft', 'What to know before you fly'],
    ['/#sdf', 'SDF & visas', 'paro-airport-valley', 'Fees, permits and paperwork'],
    ['/#team', 'Our guides', 'thimphu-kira-weaving', 'The people who travel with you', 'team']
  ]],
  ['Get in touch', [
    ['/#contact', 'Contact', 'thimphu-valley', 'Write or call us in Thimphu', 'contact'],
    ['/dashboard', 'My bookings', 'jomolhari-peak', 'Your trips, documents and invoices']
  ]]
];

/* the home page's Contact section can be switched off in the admin (Home page → 12. Contact) */
const useContactShown = () => !!useData().home?.contact?.show;

const QUOTE = '“Harmony is found not in accumulating more, but in nurturing a beautiful, quiet life.”';
const pic = name => `/assets/img/${name}.jpg`;

export function Menu() {
  const { menuOpen, page } = useSite();
  const home = useData().home || {};
  const [img, setImg] = useState(pic(MENU_MAIN[0][2]));
  const [fade, setFade] = useState(false);
  const [cap, setCap] = useState(null);
  const timer = useRef(null);

  // which optional sections are on
  const on = {
    contact: !!home.contact?.show,
    hotels: !!home.hotels?.show && (home.hotels.items || []).some(h => h.name),
    team: !!home.about?.team?.show && (home.about.team.members || []).length > 0
  };
  const groups = MENU_GROUPS
    .map(([title, links]) => [title, links.filter(l => !l[4] || on[l[4]])])
    .filter(([, links]) => links.length);

  const hover = (src, caption) => {
    setCap(caption);
    if (src === img) return;
    setFade(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setImg(src); setFade(false); }, 220);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (!menuOpen) setCap(null); }, [menuOpen]);

  const current = to => (page === 'home' && to === '/#top') || (page === 'tour' && to === '/#journeys');
  const href = to => (page === 'home' || to !== '/#top' ? to : '/');
  const tab = menuOpen ? undefined : -1;

  return (
    <nav className="menu" id="menu" aria-hidden={!menuOpen}>
      <div className="menu__media">
        <img src={img} alt="" style={{ opacity: fade ? 0 : 1 }} />
        <div className={`menu__cap${cap ? ' is-on' : ''}`} aria-hidden="true">
          {cap && (
            <div key={cap.label}>
              <p className="menu__cap-k">{cap.kicker}</p>
              <p className="menu__cap-t">{cap.label}</p>
              <p className="menu__cap-s">{cap.tag}</p>
            </div>
          )}
        </div>
        <p className={`menu__quote${cap ? ' is-off' : ''}`}>{QUOTE}</p>
      </div>

      <div className="menu__inner" data-lenis-prevent="">
        <div className="menu__body">
          <ol className="menu__links">
            {MENU_MAIN.map(([to, label, p, tag], i) => {
              const n = String(i + 1).padStart(2, '0');
              return (
                <li key={to}>
                  <SiteLink to={href(to)} label={label} className={current(to) ? 'is-current' : undefined}
                    onMouseEnter={() => hover(pic(p), { kicker: `Chapter ${n}`, label, tag })}
                    onFocus={() => hover(pic(p), { kicker: `Chapter ${n}`, label, tag })}
                    style={{ transitionDelay: menuOpen ? `${0.22 + i * 0.05}s` : '0s' }} tabIndex={tab}>
                    <span className="num">{n}</span><span className="menu__label">{label}</span>
                    <span className="menu__arrow" aria-hidden="true">↗</span>
                  </SiteLink>
                </li>
              );
            })}
          </ol>

          <div className="menu__groups">
            {groups.map(([title, links], g) => (
              <div className="menu__group" key={title} style={{ transitionDelay: menuOpen ? `${0.55 + g * 0.08}s` : '0s' }}>
                <p className="menu__group-t">{title}</p>
                <ul>
                  {links.map(([to, label, p, tag]) => (
                    <li key={to}>
                      <SiteLink to={to} label={label} tabIndex={tab}
                        onMouseEnter={() => hover(pic(p), { kicker: title, label, tag })}
                        onFocus={() => hover(pic(p), { kicker: title, label, tag })}>
                        {label}
                      </SiteLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="menu__foot">
            <p>Thimphu<br />Kingdom of Bhutan</p>
            <p className="menu__greet">Kuzu Zangpo La</p>
          </div>
        </div>
      </div>
    </nav>
  );
}

export function SideTools() {
  const showContact = useContactShown();
  return (
    <div className="side-tools" aria-hidden="true">
      <SiteLink to={showContact ? '/#contact' : '/#plan'} className="side-tools__mail" tabIndex={-1} title={showContact ? 'Contact' : 'Enquire'}>
        <svg viewBox="0 0 24 24"><path d="M3 6h18v12H3z M3 6l9 7 9-7" fill="none" stroke="currentColor" strokeWidth="1.1" /></svg>
      </SiteLink>
      <span className="side-tools__down"><svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="1.1" /></svg></span>
    </div>
  );
}
