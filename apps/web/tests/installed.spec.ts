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

// Chromium cannot emulate an installed app, so this reads the rules that would apply to one.
test('keeps the bottom navigation when installed', async ({ page }) => {
  await page.goto('/budget');
  await expect(page.locator('.mobile-app-nav')).toHaveCount(1);
  const hidingRules = await page.evaluate(() => {
    const nav = document.querySelector('.mobile-app-nav')!;
    const search = (rules: CSSRuleList, installedOnly: boolean): Array<string> =>
      [...rules].flatMap((rule) => {
        if (rule instanceof CSSStyleRule) {
          return installedOnly && rule.style.display === 'none' && nav.matches(rule.selectorText) ? [rule.cssText] : [];
        }
        if (!(rule instanceof CSSGroupingRule)) return [];
        const installed = rule instanceof CSSMediaRule && rule.conditionText.includes('display-mode');
        return search(rule.cssRules, installedOnly || installed);
      });
    return [...document.styleSheets].flatMap((sheet) => search(sheet.cssRules, false));
  });
  expect(hidingRules).toEqual([]);
});
