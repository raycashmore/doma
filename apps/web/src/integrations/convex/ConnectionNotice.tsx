import { useConvexConnectionState } from 'convex/react';

/** Fades in after a few seconds, so a normal connection or a brief drop shows nothing. */
export function ConnectionNotice() {
  const { isWebSocketConnected } = useConvexConnectionState();
  if (isWebSocketConnected) return null;

  return (
    <p
      role="status"
      className="mb-3 rounded-2xl border border-warm-border bg-warm-bg-card px-4 py-2 text-sm text-warm-text-primary animate-in fade-in fill-mode-backwards delay-3000"
    >
      Offline. Keep this page open and your changes will save when you reconnect.
    </p>
  );
}
