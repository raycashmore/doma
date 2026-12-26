import { ClerkLoaded, ClerkLoading, ClerkProvider, SignedIn, SignedOut } from '@clerk/clerk-react';
import { SignInScreen } from './SignInScreen';
import type { ReactNode } from 'react';

type AuthGateProps = {
  publishableKey: string;
  /** Shown until Clerk has loaded, including when it cannot be reached. */
  loading: ReactNode;
  children: ReactNode;
};

export function AuthGate({ publishableKey, loading, children }: AuthGateProps) {
  return (
    <ClerkProvider publishableKey={publishableKey}>
      <ClerkLoading>{loading}</ClerkLoading>
      <ClerkLoaded>
        <SignedIn>{children}</SignedIn>
        <SignedOut>
          <SignInScreen />
        </SignedOut>
      </ClerkLoaded>
    </ClerkProvider>
  );
}
