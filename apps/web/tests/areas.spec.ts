import { expect, test } from '@playwright/test';

// Moving between areas in a real browser, against the sample data.

let errors: Array<string>;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
});
test.afterEach(() => expect(errors).toEqual([]));

for (const [device, viewport] of [
  ['desktop', { width: 1280, height: 860 }],
  ['a phone', { width: 390, height: 844 }]
] as const) {
  test.describe(`on ${device}`, () => {
    test.use({ viewport });

    test('areas open without reloading the page, and Back returns', async ({ page }) => {
      let loads = 0;
      page.on('load', () => (loads += 1));
      const nav = page.getByRole('navigation').filter({ visible: true });
      const heading = (name: string) => page.getByRole('heading', { name, level: 1 });

      await page.goto('/');
      await expect(heading('Noticeboard')).toBeVisible();
      await page.getByRole('link', { name: 'Open Budget' }).click();
      await expect(heading('Budget')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Income vs Spending' })).toBeVisible();
      await expect(page.getByRole('tab', { name: '6 mo' })).toBeVisible();

      await nav.getByRole('link', { name: 'Meals' }).click();
      await expect(page).toHaveURL(/\/meals\/week$/);
      await expect(heading('Meals')).toBeVisible();
      // Budget's own controls leave with it.
      await expect(page.getByRole('tab', { name: '6 mo' })).toHaveCount(0);

      await nav.getByRole('link', { name: 'Schedule' }).click();
      await expect(page.getByRole('region', { name: 'Family schedule' })).toBeVisible();

      await nav.getByRole('link', { name: 'Lists' }).click();
      await expect(heading('Lists')).toBeVisible();

      await page.goBack();
      await expect(heading('Schedule')).toBeVisible();
      await page.goBack();
      await expect(heading('Meals')).toBeVisible();
      await page.goBack();
      await expect(page.getByRole('heading', { name: 'Income vs Spending' })).toBeVisible();
      expect(loads).toBe(1);
    });

    test('an area opens at the top, and Back returns to where you were', async ({ page }) => {
      const main = page.getByRole('main');
      const scrolled = () => main.evaluate((element) => element.scrollTop);
      await page.goto('/budget');
      await expect(page.getByRole('heading', { name: 'Income vs Spending' })).toBeVisible();
      test.skip((await main.evaluate((el) => el.scrollHeight - el.clientHeight)) < 200, 'The page fits the screen');
      await main.evaluate((element) => element.scrollTo(0, 200));
      await page.waitForTimeout(200);

      await page.getByRole('navigation').filter({ visible: true }).getByRole('link', { name: 'Meals' }).click();
      await expect(page).toHaveURL(/\/meals\/week$/);
      await expect.poll(scrolled).toBe(0);
      await page.goBack();
      await expect.poll(scrolled).toBe(200);
    });

    test('notes can be added, changed and archived, with focus kept in place', async ({ page }) => {
      await page.goto('/');
      const add = page.getByRole('button', { name: 'Add note' });
      const editor = page.getByRole('dialog', { name: 'Add note' });
      await add.click();
      await expect(editor.getByLabel('Title')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(editor).toHaveCount(0);
      await expect(add).toBeFocused();

      await add.click();
      await editor.getByLabel('Title').fill('Pack sports bag');
      await editor.getByRole('button', { name: 'Add note' }).click();
      await page.getByRole('button', { name: 'Edit note: Pack sports bag' }).click();
      await page.getByLabel('Title').fill('Pack swimming bag');
      await page.getByRole('button', { name: 'Save changes' }).click();

      const menu = page.getByRole('button', { name: 'More actions for Pack swimming bag' });
      await menu.click();
      await page.getByRole('menuitem', { name: 'Archive' }).click();
      const confirm = page.getByRole('dialog', { name: 'Archive Pack swimming bag?' });
      await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
      await confirm.getByRole('button', { name: 'Cancel' }).click();
      await expect(menu).toBeFocused();

      await menu.click();
      await page.getByRole('menuitem', { name: 'Archive' }).click();
      await confirm.getByRole('button', { name: 'Archive item' }).click();
      await expect(page.getByRole('article', { name: 'Pack swimming bag' })).toHaveCount(0);
      await expect(add).toBeFocused();
    });

    test('a notice opens from the noticeboard, and settings open from any size of screen', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('link', { name: 'Open notice details' }).click();
      await expect(page.getByRole('heading', { name: 'Permission form due' })).toBeVisible();
      await page.getByRole('link', { name: 'Back to noticeboard' }).click();
      await page.getByRole('link', { name: 'Notification settings' }).filter({ visible: true }).click();
      await expect(page.getByRole('heading', { name: 'Notification settings' })).toBeVisible();
    });

    test('a month opens from the budget table', async ({ page }) => {
      await page.goto('/budget');
      await page.getByRole('tab', { name: '3 mo' }).click();
      const rows = page.getByRole('table').getByRole('row');
      await expect(rows).toHaveCount(4);
      const month = page.getByRole('dialog');
      await rows.nth(2).click();
      await expect(month).toBeVisible();
      await month.getByRole('button', { name: /close/i }).click();
      await expect(month).toHaveCount(0);
    });

    test('a schedule event opens with its details', async ({ page }) => {
      await page.goto('/schedule');
      if (viewport.width < 768) await page.getByRole('tab', { name: 'Wed' }).click();
      await page
        .getByRole('button', { name: /Practice/ })
        .first()
        .click();
      const event = page.getByRole('dialog', { name: 'Practice' });
      await expect(event).toBeInViewport();
      await expect(event).toContainText('Park');
      await event.getByRole('button', { name: 'Close' }).click();
      await expect(event).toHaveCount(0);
    });

    test('a meal can be added, edited and found again after a refresh', async ({ page }) => {
      await page.goto('/meals/recipes/new');
      await page.getByLabel('Meal name').fill('Veggie pasta');
      await page.getByLabel('Ingredient 1', { exact: true }).fill('400 g pasta');
      await page.getByLabel('Instructions').fill('Cook and serve.');
      await page.getByRole('button', { name: 'Save meal' }).filter({ visible: true }).click();
      await expect(page.getByRole('heading', { name: 'Veggie pasta' })).toBeVisible();

      await page.getByRole('link', { name: /edit/i }).filter({ visible: true }).click();
      await page.getByLabel('Meal name').fill('Veggie pasta bake');
      await page.getByRole('button', { name: 'Save meal' }).filter({ visible: true }).click();
      await expect(page.getByRole('heading', { name: 'Veggie pasta bake' })).toBeVisible();

      await page.reload();
      await expect(page.getByRole('heading', { name: 'Veggie pasta bake' })).toBeVisible();
    });
  });
}
