import { describe, expect, it } from 'vitest';

import { createSampleStore } from '@/test/renderLists';

const weeklyShop = (store: ReturnType<typeof createSampleStore>) => store.getSnapshot().itemsByPublicId['weekly-shop'];
const active = (store: ReturnType<typeof createSampleStore>) =>
  weeklyShop(store).activeItems.map((item) => [item.title, item.sortOrder]);

// The rules below mirror the Convex backend.
describe('InMemoryListStore', () => {
  it('leaves a gap when an item is completed, and reopens it last', async () => {
    const store = createSampleStore();
    await store.completeItem({ itemId: 'preview-item-bananas' });
    expect(active(store)).toEqual([
      ['Milk', 1],
      ['Bread', 2]
    ]);
    await store.uncompleteItem({ itemId: 'preview-item-bananas' });
    expect(active(store).at(-1)).toEqual(['Bananas', 3]);
  });

  it('adds new items on top, keeping a pasted list in order', async () => {
    const store = createSampleStore();
    await store.createItems({ listPublicId: 'weekly-shop', titles: ['Eggs'] });
    await store.createItems({ listPublicId: 'weekly-shop', titles: ['Flour', 'Sugar'] });
    expect(active(store).map(([title]) => title)).toEqual(['Flour', 'Sugar', 'Eggs', 'Bananas', 'Milk', 'Bread']);
  });

  it('gives two lists with the same name their own items', async () => {
    const store = createSampleStore();
    const first = await store.createList({ name: 'Camping', visibility: 'shared' });
    await store.createItems({ listPublicId: first.publicId, titles: ['Tent'] });
    const second = await store.createList({ name: 'Camping', visibility: 'shared' });
    expect(second.slug).toBe(first.slug);
    expect(store.getSnapshot().itemsByPublicId[first.publicId].activeItems).toHaveLength(1);
    expect(store.getSnapshot().itemsByPublicId[second.publicId].activeItems).toHaveLength(0);
  });

  it('keeps a value when its option is renamed and clears it when the option is removed', async () => {
    const store = createSampleStore();
    const bananas = () => weeklyShop(store).activeItems.find((item) => item.title === 'Bananas')!;
    const propertyId = 'preview-property-priority';
    await store.updateProperty({ propertyId, name: 'Priority', options: [{ id: 'high', label: 'Urgent' }] });
    expect(bananas().propertyValues).toHaveLength(1);
    await store.updateProperty({ propertyId, name: 'Priority', options: [{ id: 'low', label: 'Low' }] });
    expect(bananas().propertyValues).toHaveLength(0);
  });

  it('rejects a command for something that no longer exists', async () => {
    const store = createSampleStore();
    await expect(store.deleteItem({ itemId: 'missing' })).rejects.toThrow('List item unavailable');
    await expect(store.createItems({ listPublicId: 'missing', titles: ['X'] })).rejects.toThrow('List unavailable');
    await expect(store.removeProperty({ propertyId: 'missing' })).rejects.toThrow('List property unavailable');
  });
});
