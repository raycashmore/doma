import { createFileRoute } from '@tanstack/react-router';

import { LoadError } from '@/components/LoadError';
import { StartupPlaceholder } from '@/components/StartupPlaceholder';
import { ScheduleScreen } from '@/schedule/components/ScheduleScreen';

export const Route = createFileRoute('/schedule')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Schedule | Doma' }] }),
  component: ScheduleScreen,
  pendingComponent: () => <StartupPlaceholder message="Loading schedule…" />,
  errorComponent: ({ reset }) => <LoadError title="Unable to load the schedule right now" reset={reset} />
});
