import { Link } from '@tanstack/react-router';
import { CalendarDays, Plus, Settings } from 'lucide-react';
import type { RefObject } from 'react';

type BoardActionsProps = {
  /** "Today" until the board has loaded. */
  date: string;
  addNoteRef: RefObject<HTMLButtonElement | null>;
  onAddNote: () => void;
};

export function BoardActions({ date, addNoteRef, onAddNote }: BoardActionsProps) {
  return (
    <>
      <span className="mr-1 hidden items-center gap-2 text-[13px] font-bold text-warm-text-on-dark md:inline-flex">
        <CalendarDays size={16} aria-hidden="true" /> {date}
      </span>
      <button
        ref={addNoteRef}
        type="button"
        onClick={onAddNote}
        className="inline-flex size-10 items-center justify-center gap-2 rounded-full bg-warm-accent font-semibold text-warm-text-on-dark md:w-auto md:px-4"
      >
        <Plus size={17} aria-hidden="true" />
        <span className="sr-only md:not-sr-only">Add note</span>
      </button>
      <Link
        to="/settings/notifications"
        aria-label="Notification settings"
        className="grid size-10 place-items-center rounded-full bg-warm-bg-dark-muted text-warm-text-on-dark md:hidden"
      >
        <Settings size={19} aria-hidden="true" />
      </Link>
    </>
  );
}
