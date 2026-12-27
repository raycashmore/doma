import { createFileRoute } from '@tanstack/react-router';

import { BudgetScreen } from '@/budget/components/BudgetScreen';
import { LoadError } from '@/components/LoadError';
import { StartupPlaceholder } from '@/components/StartupPlaceholder';

export const Route = createFileRoute('/budget')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Budget | Doma' }] }),
  component: BudgetScreen,
  pendingComponent: () => <StartupPlaceholder message="Loading budget…" />,
  errorComponent: ({ reset }) => <LoadError title="Unable to load the budget right now" reset={reset} />
});
