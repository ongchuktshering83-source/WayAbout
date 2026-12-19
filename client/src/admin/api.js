/* Admin API client. The sign-in cookie is sent automatically (same origin). */
let onSignedOut = () => {};
export const setSignedOutHandler = fn => { onSignedOut = fn; };

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/admin${path}`, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/login') onSignedOut();
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.fields = data.fields;
    throw err;
  }
  return data;
}

export const adminApi = {
  me: () => request('/me'),
  login: password => request('/login', { method: 'POST', body: { password } }),
  logout: () => request('/logout', { method: 'POST' }),

  enquiries: () => request('/enquiries'),
  updateEnquiry: (id, patch) => request(`/enquiries/${id}`, { method: 'PATCH', body: patch }),
  deleteEnquiry: id => request(`/enquiries/${id}`, { method: 'DELETE' }),

  bookings: () => request('/bookings'),
  booking: ref => request(`/bookings/${encodeURIComponent(ref)}`),
  updateBooking: (ref, patch) => request(`/bookings/${encodeURIComponent(ref)}`, { method: 'PATCH', body: patch }),
  addPayment: (ref, p) => request(`/bookings/${encodeURIComponent(ref)}/payments`, { method: 'POST', body: p }),
  deleteDocuments: ref => request(`/bookings/${encodeURIComponent(ref)}/documents`, { method: 'DELETE' }),
  deleteBooking: ref => request(`/bookings/${encodeURIComponent(ref)}`, { method: 'DELETE' }),
  documentUrl: (ref, id, view = false) => `/api/admin/bookings/${encodeURIComponent(ref)}/documents/${id}${view ? '?view=1' : ''}`,
  emails: () => request('/emails'),
  clearEmails: () => request('/emails', { method: 'DELETE' }),

  subscribers: () => request('/subscribers'),
  deleteSubscriber: id => request(`/subscribers/${id}`, { method: 'DELETE' }),
  subscribersCsvUrl: '/api/admin/subscribers.csv',

  settings: () => request('/settings'),
  saveSettings: s => request('/settings', { method: 'PUT', body: s }),

  pages: () => request('/pages'),
  savePage: (key, page) => request(`/pages/${key}`, { method: 'PUT', body: page }),
  footer: () => request('/footer'),
  saveFooter: f => request('/footer', { method: 'PUT', body: f }),

  journeys: () => request('/journeys'),
  createJourney: j => request('/journeys', { method: 'POST', body: j }),
  saveJourney: (slug, j) => request(`/journeys/${encodeURIComponent(slug)}`, { method: 'PUT', body: j }),
  deleteJourney: slug => request(`/journeys/${encodeURIComponent(slug)}`, { method: 'DELETE' }),
  images: () => request('/images'),
  places: () => fetch('/api/places').then(r => r.json()),
  savePlaces: rows => request('/places', { method: 'PUT', body: rows }),

  content: key => request(`/content/${key}`),
  saveContent: (key, value) => request(`/content/${key}`, { method: 'PUT', body: value }),

  media: () => request('/media'),
  missingMedia: () => request('/media/missing'),
  uploadMedia: async (file, alt = '') => {
    const q = new URLSearchParams({ name: file.name, alt });
    const res = await fetch(`/api/admin/media?${q}`, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) onSignedOut();
    if (!res.ok) throw new Error(data.error || (res.status === 413 ? 'That file is too large.' : `Upload failed (${res.status})`));
    return data;
  },
  saveAlt: (src, alt, credit) => request('/media/alt', { method: 'PUT', body: { src, alt, credit } }),
  deleteMedia: src => request(`/media?src=${encodeURIComponent(src)}`, { method: 'DELETE' }),

  changePassword: (current, next) => request('/password', { method: 'POST', body: { current, next } })
};

export const fmtBytes = n => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export const fmtDateTime = iso => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
