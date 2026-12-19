/* Everything the public site shows that is edited in the admin area: journeys,
   map places, company settings, policy pages, footer, home page, journey page
   text, site settings and photo descriptions. Fetched once and shared. */
import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { setAltText } from '../lib/images.js';

const EMPTY = { journeys: [], places: {}, settings: {}, pages: {}, footer: {}, home: {}, tour: {}, site: {}, credits: {}, booking: {} };
const DataCtx = createContext(EMPTY);
export const useData = () => useContext(DataCtx);

export function DataProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', ...EMPTY });

  useEffect(() => {
    let alive = true;
    let timer;
    // retry briefly: in dev the site can open a moment before the API is up
    const load = attempt => Promise.all([
      api.journeys(), api.places(), api.settings(), api.pages(), api.footer(),
      api.content('home'), api.content('tour'), api.content('site'), api.media().catch(() => ({})), api.credits().catch(() => ({})),
      api.content('booking').catch(() => ({}))
    ])
      .then(([journeys, places, settings, pages, footer, home, tour, site, media, credits, booking]) => {
        if (!alive) return;
        setAltText(media);
        setState({ status: 'ready', journeys, places, settings, pages, footer, home, tour, site, credits, booking });
      })
      .catch(err => {
        if (!alive) return;
        if (attempt < 5 && (!err.status || err.status >= 500)) timer = setTimeout(() => load(attempt + 1), 500 * (attempt + 1));
        else setState({ status: 'error', error: err, ...EMPTY });
      });
    load(0);
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  return <DataCtx.Provider value={state}>{children}</DataCtx.Provider>;
}

/* "<title> | Wayabout Bhutan" using the suffix from the site settings */
export function useTitle(title) {
  const { site } = useData();
  const suffix = site.meta?.suffix ?? '| Wayabout Bhutan';
  return suffix ? `${title} ${suffix}` : title;
}
