import { Link } from '@tanstack/react-router';

import { MessagePanel } from './MessagePanel';

export function NotFound() {
  return (
    <MessagePanel title="Page not found">
      <p>There is nothing at this address.</p>
      <Link to="/" className="mt-4 inline-block font-semibold text-warm-accent underline">
        Go to Noticeboard
      </Link>
    </MessagePanel>
  );
}
