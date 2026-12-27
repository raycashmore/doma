// This app has no service worker. The old Home put one at this address, and browsers that kept it go on
// showing the old Home from their saved copy. This replacement clears that copy, removes itself and reloads.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
      await self.registration.unregister();
      const pages = await self.clients.matchAll({ type: 'window' });
      // Not awaited: the reload waits for this worker to activate, so awaiting it here stalls both.
      for (const page of pages) void page.navigate(page.url);
    })()
  );
});
