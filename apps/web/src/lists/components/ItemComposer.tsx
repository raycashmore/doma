import { Plus } from 'lucide-react';
import { useState } from 'react';

import { parsePastedItems, submittedTitles } from '../pasteParser';
import { PastePreviewDialog } from './PastePreviewDialog';
import type { PasteEntry } from '../pasteParser';
import type { ListCommands } from '../store/listStore';
import type { SaveAction } from '../useSaveAction';

type ItemComposerProps = Pick<ListCommands, 'createItems'> & {
  listPublicId: string;
  run: SaveAction['run'];
};

export function ItemComposer({ listPublicId, createItems, run }: ItemComposerProps) {
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState<Array<string>>([]);
  const [pasted, setPasted] = useState<Array<PasteEntry> | null>(null);

  // The field clears at once, so the next item can be typed while this one saves.
  async function addDraft() {
    const titles = submittedTitles(draft);
    if (!titles.length) return;
    const submitted = draft.trim();
    const names = titles.join(', ');
    setDraft('');
    setSaving((current) => [...current, names]);
    const saved = await run(() => createItems({ listPublicId, titles }), `Unable to add ${names}. Try again.`);
    setSaving((current) => current.toSpliced(current.indexOf(names), 1));
    if (!saved) setDraft((current) => current || submitted);
  }

  return (
    <div>
      <form
        className="flex min-w-0 items-center gap-3 rounded-2xl border border-warm-border bg-warm-bg p-3 md:px-4"
        onSubmit={(event) => {
          event.preventDefault();
          void addDraft();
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
