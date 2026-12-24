// Comunicação com a API (server/). O login fica num cookie httpOnly,
// enviado automaticamente pelo navegador em toda requisição.

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Não foi possível conectar à API. Ela está rodando? (npm run dev)');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || `Erro ${res.status}`);
    err.status = res.status;
    err.data = data;
    if (res.status === 401 && path !== '/auth/login') window.dispatchEvent(new Event('auth:expired'));
    // Teste grátis acabou ou assinatura vencida: o app troca para a tela de assinatura
    if (res.status === 402) window.dispatchEvent(new Event('billing:required'));
    throw err;
  }
  return data;
}

const qs = (params) => {
  const s = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v != null)).toString();
  return s ? `?${s}` : '';
};

export const auth = {
  me: () => request('GET', '/auth/me').then((r) => r.user),
  login: (email, password) => request('POST', '/auth/login', { email, password }).then((r) => r.user),
  register: (email, password) => request('POST', '/auth/register', { email, password }).then((r) => r.user),
  setProfession: (profession, electric) => request('PUT', '/auth/profession', { profession, electric }).then((r) => r.user),
  finishTutorial: () => request('PUT', '/auth/tutorial'),
  logout: () => request('POST', '/auth/logout'),
};

const entries = (resource) => ({
  list: (params) => request('GET', `/${resource}${qs(params)}`),
  create: (data) => request('POST', `/${resource}`, data),
  update: (id, data) => request('PATCH', `/${resource}/${id}`, data),
  remove: (id) => request('DELETE', `/${resource}/${id}`),
});

export const api = {
  fixedExpenses: entries('fixed-expenses'),
  dailyExpenses: entries('daily-expenses'),
  incomes: entries('incomes'),
  fixedIncomes: entries('fixed-incomes'),
  maintenanceItems: entries('maintenance-items'),
  uber: {
    listDays: (params) => request('GET', `/uber/days${qs(params)}`),
    createDay: (data) => request('POST', '/uber/days', data),
    updateDay: (id, data) => request('PUT', `/uber/days/${id}`, data),
    removeDay: (id) => request('DELETE', `/uber/days/${id}`),
    skipDay: (date) => request('PUT', `/uber/skips/${date}`), // "Não rodei"
    unskipDay: (date) => request('DELETE', `/uber/skips/${date}`),
  },
  reserves: {
    list: () => request('GET', '/reserves'),
    create: (data) => request('POST', '/reserves', data),
    update: (id, data) => request('PUT', `/reserves/${id}`, data),
    remove: (id) => request('DELETE', `/reserves/${id}`),
    moves: (params) => request('GET', `/reserves/moves${qs(params)}`),
    move: (id, data) => request('POST', `/reserves/${id}/moves`, data),
  },
  stats: () => request('GET', '/stats'),
  push: {
    status: () => request('GET', '/push'),
    savePrefs: (prefs) => request('PUT', '/push/prefs', prefs),
    subscribe: (subscription) => request('POST', '/push/subscribe', subscription),
    unsubscribe: (endpoint) => request('POST', '/push/unsubscribe', { endpoint }),
    test: () => request('POST', '/push/test'),
  },
  billing: {
    get: (sync) => request('GET', `/billing${sync ? '?sync=1' : ''}`),
    checkout: (data) => request('POST', '/billing/checkout', data),
    cancel: () => request('POST', '/billing/cancel'),
  },
  settings: {
    get: () => request('GET', '/settings'),
    save: (data) => request('PUT', '/settings', data),
  },
};
