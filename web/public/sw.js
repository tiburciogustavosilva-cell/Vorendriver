// Service worker: recebe as notificações push e abre a tela certa ao tocar.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data && event.data.text() };
  }
  const title = data.title || 'Voren Driver';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      tag: data.tag || 'geral',
      actions: data.actions || [], // o iPhone ignora: lá, o toque abre o app
      data: { url: data.url || '/', day: data.day },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const skip = event.action === 'nao-rodei' && event.notification.data?.day;
      // "Não rodei hoje": grava sem abrir o app. Se falhar (sem internet, sessão vencida), abre o painel.
      const done = skip && (await fetch(`/api/uber/skips/${skip}`, { method: 'PUT', credentials: 'include' }).then((r) => r.ok, () => false));
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (done) return all.forEach((c) => c.postMessage({ type: 'reload' }));
      const client = all.find((c) => new URL(c.url).origin === self.location.origin);
      if (client) {
        await client.focus();
        client.postMessage({ type: 'navigate', url });
        return;
      }
      await self.clients.openWindow(url);
    })()
  );
});
