import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  useParams
} from '@tanstack/react-router';
import { render } from '@testing-library/react';

import type { ListStore } from '@/lists/store/listStore';
import { ListsView } from '@/lists/components/ListsView';
import { previewItemsByListPublicId, previewVisibleLists } from '@/lists/fixtures';
import { InMemoryListStore } from '@/lists/store/inMemoryListStore';
import { useInMemoryListStore } from '@/lists/store/useInMemoryListStore';

export function createSampleStore() {
  return new InMemoryListStore(previewVisibleLists, previewItemsByListPublicId);
}

type RenderListsOptions = {
  path?: string;
  store?: InMemoryListStore;
  /** Stands in for backend states the sample data never has, such as loading. */
  overrides?: Partial<ListStore>;
};

/** Renders the Lists screen at an address. Spy on the store's commands to make a save fail or wait. */
export function renderLists({
  path = '/lists/l/weekly-shop/weekly-shop',
  store = createSampleStore(),
  overrides
}: RenderListsOptions = {}) {
  function Screen() {
    const publicId = useParams({ strict: false, select: (params) => params.publicId }) ?? null;
    return <ListsView store={{ ...useInMemoryListStore(store, publicId), ...overrides }} publicId={publicId} />;
  }

  const root = createRootRoute();
  const lists = createRoute({ getParentRoute: () => root, path: '/lists', component: Screen });
  const index = createRoute({ getParentRoute: () => lists, path: '/' });
  const list = createRoute({ getParentRoute: () => lists, path: '/l/$publicId/{-$slug}' });
  const router = createRouter({
    routeTree: root.addChildren([lists.addChildren([index, list])]),
    history: createMemoryHistory({ initialEntries: [path] })
  });

  render(<RouterProvider router={router as never} />);
  return { store, router };
}
