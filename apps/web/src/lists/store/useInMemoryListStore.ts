import { useSyncExternalStore } from 'react';

import type { InMemoryListStore } from './inMemoryListStore';
import type { ListStore } from './listStore';

export function useInMemoryListStore(store: InMemoryListStore, publicId: string | null): ListStore {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);

  return {
    ...store,
    lists: snapshot.lists,
    selected: publicId ? (snapshot.itemsByPublicId[publicId] ?? null) : undefined,
    defaultList: snapshot.defaultList,
    activeGroupingPropertyId: publicId ? (snapshot.groupingByPublicId[publicId] ?? null) : null
  };
}
