import { createFileRoute, redirect } from '@tanstack/react-router';

// Lists is the only area here so far. Home takes this address when it moves in.
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/lists', replace: true });
  }
});
