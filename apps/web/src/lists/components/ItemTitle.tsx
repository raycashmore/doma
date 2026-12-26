import { useTextDraft } from '../useTextDraft';

type ItemTitleProps = {
  itemId: string;
  title: string;
  onSave: (title: string) => Promise<boolean>;
};

export function ItemTitle({ itemId, title, onSave }: ItemTitleProps) {
  const { text, setText, reset, commit } = useTextDraft(`${itemId}:title`, title, (next) => onSave(next.trim()));

  return (
    <div className="rounded-[18px] bg-warm-section-spend p-4">
      <input
        value={text}
        aria-label="Item title"
        enterKeyHint="done"
        className="w-full bg-transparent font-warm-display text-lg leading-tight outline-none"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        onBlur={() => {
          if (text.trim()) void commit();
          else reset();
        }}
      />
    </div>
  );
}
