import { Ellipsis } from 'lucide-react';
import { useRef, useState } from 'react';

type ListActionsMenuProps = {
  name: string;
  onRename: () => void;
  onDelete: () => void;
};

export function ListActionsMenu({ name, onRename, onDelete }: ListActionsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  function choose(action: () => void) {
    setIsOpen(false);
    // The dialog this opens returns focus to whatever has it now.
    toggleRef.current?.focus();
    action();
  }

  return (
    <div
      className="shrink-0 pr-2"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isOpen) return;
        setIsOpen(false);
        toggleRef.current?.focus();
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        aria-label={`List actions for ${name}`}
        aria-expanded={isOpen}
        className="flex h-9 w-9 items-center justify-center rounded-full text-warm-text-secondary hover:text-warm-text-primary"
        onClick={() => setIsOpen((open) => !open)}
      >
        <Ellipsis size={16} aria-hidden="true" />
      </button>
      {isOpen ? (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close list actions menu"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-3 top-12 z-20 w-36 rounded-2xl border border-warm-border bg-warm-bg-card p-2 text-sm shadow-[0_20px_40px_rgba(61,46,34,0.16)]">
            <button
              type="button"
              className="flex w-full rounded-xl px-3 py-2 text-left hover:bg-warm-bg"
              onClick={() => choose(onRename)}
            >
              Rename
            </button>
            <button
              type="button"
              className="flex w-full rounded-xl px-3 py-2 text-left text-warm-accent hover:bg-warm-bg"
              onClick={() => choose(onDelete)}
            >
              Delete
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
