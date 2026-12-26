import { SignIn } from '@clerk/clerk-react';
import { SignInLayout, createClerkSignInAppearance } from '@repo/shell';
import { useLocation } from '@tanstack/react-router';

export function SignInScreen() {
  // Return to the link that was opened, such as a shared list, rather than to the start page.
  const returnTo = useLocation({ select: (location) => `${location.pathname}${location.searchStr}` });

  return (
    <SignInLayout title="Sign in to Doma">
      <div className="relative w-full max-w-[25rem]">
        <img
          className="pointer-events-none absolute left-1/2 top-8 z-10 size-36 -translate-x-1/2"
          src="/icons/icon.svg"
          alt="Doma"
        />
        <SignIn
          appearance={createClerkSignInAppearance()}
          fallbackRedirectUrl={returnTo}
          routing="hash"
          signUpUrl=""
          transferable={false}
          withSignUp={false}
        />
      </div>
    </SignInLayout>
  );
}
