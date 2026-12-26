import { api } from '@repo/convex';
import { getFunctionName } from 'convex/server';
import { describe, expect, it } from 'vitest';

import { previewItemsByListPublicId, previewVisibleLists } from '../fixtures';
import {
  completeItem,
  reopenItem,
  reorderItem,
  reorderList,
  reorderProperty,
  setActiveGrouping
} from './optimisticUpdates';
import type { VisibleList, VisibleListItemsResult } from '../types';
import type { OptimisticLocalStore } from 'convex/browser';
import type { FunctionReference } from 'convex/server';

const { getVisibleListItemsByPublicId, listVisibleToMe } = api.lists.queries;
const { getActiveGroupingProperty } = api.lists.preferences;

/** The query results a client holds: two open lists, the sidebar, and one list still loading. */
function clientWithListsOpen() {
  const results = new Map<string, { name: string; args: unknown; value: unknown }>();
  const key = (query: FunctionReference<'query'>, args: unknown) => `${getFunctionName(query)}:${JSON.stringify(args)}`;
  const store = {
    getQuery: (query: FunctionReference<'query'>, args: unknown) => results.get(key(query, args))?.value,
    getAllQueries: (query: FunctionReference<'query'>) =>
      [...results.values()].filter((result) => result.name === getFunctionName(query)),
    setQuery: (query: FunctionReference<'query'>, args: unknown, value: unknown) =>
      results.set(key(query, args), { name: getFunctionName(query), args, value })
  };
  for (const publicId of ['weekly-shop', 'home-reset']) {
    store.setQuery(getVisibleListItemsByPublicId, { publicId }, previewItemsByListPublicId[publicId]);
  }
  store.setQuery(getVisibleListItemsByPublicId, { publicId: 'loading' }, undefined);
  store.setQuery(listVisibleToMe, {}, previewVisibleLists);

  return {
    store: store as unknown as OptimisticLocalStore,
    list: (publicId = 'weekly-shop') =>
      store.getQuery(getVisibleListItemsByPublicId, { publicId }) as VisibleListItemsResult,
    lists: () => store.getQuery(listVisibleToMe, {}) as Array<VisibleList>,
    grouping: () => store.getQuery(getActiveGroupingProperty, { listPublicId: 'weekly-shop' })
  };
}

const titles = (items: Array<{ title: string }>) => items.map((item) => item.title);

describe('changes shown before the backend confirms them', () => {
  it('completes and reopens an item in its own list only', () => {
    const client = clientWithListsOpen();
    completeItem(client.store, { itemId: 'preview-item-milk' as never });
    expect(titles(client.list().activeItems)).toEqual(['Bananas', 'Bread']);
    expect(titles(client.list().completedItems)).toEqual(['Milk', 'Apples']);
    expect(client.list('home-reset')).toEqual(previewItemsByListPublicId['home-reset']);

    reopenItem(client.store, { itemId: 'preview-item-milk' as never });
    expect(titles(client.list().activeItems)).toEqual(['Bananas', 'Bread', 'Milk']);
    expect(client.list().activeItems.at(-1)?.completedAt).toBeUndefined();
  });

  it('moves an item and a property', () => {
    const client = clientWithListsOpen();
    reorderItem(client.store, { itemId: 'preview-item-bread' as never, targetIndex: 0 });
    reorderProperty(client.store, { propertyId: 'preview-property-due-date' as never, targetIndex: 1 });
    expect(titles(client.list().activeItems)).toEqual(['Bread', 'Bananas', 'Milk']);
    expect(client.list().properties.map((property) => property.name)).toEqual(['Priority', 'Due date', 'Aisle']);
  });

  it('moves a list within its tab and leaves the other tab alone', () => {
    const client = clientWithListsOpen();
    reorderList(client.store, { publicId: 'birthday-dinner', targetIndex: 0 });
    const tab = (visibility: VisibleList['visibility']) =>
      client
        .lists()
        .filter((list) => list.visibility === visibility)
        .map((list) => list.publicId);
    expect(tab('shared')).toEqual(['birthday-dinner', 'weekly-shop']);
    expect(tab('personal')).toEqual(['home-reset']);
  });

  it('switches back to manual order', () => {
    const client = clientWithListsOpen();
    setActiveGrouping(client.store, { listPublicId: 'weekly-shop', propertyId: null });
    expect(client.grouping()).toBeNull();
  });
});
