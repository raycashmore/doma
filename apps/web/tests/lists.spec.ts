import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

// Real mouse, touch and keyboard input, focus and scrolling, none of which jsdom has.

type Point = { x: number; y: number };

async function centre(locator: Locator): Promise<Point> {
  await locator.waitFor();
  const box = await locator.boundingBox();
  if (!box) throw new Error('Element is not visible');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function handle(scope: Locator, name: string) {
  return scope.getByRole('button', { name: `Drag to reorder ${name}` });
}

/** Steps from one handle to just above another, as a person would drag. */
async function pathAbove(from: Locator, to: Locator) {
  const start = await centre(from);
  const end = await centre(to);
  return Array.from({ length: 16 }, (_, step) => ({
    x: start.x,
    y: start.y + ((end.y - 8 - start.y) * step) / 15
  }));
}

async function dragWithMouse(page: Page, path: Array<Point>, { drop = true } = {}) {
  await page.mouse.move(path[0].x, path[0].y);
  await page.mouse.down();
  for (const point of path) await page.mouse.move(point.x, point.y);
  if (drop) await page.mouse.up();
}

async function dragWithTouch(page: Page, path: Array<Point>) {
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [path[0]] });
  for (const point of path) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    await page.waitForTimeout(16);
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const activeItems = (page: Page) => page.getByRole('list', { name: 'Active items' });
const itemTitles = (page: Page) => activeItems(page).getByRole('button', { name: /^Open details for / });
const properties = (page: Page) => page.getByRole('list', { name: 'Properties' });

let errors: Array<string>;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
});
test.afterEach(() => expect(errors).toEqual([]));

test.describe('on desktop', () => {
  test.use({ viewport: { width: 1280, height: 860 } });

  test('a saved link opens its list, and back and refresh keep the place', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop?from=telegram');
    await expect(page.getByRole('heading', { name: 'Weekly shop', level: 2 })).toBeVisible();
    // The missing name is filled in without losing the rest of the link.
    await expect(page).toHaveURL(/\/lists\/l\/weekly-shop\/weekly-shop\?from=telegram$/);

    await page.getByRole('link', { name: 'Open Birthday dinner list' }).click();
    await expect(page.getByRole('heading', { name: 'Birthday dinner', level: 2 })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Birthday dinner', level: 2 })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Weekly shop', level: 2 })).toBeVisible();

    // Without a list in the address, the last one opens.
    await page.goto('/lists');
    await expect(page).toHaveURL(/\/lists\/l\/weekly-shop\/weekly-shop$/);
  });

  test('an item dragged by its handle moves above the item it is dropped on', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    const items = activeItems(page);
    await dragWithMouse(page, await pathAbove(handle(items, 'Bread'), handle(items, 'Bananas')));
    await expect(itemTitles(page)).toHaveText(['Bread', 'Bananas', 'Milk']);
  });

  test('a list moves in the sidebar without being opened', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    const lists = page.getByRole('list', { name: 'Lists', exact: true });
    await dragWithMouse(page, await pathAbove(handle(lists, 'Birthday dinner'), handle(lists, 'Weekly shop')));
    await expect(lists.getByRole('link')).toHaveText([/Birthday dinner/, /Weekly shop/]);
    await expect(page).toHaveURL(/weekly-shop$/);
  });

  test('a property moves in settings', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    await page.getByRole('button', { name: 'List settings' }).click();
    await dragWithMouse(
      page,
      await pathAbove(handle(properties(page), 'Due date'), handle(properties(page), 'Priority'))
    );
    await expect(properties(page).getByRole('listitem')).toHaveText([/Due date/, /Priority/, /Aisle/]);
  });

  test('the keyboard moves an item, keeps focus on its handle, and escape puts it back', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    const bread = handle(activeItems(page), 'Bread');
    async function pickUp() {
      await page.keyboard.press('Space');
      await expect(page.getByText('Bread is where it started, position 3 of 3.')).toBeAttached();
      // The library measures the rows just after this, faster than a person reaches the next key.
      await page.waitForTimeout(200);
    }
    await bread.focus();

    await pickUp();
    await page.keyboard.press('ArrowUp');
    await expect(page.getByText('Bread moved to position 2 of 3.')).toBeAttached();
    await page.keyboard.press('Escape');
    await expect(itemTitles(page)).toHaveText(['Bananas', 'Milk', 'Bread']);
    await expect(bread).toBeFocused();

    await pickUp();
    await page.keyboard.press('ArrowUp');
    await expect(page.getByText('Bread moved to position 2 of 3.')).toBeAttached();
    await page.keyboard.press('Space');
    await expect(itemTitles(page)).toHaveText(['Bananas', 'Bread', 'Milk']);
    await expect(bread).toBeFocused();
  });

  test('escape during a mouse drag puts the item back', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    const items = activeItems(page);
    await dragWithMouse(page, await pathAbove(handle(items, 'Bread'), handle(items, 'Bananas')), { drop: false });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(itemTitles(page)).toHaveText(['Bananas', 'Milk', 'Bread']);
  });

  test('a new list opens ready for its name to be typed', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    await page.getByRole('button', { name: 'New list' }).click();
    await expect(page.getByRole('textbox', { name: 'List name' })).toBeFocused();
  });

  test('closing details returns focus to the item that opened them', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    await page.getByRole('button', { name: 'Open details for Milk' }).click();
    await page.getByRole('button', { name: 'Close item details' }).click();
    await expect(page.getByRole('button', { name: 'Open details for Milk' })).toBeFocused();

    await page.keyboard.press('Enter');
    await page.getByRole('textbox', { name: 'Notes' }).fill('Two litres');
    await page.getByRole('button', { name: 'Close item details' }).click();
    await expect(page.getByRole('button', { name: 'Open details for Milk' })).toBeFocused();
  });
});

test.describe('on a phone', () => {
  // A short screen, so the list behind an open sheet sits under the drag.
  test.use({ viewport: { width: 390, height: 568 }, hasTouch: true, isMobile: true });

  async function settled(dialog: Locator) {
    await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  }

  test('an item moves by touch, and the rest of the row still scrolls the page', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    const items = activeItems(page);
    await dragWithTouch(page, await pathAbove(handle(items, 'Bread'), handle(items, 'Bananas')));
    await expect(itemTitles(page)).toHaveText(['Bread', 'Bananas', 'Milk']);

    for (let index = 0; index < 8; index += 1) {
      await page.getByRole('textbox', { name: 'Add an item' }).fill(`Extra ${index}`);
      await page.getByRole('button', { name: 'Add', exact: true }).tap();
    }
    const before = await itemTitles(page).allTextContents();
    const start = await centre(page.getByRole('button', { name: 'Open details for Extra 6' }));
    await dragWithTouch(
      page,
      Array.from({ length: 12 }, (_, step) => ({ x: start.x, y: start.y - step * 14 }))
    );
    await expect.poll(() => page.getByRole('main').evaluate((main) => main.scrollTop)).toBeGreaterThan(40);
    expect(await itemTitles(page).allTextContents()).toEqual(before);
  });

  test('lists move by touch in the switcher, and choosing one closes it', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    await page.getByRole('button', { name: 'Weekly shop', exact: false }).first().tap();
    const switcher = page.getByRole('dialog', { name: 'My lists' });
    await settled(switcher);

    await dragWithTouch(page, await pathAbove(handle(switcher, 'Birthday dinner'), handle(switcher, 'Weekly shop')));
    await expect(switcher.getByRole('link')).toHaveText([/Birthday dinner/, /Weekly shop/]);

    await switcher.getByRole('link', { name: 'Open Birthday dinner list' }).tap();
    await expect(switcher).toBeHidden();
    await expect(page).toHaveURL(/\/lists\/l\/birthday-dinner\/birthday-dinner$/);
  });

  test('properties move by touch in settings', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    await page.getByRole('button', { name: 'List settings' }).tap();
    const settings = page.getByRole('dialog', { name: 'List settings' });
    await settled(settings);
    await handle(settings, 'Due date').scrollIntoViewIfNeeded();

    await dragWithTouch(page, await pathAbove(handle(settings, 'Due date'), handle(settings, 'Aisle')));
    await expect(properties(page).getByRole('listitem')).toHaveText([/Priority/, /Due date/, /Aisle/]);
  });

  test('escape closes the sheet and keeps the note being typed', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    await page.getByRole('button', { name: 'Open details for Milk' }).tap();
    await page.getByRole('textbox', { name: 'Notes' }).fill('Two litres');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    await page.getByRole('button', { name: 'Open details for Milk' }).tap();
    await expect(page.getByRole('textbox', { name: 'Notes' })).toHaveValue('Two litres');
  });

  test('one tap on close shuts the sheet while a note is being typed', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    await page.getByRole('button', { name: 'Open details for Milk' }).tap();
    await page.getByRole('textbox', { name: 'Notes' }).fill('Two litres');
    // Leaving the field must not move the button before the tap lands.
    await page.getByRole('button', { name: 'Close item details' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('turning the phone keeps a note being typed', async ({ page }) => {
    await page.goto('/lists/l/weekly-shop/weekly-shop');
    await page.getByRole('button', { name: 'Open details for Milk' }).tap();
    await page.getByRole('textbox', { name: 'Notes' }).fill('Two litres');
    await page.setViewportSize({ width: 1000, height: 568 });
    await expect(page.getByRole('textbox', { name: 'Notes' })).toHaveValue('Two litres');
  });
});
