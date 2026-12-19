async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.fields = data.fields;
    throw err;
  }
  return data;
}

export const api = {
  journeys: () => request('/journeys'),
  places: () => request('/places'),
  settings: () => request('/settings'),
  pages: () => request('/pages'),
  footer: () => request('/footer'),
  content: key => request(`/content/${key}`),
  media: () => request('/media'),
  credits: () => request('/credits'),
  sendEnquiry: body => request('/enquiries', { method: 'POST', body }),
  sendMessage: body => request('/messages', { method: 'POST', body }),
  subscribe: email => request('/subscribers', { method: 'POST', body: { email } }),

  // bookings (checkout, payment, dashboard, vault)
  rates: () => request('/rates'),
  book: body => request('/bookings', { method: 'POST', body }),
  account: () => request('/account', { cache: 'no-store' }),
  sendCode: (email, ref) => request('/account/code', { method: 'POST', body: { email, ref } }),
  verifyCode: (email, code) => request('/account/verify', { method: 'POST', body: { email, code } }),
  signOut: () => request('/account/logout', { method: 'POST' }),
  booking: ref => request(`/account/bookings/${encodeURIComponent(ref)}`, { cache: 'no-store' }),
  reportTransfer: (ref, body) => request(`/account/bookings/${encodeURIComponent(ref)}/transfer`, { method: 'POST', body }),
  deleteDocument: (ref, id) => request(`/account/bookings/${encodeURIComponent(ref)}/documents/${id}`, { method: 'DELETE' }),
  uploadDocument: async (ref, passenger, kind, file) => {
    const q = new URLSearchParams({ passenger: String(passenger), kind, name: file.name });
    const res = await fetch(`/api/account/bookings/${encodeURIComponent(ref)}/documents?${q}`, {
      method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || (res.status === 413 ? 'Please use a file under 8 MB.' : `Upload failed (${res.status})`)), { status: res.status });
    return data;
  }
};
