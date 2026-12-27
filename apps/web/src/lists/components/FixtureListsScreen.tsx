import { previewItemsByListPublicId, previewVisibleLists } from '../fixtures';
import { InMemoryListStore } from '../store/inMemoryListStore';
import { useInMemoryListStore } from '../store/useInMemoryListStore';
import { ListsView } from './ListsView';

const store = new InMemoryListStore(previewVisibleLists, previewItemsByListPublicId);

export function FixtureListsScreen({ publicId }: { publicId: string | null }) {
  return <ListsView store={useInMemoryListStore(store, publicId)} publicId={publicId} />;
}
