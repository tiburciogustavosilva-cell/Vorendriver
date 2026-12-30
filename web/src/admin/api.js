// API da área dos administradores. Sessão própria (cookie voren_admin): não mexe no login do app.

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api/admin${path}`, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Sem conexão com o servidor.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || `Erro ${res.status}`);
    err.status = res.status;
    if (res.status === 401 && path !== '/login') window.dispatchEvent(new Event('admin:expired'));
    throw err;
  }
  return data;
}

export const qs = (params) => {
  const s = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v != null && v !== '')).toString();
  return s ? `?${s}` : '';
};

export const adminApi = {
  me: () => request('GET', '/me').then((r) => r.admin),
  login: (email, password) => request('POST', '/login', { email, password }).then((r) => r.admin),
  logout: () => request('POST', '/logout'),
  overview: () => request('GET', '/overview'),
  users: (params) => request('GET', `/users${qs(params)}`),
  csvUrl: (params) => `/api/admin/users.csv${qs(params)}`,
  user: (id) => request('GET', `/users/${id}`),
  extendTrial: (id, days) => request('POST', `/users/${id}/trial`, { days }),
  endTrial: (id) => request('POST', `/users/${id}/trial/end`),
  sync: (id) => request('POST', `/users/${id}/sync`),
  resetPassword: (id) => request('POST', `/users/${id}/password`),
  remove: (id, confirm) => request('DELETE', `/users/${id}`, { confirm }),
  log: (page) => request('GET', `/log${qs({ pagina: page })}`),
};
