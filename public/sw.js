/* Bee Security Service Worker — Background Web Push for Gate Pass Decisions */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'Bee Security Gate Alert', body: event.data ? event.data.text() : 'Gate update.' };
  }

  const title = payload.title || 'Bee Security Gate Alert';
  const options = {
    body: payload.body || 'Resident responded to gate pass request.',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    tag: payload.tag || `bee-sec-${payload.requestId || Date.now()}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [250, 100, 250],
    data: payload
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  const targetUrl = event.notification?.data?.url || '/';
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
