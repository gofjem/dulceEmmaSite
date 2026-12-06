self.addEventListener('install', (event) => { event.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });
self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text() || 'Tienes tareas pendientes.' }; }
  event.waitUntil(self.registration.showNotification(payload.title || 'Dulce Emma · Tareas', {
    body: payload.body || 'Abre el tablero para revisar las tareas.',
    tag: payload.tag || 'dulce-emma-reminder',
    renotify: false,
    icon: '/icon.svg',
    badge: '/icon.svg',
    data: { url: payload.url || '/' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: 'window' });
    for (const client of clientsList) {
      if ('focus' in client) {
        await client.focus();
        if (client.url !== target) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
