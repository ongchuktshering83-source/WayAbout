/* Puts each page's title, description, preview image and icon into the
   page <head> on the server, so search engines and link previews (WhatsApp,
   Facebook, LinkedIn, X) see them before any JavaScript runs.
   Used by the API server (production) and by Vite (dev).

   Journey pages use their own title, "search description" (or concept) and
   cover photo; policy pages their own title and description. The booking
   pages are private and ask search engines not to list them. */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const PRIVATE = { '/checkout': 'Reserve your journey', '/payment': 'Payment', '/dashboard': 'Your journeys', '/vault': 'Document vault' };

/* the title, description and image for one address */
export function routeMeta(pathname, { site = {}, journeys = [], pages = {}, home = {} } = {}) {
  const m = site.meta || {};
  const suffix = m.suffix ?? '| Wayabout Bhutan';
  const titled = t => (suffix ? `${t} ${suffix}` : t);
  const base = { title: m.title, description: m.description, image: home.hero?.poster || '', type: 'website', noindex: false };
  const p = pathname.replace(/\/+$/, '') || '/';

  const tour = p.match(/^\/tour\/([a-z0-9-]+)$/);
  if (tour) {
    const j = journeys.find(x => x.slug === tour[1] && x.published !== false);
    if (j) return { ...base, title: titled(j.title), description: j.metaDescription || j.concept || base.description, image: j.img || base.image, type: 'article' };
  }
  const legal = p.match(/^\/(terms|privacy|refunds)$/);
  if (legal && pages[legal[1]]) return { ...base, title: titled(pages[legal[1]].title || ''), description: pages[legal[1]].description || base.description };
  if (PRIVATE[p] || p.startsWith('/invoice/')) return { ...base, title: titled(PRIVATE[p] || 'Invoice'), noindex: true };
  return base;
}

const setMeta = (html, attr, name, content) => {
  const re = new RegExp(`(<meta ${attr}="${name}" content=")[^"]*(")`);
  return re.test(html) ? html.replace(re, `$1${esc(content)}$2`) : html.replace('</head>', `  <meta ${attr}="${name}" content="${esc(content)}">\n</head>`);
};

/* origin: e.g. https://wayaboutbhutan.com, for absolute preview links */
export function pageHead(html, site, meta = null, origin = '', pathname = '/') {
  const m = (site && site.meta) || {};
  const r = meta || { title: m.title, description: m.description };
  let out = html;
  if (r.title) out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(r.title)}</title>`);
  if (r.description) out = out.replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(r.description)}$2`);
  if (m.themeColor && /^#[0-9a-f]{3,8}$/i.test(m.themeColor)) out = out.replace(/(<meta name="theme-color" content=")[^"]*(")/, `$1${m.themeColor}$2`);
  if (m.icon) {
    const type = m.icon.endsWith('.svg') ? 'image/svg+xml' : m.icon.endsWith('.png') ? 'image/png' : 'image/jpeg';
    out = out.replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="${type}" href="${esc(m.icon)}">`);
  }
  if (meta) {
    const abs = u => (u && origin && u.startsWith('/') ? origin + u : u || '');
    const url = abs(pathname === '/' ? '/' : pathname.replace(/\/+$/, ''));
    out = setMeta(out, 'property', 'og:title', r.title || '');
    out = setMeta(out, 'property', 'og:description', r.description || '');
    out = setMeta(out, 'property', 'og:type', r.type || 'website');
    out = setMeta(out, 'property', 'og:site_name', 'Wayabout Bhutan');
    if (url) out = setMeta(out, 'property', 'og:url', url);
    if (r.image) out = setMeta(out, 'property', 'og:image', abs(r.image));
    out = setMeta(out, 'name', 'twitter:card', r.image ? 'summary_large_image' : 'summary');
    if (r.noindex) out = setMeta(out, 'name', 'robots', 'noindex, nofollow');
    else if (url) out = out.replace('</head>', `  <link rel="canonical" href="${esc(url)}">\n</head>`);
  }
  return out;
}
