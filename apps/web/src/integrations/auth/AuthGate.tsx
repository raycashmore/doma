import { ClerkFailed, ClerkLoaded, ClerkLoading, ClerkProvider, SignedIn, SignedOut } from '@clerk/clerk-react';
import { SignInScreen } from './SignInScreen';
import { SignInUnavailable } from './SignInUnavailable';
import type { ReactNode } from 'react';

type AuthGateProps = {
  publishableKey: string;
  loading: ReactNode;
  children: ReactNode;
};

export function AuthGate({ publishableKey, loading, children }: AuthGateProps) {
  return (
    <ClerkProvider publishableKey={publishableKey}>
      <ClerkLoading>{loading}</ClerkLoading>
      <ClerkFailed>
        <SignInUnavailable />
      </ClerkFailed>
      <ClerkLoaded>
        <SignedIn>{children}</SignedIn>
        <SignedOut>
          <SignInScreen />
        </SignedOut>
      </ClerkLoaded>
    </ClerkProvider>
  );
}
