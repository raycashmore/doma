import { createFileRoute, useParams } from '@tanstack/react-router';

import { LoadError } from '@/components/LoadError';
import { StartupPlaceholder } from '@/components/StartupPlaceholder';
import { ListsScreen } from '@/lists/components/ListsScreen';

// The layout renders the screen itself, so the sidebar and its state survive moving between lists.
// The child routes only say which list is open.
export const Route = createFileRoute('/lists')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Lists | Doma' }] }),
  component: ListsRoute,
  pendingComponent: () => <StartupPlaceholder message="Loading lists…" />,
  errorComponent: ({ reset }) => <LoadError title="Unable to load lists right now" reset={reset} />
});

function ListsRoute() {
  const publicId = useParams({ strict: false, select: (params) => params.publicId });
  return <ListsScreen publicId={publicId ?? null} />;
}
