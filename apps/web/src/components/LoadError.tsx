import { MessagePanel } from './MessagePanel';

export function LoadError({ title, reset }: { title: string; reset: () => void }) {
  return (
    <MessagePanel title={title} role="alert">
      <button type="button" className="font-semibold text-warm-accent underline" onClick={reset}>
        Try again
      </button>
    </MessagePanel>
  );
}
