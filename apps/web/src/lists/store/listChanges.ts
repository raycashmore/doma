import { markActive, markCompleted, reorderByIndex } from '@repo/convex/lists/transitions';

import type { ListVisibility } from './listStore';

// The changes shown before the backend confirms them, shared with the sample-data store. They mirror
// the backend's placement rules and are generic so Convex rows keep their own types.

type Item = { _id: string; sortOrder: number; completedAt?: number; updatedAt: number };
type ItemLists<TItem> = { activeItems: Array<TItem>; completedItems: Array<TItem> };

export function withItemCompleted<TItem extends Item, TList extends ItemLists<TItem>>(
  list: TList & ItemLists<TItem>,
  itemId: string,
  now: number
): TList {
  const item = list.activeItems.find((entry) => entry._id === itemId);
  if (!item) return list;
  return {
    ...list,
    activeItems: list.activeItems.filter((entry) => entry !== item),
    completedItems: [markCompleted(item, now), ...list.completedItems]
  };
}

export function withItemReopened<TItem extends Item, TList extends ItemLists<TItem>>(
  list: TList & ItemLists<TItem>,
  itemId: string,
  now: number
): TList {
  const item = list.completedItems.find((entry) => entry._id === itemId);
  if (!item) return list;
  return {
    ...list,
    activeItems: [...list.activeItems, markActive(item, list.activeItems, now)],
    completedItems: list.completedItems.filter((entry) => entry !== item)
  };
}

/** Moves a list among the lists that share its tab. The other tab keeps its order. */
export function moveListWithinTab<TList extends { publicId: string; visibility: ListVisibility }>(
  lists: Array<TList>,
  { publicId, visibility, targetIndex }: { publicId: string; visibility: ListVisibility; targetIndex: number }
): Array<TList> {
  const tab = lists
    .filter((list) => list.visibility === visibility)
    .map((list, index) => ({ _id: list.publicId, sortOrder: index, list }));
  const otherTab = lists.filter((list) => list.visibility !== visibility);
  return [...otherTab, ...reorderByIndex(tab, publicId, targetIndex).map((entry) => entry.list)];
}
