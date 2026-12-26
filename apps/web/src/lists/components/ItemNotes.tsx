import { useTextDraft } from '../useTextDraft';
import { UnsavedText } from './UnsavedText';

type ItemNotesProps = {
  itemId: string;
  notes: string;
  onSave: (notes: string) => Promise<boolean>;
};

export function ItemNotes({ itemId, notes, onSave }: ItemNotesProps) {
  const { text, isUnsaved, setText, commit } = useTextDraft(`${itemId}:notes`, notes, onSave);

  return (
    <div className="group/field relative rounded-[16px] border border-warm-border bg-warm-bg-card p-4">
      <label className="block">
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
      {isUnsaved ? <UnsavedText label="notes" onSave={() => void commit()} /> : null}
    </div>
  );
}
