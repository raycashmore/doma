import { Plus } from 'lucide-react';
import { useState } from 'react';

import { parsePastedItems } from '../pasteParser';
import { useSaveAction } from '../useSaveAction';
import { PastePreviewDialog } from './PastePreviewDialog';
import type { PasteEntry } from '../pasteParser';
import type { ListCommands } from '../store/listStore';

type ItemComposerProps = Pick<ListCommands, 'createItem' | 'createItems'> & { listPublicId: string };

export function ItemComposer({ listPublicId, createItem, createItems }: ItemComposerProps) {
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState<Array<string>>([]);
  const [pasted, setPasted] = useState<Array<PasteEntry> | null>(null);
  const { error, run } = useSaveAction();

  // The field clears at once, so the next item can be typed while this one saves.
  async function addItem(title: string) {
    setDraft('');
    setSaving((titles) => [...titles, title]);
    const saved = await run(() => createItem({ listPublicId, title }), `Unable to add ${title}. Try again.`);
    setSaving((titles) => titles.toSpliced(titles.indexOf(title), 1));
    if (!saved) setDraft((current) => current || title);
  }

  return (
    <div>
      <form
        className="flex min-w-0 items-center gap-3 rounded-2xl border border-warm-border bg-warm-bg p-3 md:px-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.trim()) void addItem(draft.trim());
        }}
      >
        <Plus size={18} aria-hidden="true" className="shrink-0 text-warm-accent" />
        <input
          value={draft}
          aria-label="Add an item"
          placeholder="Add an item or paste a list..."
          enterKeyHint="done"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-warm-text-tertiary md:text-sm"
          onChange={(event) => setDraft(event.target.value)}
          onPaste={(event) => {
            const parsed = parsePastedItems(event.clipboardData.getData('text'));
            if (parsed.items.length < 2) return;
            event.preventDefault();
            setPasted(parsed.entries);
          }}
        />
        <button
          type="submit"
          className="rounded-full bg-warm-text-primary px-4 py-1.5 text-sm font-semibold text-warm-text-on-dark disabled:opacity-60"
          disabled={!draft.trim()}
        >
          Add
        </button>
      </form>
      {saving.length ? (
        <p
          role="status"
          className="mt-2 px-4 text-sm text-warm-text-secondary animate-in fade-in fill-mode-backwards delay-1000"
        >
          Adding {saving.join(', ')}…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 px-4 text-sm text-warm-accent">
          {error}
        </p>
      ) : null}
      {pasted ? (
        <PastePreviewDialog
          initialEntries={pasted}
          onAdd={(titles) => createItems({ listPublicId, titles })}
          onDismiss={() => setPasted(null)}
        />
      ) : null}
    </div>
  );
}
