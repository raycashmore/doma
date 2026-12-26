import { X } from 'lucide-react';
import { useState } from 'react';

import { useSaveAction } from '../useSaveAction';
import { DialogActions } from './DialogActions';
import type { PasteEntry } from '../pasteParser';
import { CardDialog } from '@/components/CardDialog';

type PastePreviewDialogProps = {
  initialEntries: Array<PasteEntry>;
  onAdd: (titles: Array<string>) => Promise<void>;
  onDismiss: () => void;
};

export function PastePreviewDialog({ initialEntries, onAdd, onDismiss }: PastePreviewDialogProps) {
  const [entries, setEntries] = useState(initialEntries);
  const { error, isPending, run } = useSaveAction();
  const titles = entries.filter((entry) => entry.kind === 'item').map((entry) => entry.text);

  async function add() {
    if (await run(() => onAdd(titles), 'Unable to add items.')) onDismiss();
  }

  return (
    <CardDialog title="Add pasted items" onDismiss={onDismiss}>
      <p className="mt-1 text-sm text-warm-text-secondary">Review the items below before adding them to the list.</p>
      <ul className="mt-4 flex max-h-[46vh] flex-col gap-1.5 overflow-y-auto">
        {entries.map((entry, index) =>
          entry.kind === 'item' ? (
            <li
              key={index}
              className="flex items-center justify-between gap-2 rounded-2xl border border-warm-border bg-warm-bg px-3 py-2 text-sm"
            >
              <span className="min-w-0 break-words">{entry.text}</span>
              <button
                type="button"
                aria-label={`Remove ${entry.text}`}
                className="shrink-0 text-warm-text-tertiary hover:text-warm-accent"
                onClick={() => setEntries(entries.toSpliced(index, 1))}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          ) : (
            <li key={index} className="flex items-center gap-2 px-3 py-1.5 text-xs text-warm-text-tertiary">
              <span className="font-semibold uppercase tracking-wide">{entry.text}</span>
              <span className="rounded-full bg-warm-section-mortgage px-2 py-0.5 text-[10px] font-semibold">
                heading · skipped
              </span>
            </li>
          )
        )}
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <DialogActions
          error={error}
          submitLabel={isPending ? 'Adding…' : `Add ${titles.length} ${titles.length === 1 ? 'item' : 'items'}`}
          isSubmitDisabled={isPending || titles.length === 0}
          onCancel={onDismiss}
        />
      </form>
    </CardDialog>
  );
}
