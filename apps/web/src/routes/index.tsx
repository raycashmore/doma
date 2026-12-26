import { createFileRoute, redirect } from '@tanstack/react-router';

// Home takes this address when it moves in.
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/lists', replace: true });
  }
});
