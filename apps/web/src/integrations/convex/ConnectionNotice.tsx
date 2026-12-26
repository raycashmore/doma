import { useConvexConnectionState } from 'convex/react';

/** Fades in after a few seconds, so a normal connection or a brief drop shows nothing. Floats, so it never pushes a screen. */
export function ConnectionNotice() {
  const { isWebSocketConnected } = useConvexConnectionState();
  if (isWebSocketConnected) return null;

  return (
    <p
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-20 z-40 mx-auto max-w-md rounded-2xl border border-warm-border bg-warm-bg-card px-4 py-2 text-sm text-warm-text-primary shadow-lg animate-in fade-in fill-mode-backwards delay-3000 md:bottom-6"
    >
      Offline. Keep this page open and your changes will save when you reconnect.
    </p>
  );
}
