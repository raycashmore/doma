import { useConvexAuth } from 'convex/react';
import type { ReactNode } from 'react';

import { MessagePanel } from '@/components/MessagePanel';
import { SignOutButton } from '@/integrations/auth/SignOutButton';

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
      <p className="mb-4">Doma couldn&apos;t confirm your sign-in. Sign out, then sign in again.</p>
      <SignOutButton className="inline-flex items-center gap-2 font-semibold text-warm-accent underline" />
    </MessagePanel>
  );
}
