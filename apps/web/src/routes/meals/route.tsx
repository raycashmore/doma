import { createFileRoute } from '@tanstack/react-router';

import { LoadError } from '@/components/LoadError';
import { StartupPlaceholder } from '@/components/StartupPlaceholder';

export const Route = createFileRoute('/meals')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Meals | Doma' }] }),
  pendingComponent: () => <StartupPlaceholder message="Loading meals…" />,
  errorComponent: ({ reset }) => <LoadError title="Unable to load meals right now" reset={reset} />
});
