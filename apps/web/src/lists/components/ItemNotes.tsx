import { useTextDraft } from '../useTextDraft';

type ItemNotesProps = {
  itemId: string;
  notes: string;
  onSave: (notes: string) => Promise<boolean>;
};

export function ItemNotes({ itemId, notes, onSave }: ItemNotesProps) {
  const { text, setText, commit } = useTextDraft(`${itemId}:notes`, notes, onSave);

  return (
    <label className="block rounded-[16px] border border-warm-border bg-warm-bg-card p-4">
      <span className="text-[12px] font-bold">Notes</span>
      <textarea
        value={text}
        rows={3}
        placeholder="Add a note for this item"
        className="mt-2 w-full resize-none bg-transparent text-base leading-relaxed text-warm-text-secondary outline-none md:text-sm"
        onChange={(event) => setText(event.target.value)}
        onBlur={() => void commit()}
      />
    </label>
  );
}
