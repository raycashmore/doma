import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/meals/')({
  beforeLoad: () => {
    throw redirect({ to: '/meals/week', replace: true });
  }
});
