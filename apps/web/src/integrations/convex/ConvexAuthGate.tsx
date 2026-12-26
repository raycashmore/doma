import { useConvexAuth } from 'convex/react';
import type { ReactNode } from 'react';

import { MessagePanel } from '@/components/MessagePanel';

type ConvexAuthGateProps = {
  loading: ReactNode;
  children: ReactNode;
};

/** Household queries reject a caller without a Convex token, so the page waits until Convex accepts one. */
export function ConvexAuthGate({ loading, children }: ConvexAuthGateProps) {
  const { isLoading, isAuthenticated } = useConvexAuth();

  if (isAuthenticated) return <>{children}</>;
  if (isLoading) return <>{loading}</>;
  return (
    <MessagePanel title="Unable to open your data" role="alert">
      <p>Doma couldn&apos;t confirm your sign-in. Sign out from the Home settings page, then sign in again.</p>
    </MessagePanel>
  );
}
