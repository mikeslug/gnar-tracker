const BASE = '/api';

function getToken() {
  return localStorage.getItem('gnar_token');
}

async function request(method, path, body, skipAuth = false) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token && !skipAuth) headers['Authorization'] = `Bearer ${token}`;

  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(BASE + path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  // Auth
  login: (name, password) => request('POST', '/auth/login', { name, password }, true),
  register: (name, password) => request('POST', '/auth/register', { name, password }, true),
  logout: () => request('POST', '/auth/logout'),
  getMe: () => request('GET', '/auth/me'),

  // Players (admin)
  getPlayers: () => request('GET', '/players'),
  deletePlayer: (id) => request('DELETE', `/players/${id}`),

  // Activities
  getActivities: () => request('GET', '/activities', null, true),
  createActivity: (activity) => request('POST', '/activities', activity),
  deleteActivity: (id) => request('DELETE', `/activities/${id}`),

  // Leaderboard (public)
  getLeaderboard: () => request('GET', '/leaderboard', null, true),

  // Claims
  getClaims: (status) => request('GET', `/claims${status ? `?status=${status}` : ''}`),
  createClaim: (activity_id, notes) => request('POST', '/claims', { activity_id, notes }),
  updateClaim: (id, status) => request('PATCH', `/claims/${id}`, { status }),
};

export function saveAuth(token, user) {
  localStorage.setItem('gnar_token', token);
  localStorage.setItem('gnar_user', JSON.stringify(user));
}

export function loadAuth() {
  const token = localStorage.getItem('gnar_token');
  const user = localStorage.getItem('gnar_user');
  if (token && user) {
    try { return { token, user: JSON.parse(user) }; } catch {}
  }
  return null;
}

export function clearAuth() {
  localStorage.removeItem('gnar_token');
  localStorage.removeItem('gnar_user');
}
