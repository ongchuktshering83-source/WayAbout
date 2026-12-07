/* Puts the site title, description, icon and colour from server/data/site.json
   into the page <head>, so browser tabs and search engines see them before
   any JavaScript runs. Used by the API server (production) and by Vite (dev). */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function pageHead(html, site) {
  const m = (site && site.meta) || {};
  let out = html;
  if (m.title) out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(m.title)}</title>`);
  if (m.description) out = out.replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(m.description)}$2`);
  if (m.themeColor && /^#[0-9a-f]{3,8}$/i.test(m.themeColor)) out = out.replace(/(<meta name="theme-color" content=")[^"]*(")/, `$1${m.themeColor}$2`);
  if (m.icon) {
    const type = m.icon.endsWith('.svg') ? 'image/svg+xml' : m.icon.endsWith('.png') ? 'image/png' : 'image/jpeg';
    out = out.replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="${type}" href="${esc(m.icon)}">`);
  }
  return out;
}
