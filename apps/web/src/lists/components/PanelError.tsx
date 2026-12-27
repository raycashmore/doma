/** Stays in view while a panel scrolls, because the control that failed can be far below it. */
export function PanelError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="sticky top-3 z-10 rounded-xl border border-warm-accent bg-warm-bg-card px-3 py-2 text-sm text-warm-accent"
    >
      {message}
    </p>
  );
}
