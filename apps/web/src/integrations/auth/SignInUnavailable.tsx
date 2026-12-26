import { AppShell } from '@/components/AppShell';
import { MessagePanel } from '@/components/MessagePanel';

export function SignInUnavailable() {
  return (
    <AppShell>
      <MessagePanel title="Unable to reach sign-in" role="alert">
        <p>Check your connection, then try again.</p>
        <button
          type="button"
          className="mt-3 font-semibold text-warm-accent underline"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      </MessagePanel>
    </AppShell>
  );
}
