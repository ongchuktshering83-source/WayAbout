/* Loader, page-transition curtain, header, menu overlay and side tools. */
import { useLayoutEffect, useRef, useState } from 'react';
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

const MENU = [
  ['/#top', 'Home', 'punakha-riverside'],
  ['/#about', 'About us', 'prayer-wheels'],
  ['/#experiences', 'Experiences', 'temple-altar'],
  ['/#journeys', 'Signature journeys', 'misty-dzong'],
  ['/#farmstay', 'Tsirang farmstay', 'golden-terraces'],
  ['/#partners', 'For partners', 'palace-archery'],
  ['/#guide', "Traveller's guide", 'artisan-craft'],
  ['/#plan', 'Plan your journey', 'snow-peak'],
  ['/#contact', 'Contact', 'thimphu-valley'],
  ['/dashboard', 'My bookings', 'prayer-wheels']
];

/* the home page's Contact section can be switched off in the admin (Home page → 12. Contact) */
const useContactShown = () => !!useData().home?.contact?.show;

export function Menu() {
  const { menuOpen } = useSite();
  const { pathname } = useLocation();
  const page = pageOf(pathname);
  const [img, setImg] = useState(`/assets/img/${MENU[0][2]}.jpg`);
  const [fade, setFade] = useState(false);
  const timer = useRef(null);

  const hover = src => {
    if (src === img) return;
    setFade(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setImg(src); setFade(false); }, 220);
  };
  const current = to => (page === 'home' && to === '/#top') || (page === 'tour' && to === '/#journeys');
  const showContact = useContactShown();
  const links = MENU.filter(([to]) => to !== '/#contact' || showContact);

  return (
    <nav className="menu" id="menu" aria-hidden={!menuOpen}>
      <div className="menu__media">
        <img src={img} alt="" style={{ opacity: fade ? 0 : 1 }} />
        <p className="menu__quote">“Harmony is found not in accumulating more, but in nurturing a beautiful, quiet life.”</p>
      </div>
      <div className="menu__inner">
        <ol className="menu__links">
          {links.map(([to, label, pic], i) => (
            <li key={to}>
              <SiteLink
                to={page === 'home' || to !== '/#top' ? to : '/'} label={label}
                className={current(to) ? 'is-current' : undefined}
                onMouseEnter={() => hover(`/assets/img/${pic}.jpg`)}
                tabIndex={menuOpen ? undefined : -1}
              >
                <span className="num">{String(i + 1).padStart(2, '0')}</span>{label}
              </SiteLink>
            </li>
          ))}
        </ol>
        <div className="menu__foot">
          <p>Thimphu<br />Kingdom of Bhutan</p>
          <p className="menu__greet">Kuzu Zangpo La</p>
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
