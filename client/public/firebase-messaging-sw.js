/* Firebase Cloud Messaging Service Worker (background push listener) */
self.addEventListener('push', (event) => {
  if (!event.data) return;
  try {
    const payload = event.data.json();
    const title = payload.notification?.title || 'Lost & Found Detective';
    const options = {
      body: payload.notification?.body || 'You have a new recovery update.',
      data: payload.data || {}
    };
    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    // Ignore malformed push payload
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/notifications'));
});
