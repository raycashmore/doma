import { api } from '@repo/convex';
import { reorderByIndex } from '@repo/convex/lists/transitions';
import { moveListWithinTab, withItemCompleted, withItemReopened } from './listChanges';
import type { OptimisticLocalStore } from 'convex/browser';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';

// Convex shows these at once, replaces them when the backend's own result arrives, and takes them back
// if the save is rejected.

const listItems = api.lists.queries.getVisibleListItemsByPublicId;
const visibleLists = api.lists.queries.listVisibleToMe;
const defaultList = api.lists.queries.getDefaultList;
const activeGrouping = api.lists.preferences.getActiveGroupingProperty;

type ListItems = NonNullable<FunctionReturnType<typeof listItems>>;

function updateLoadedLists(store: OptimisticLocalStore, update: (list: ListItems) => ListItems) {
  for (const { args, value } of store.getAllQueries(listItems)) {
    if (value) store.setQuery(listItems, args, update(value));
  }
}

export function completeItem(
  store: OptimisticLocalStore,
  { itemId }: FunctionArgs<typeof api.lists.mutations.completeListItem>
) {
  updateLoadedLists(store, (list) => withItemCompleted(list, itemId, Date.now()));
}

export function reopenItem(
  store: OptimisticLocalStore,
  { itemId }: FunctionArgs<typeof api.lists.mutations.uncompleteListItem>
) {
  updateLoadedLists(store, (list) => withItemReopened(list, itemId, Date.now()));
}

export function reorderItem(
  store: OptimisticLocalStore,
  { itemId, targetIndex }: FunctionArgs<typeof api.lists.mutations.reorderListItem>
) {
  updateLoadedLists(store, (list) => ({
    ...list,
    activeItems: reorderByIndex(list.activeItems, itemId, targetIndex)
  }));
}

export function reorderProperty(
  store: OptimisticLocalStore,
  { propertyId, targetIndex }: FunctionArgs<typeof api.lists.mutations.reorderListProperty>
) {
  updateLoadedLists(store, (list) => ({
    ...list,
    properties: reorderByIndex(list.properties, propertyId, targetIndex)
  }));
}

export function reorderList(
  store: OptimisticLocalStore,
  { publicId, targetIndex }: FunctionArgs<typeof api.lists.preferences.reorderList>
) {
  const lists = store.getQuery(visibleLists, {});
  const moved = lists?.find((list) => list.publicId === publicId);
  if (!lists || !moved) return;
  store.setQuery(visibleLists, {}, moveListWithinTab(lists, { publicId, visibility: moved.visibility, targetIndex }));
}

export function setDefaultList(
  store: OptimisticLocalStore,
  { publicId }: FunctionArgs<typeof api.lists.bot.setDefaultList>
) {
  const list = store.getQuery(visibleLists, {})?.find((entry) => entry.publicId === publicId);
  if (list) store.setQuery(defaultList, {}, { publicId, name: list.name });
}

export function setActiveGrouping(
  store: OptimisticLocalStore,
  { listPublicId, propertyId }: FunctionArgs<typeof api.lists.preferences.setActiveGroupingProperty>
) {
  store.setQuery(activeGrouping, { listPublicId }, propertyId);
}
