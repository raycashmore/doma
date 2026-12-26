import { MessagePanel } from '@/components/MessagePanel';

export function ListsLoadError({ reset }: { reset: () => void }) {
  return (
    <MessagePanel title="Unable to load lists right now" role="alert">
      <button type="button" className="font-semibold text-warm-accent underline" onClick={reset}>
        Try again
      </button>
    </MessagePanel>
  );
}
