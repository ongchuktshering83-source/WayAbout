/* Journeys, map places, company settings, policy pages and footer text, fetched once from the API and shared by every page. */
import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const DataCtx = createContext({ journeys: [], places: {}, settings: {}, pages: {}, footer: {} });
export const useData = () => useContext(DataCtx);

export function DataProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', journeys: [], places: {}, settings: {}, pages: {}, footer: {} });

  useEffect(() => {
    let alive = true;
    let timer;
    // retry briefly: in dev the site can open a moment before the API is up
    const load = attempt => Promise.all([api.journeys(), api.places(), api.settings(), api.pages(), api.footer()])
      .then(([journeys, places, settings, pages, footer]) => alive && setState({ status: 'ready', journeys, places, settings, pages, footer }))
      .catch(err => {
        if (!alive) return;
        if (attempt < 5 && (!err.status || err.status >= 500)) timer = setTimeout(() => load(attempt + 1), 500 * (attempt + 1));
        else setState({ status: 'error', error: err, journeys: [], places: {}, settings: {}, pages: {}, footer: {} });
      });
    load(0);
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  return <DataCtx.Provider value={state}>{children}</DataCtx.Provider>;
}
