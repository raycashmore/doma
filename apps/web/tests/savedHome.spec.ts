import { expect, test } from '@playwright/test';

// Answers every page visit from a saved copy, as the old Home's service worker does.
const OLD_HOME_WORKER = `
  self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(caches.open('old-home').then((cache) => cache.put('/saved',
      new Response('<title>Old Home</title>', { headers: { 'content-type': 'text/html' } }))));
  });
  self.addEventListener('fetch', (event) => {
    if (event.request.mode === 'navigate') event.respondWith(caches.match('/saved'));
  });
`;

test('replaces a saved copy of the old Home on the next visit', async ({ context, page }) => {
  await context.route('**/sw.js', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: OLD_HOME_WORKER })
  );
  await page.goto('/manifest.webmanifest');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  await page.goto('/');
  await expect(page).toHaveTitle('Old Home');

  await context.unroute('**/sw.js');
  await page.goto('/');
  await expect(page.locator('.mobile-app-nav')).toHaveCount(1);
  const left = await page.evaluate(async () => ({
    workers: (await navigator.serviceWorker.getRegistrations()).length,
    caches: await caches.keys()
  }));
  expect(left).toEqual({ workers: 0, caches: [] });
});
