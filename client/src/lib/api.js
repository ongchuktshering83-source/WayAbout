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
  subscribe: email => request('/subscribers', { method: 'POST', body: { email } })
};
