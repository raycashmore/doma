import { useTextDraft } from '../useTextDraft';
import { UnsavedText } from './UnsavedText';

type ItemTitleProps = {
  itemId: string;
  title: string;
  onSave: (title: string) => Promise<boolean>;
};

export function ItemTitle({ itemId, title, onSave }: ItemTitleProps) {
  const { text, isUnsaved, setText, reset, commit } = useTextDraft(`${itemId}:title`, title, (next) =>
    onSave(next.trim())
  );

  function saveOrRestore() {
    if (text.trim()) void commit();
    else reset();
  }

  return (
    <div className="group/field relative rounded-[18px] bg-warm-section-spend p-4">
      <input
        value={text}
        aria-label="Item title"
        enterKeyHint="done"
        className="w-full bg-transparent font-warm-display text-lg leading-tight outline-none"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        onBlur={saveOrRestore}
      />
      {isUnsaved ? <UnsavedText label="title" onSave={saveOrRestore} /> : null}
    </div>
  );
}
