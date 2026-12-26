import { FixtureListsScreen } from './FixtureListsScreen';
import { LiveListsScreen } from './LiveListsScreen';
import { RUNTIME } from '@/config/runtime';

export function ListsScreen({ publicId }: { publicId: string | null }) {
  return RUNTIME.mode === 'fixture' ? (
    <FixtureListsScreen publicId={publicId} />
  ) : (
    <LiveListsScreen publicId={publicId} />
  );
}
