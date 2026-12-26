import { useConvexListStore } from '../store/useConvexListStore';
import { ListsView } from './ListsView';

export function LiveListsScreen({ publicId }: { publicId: string | null }) {
  return <ListsView store={useConvexListStore(publicId)} publicId={publicId} />;
}
