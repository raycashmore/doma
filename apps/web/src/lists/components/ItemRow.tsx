import clsx from 'clsx';
import { Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import type { VisibleListItem } from '../types';

type ItemRowProps = {
  item: VisibleListItem;
  valueSummary: string;
  isOpen: boolean;
  /** The drag handle, or a spacer that keeps titles aligned in rows that do not move. */
  handle: ReactNode;
  onToggleComplete: () => void;
  onOpen: () => void;
  onDelete: () => Promise<boolean>;
};

export function ItemRow({ item, valueSummary, isOpen, handle, onToggleComplete, onOpen, onDelete }: ItemRowProps) {
  const isCompleted = item.completedAt !== undefined;
  const [isDeleting, setIsDeleting] = useState(false);

  async function remove() {
    setIsDeleting(true);
    await onDelete();
    setIsDeleting(false);
  }

  return (
    <div
      className={clsx(
        'group flex w-full min-w-0 items-center gap-[var(--doma-space-list-item-content-gap)] p-2 transition-colors',
        isOpen ? 'bg-warm-section-spend/50' : 'hover:bg-warm-section-mortgage'
      )}
    >
      {handle}
      <button
        type="button"
        aria-label={isCompleted ? `Mark ${item.title} active` : `Mark ${item.title} complete`}
        className={clsx(
          // The padding outside the box makes it easier to tap without moving anything.
          'relative flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 after:absolute after:-inset-2.5',
          isCompleted
            ? 'border-warm-accent bg-warm-accent text-warm-text-on-dark'
            : 'border-warm-section-income bg-warm-bg-card'
        )}
        onClick={onToggleComplete}
      >
        {isCompleted ? <Check size={12} aria-hidden="true" /> : null}
      </button>
      <button
        type="button"
        aria-label={`Open details for ${item.title}`}
        className={clsx(
          'min-h-7 min-w-0 flex-1 truncate text-left text-sm',
          isCompleted
            ? 'text-warm-text-secondary line-through'
            : 'font-semibold text-[var(--doma-color-content-primary)]'
        )}
        onClick={onOpen}
      >
        {item.title}
      </button>
      {valueSummary ? (
        <span className="hidden min-w-0 max-w-[35%] shrink truncate text-xs text-warm-text-secondary min-[700px]:inline">
          {valueSummary}
        </span>
      ) : null}
      {/* Touch screens cannot show it on hover, and an unseen delete button is easy to hit. Item details has one. */}
      <button
        type="button"
        aria-label={`Delete ${item.title}`}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-warm-accent opacity-0 transition-opacity hover:bg-warm-section-spend focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:hidden"
        disabled={isDeleting}
        onClick={() => void remove()}
      >
        <Trash2 size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
