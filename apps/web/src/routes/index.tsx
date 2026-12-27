import { createFileRoute } from '@tanstack/react-router';

import { LoadError } from '@/components/LoadError';
import { StartupPlaceholder } from '@/components/StartupPlaceholder';
import { HomeScreen } from '@/home/components/HomeScreen';

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Noticeboard | Doma' }] }),
  component: HomeScreen,
  pendingComponent: () => <StartupPlaceholder message="Loading noticeboard…" />,
  errorComponent: ({ reset }) => <LoadError title="Household noticeboard is unavailable" reset={reset} />
});
