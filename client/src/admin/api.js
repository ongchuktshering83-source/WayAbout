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
  places: () => fetch('/api/places').then(r => r.json())
};

export const fmtDateTime = iso => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
