import { precacheAndRoute } from 'workbox-precaching';

// Injected by vite-plugin-pwa
precacheAndRoute(self.__WB_MANIFEST || []);

// Push notification handler
self.addEventListener('push', event => {
  if (!event.data) return;
  let data;
  try { data = event.data.json(); }
  catch { data = { title: 'PERSONA', body: event.data.text() }; }

  event.waitUntil(
    self.registration.showNotification(data.title || 'PERSONA', {
      body:    data.body    || '',
      icon:    data.icon    || '/icons/icon-192.png',
      badge:   data.badge   || '/icons/badge-72.png',
      data:    data,
      tag:     data.kind    || 'persona',
      renotify: false,
    })
  );
});

// Notification click handler
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});

// Cache static assets on fetch
self.addEventListener('fetch', event => {
  const req = event.request;
  // Skip API requests
  if (req.url.includes('/api/')) return;

  // Network-first for navigation
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Cache-first for static assets
  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      if (res.ok && req.method === 'GET') {
        const clone = res.clone();
        caches.open('persona-v1').then(c => c.put(req, clone));
      }
      return res;
    }))
  );
});
