// Small wrapper around fetch. The JWT is kept in localStorage so users stay logged in.
// In development Vite proxies /api to the backend. In production set VITE_API_URL to the backend address.
const API_ORIGIN = import.meta.env.VITE_API_URL || '';
const BASE = `${API_ORIGIN}/api`;
export const assetUrl = (path) => (path ? `${API_ORIGIN}${path}` : '');
let token = localStorage.getItem('token');

export function setToken(t) {
  token = t;
  if (t) localStorage.setItem('token', t);
  else localStorage.removeItem('token');
}

async function request(method, path, body, isForm = false) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body) {
    if (isForm) payload = body;
    else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }
  const res = await fetch(BASE + path, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b),
  postForm: (p, form) => request('POST', p, form, true),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
};
