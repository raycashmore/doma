import { expect, test } from '@playwright/test';

test('installs as one app that opens at Home and covers every area', async ({ page }) => {
  await page.goto('/budget');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const response = await page.request.get(href!);
  const manifest = await response.json();
  expect(manifest).toMatchObject({ name: 'Doma', start_url: '/', scope: '/', display: 'standalone' });
  for (const icon of manifest.icons) {
    const file = await page.request.get(icon.src);
    expect(file.headers()['content-type'], icon.src).toBe(icon.type);
  }
});
