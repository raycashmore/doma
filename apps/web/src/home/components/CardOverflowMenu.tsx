import { Archive, MoreHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function CardOverflowMenu({ label, onArchive }: { label: string; onArchive: () => void }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const archiveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) archiveRef.current?.focus();
  }, [open]);

  function close() {
    triggerRef.current?.focus();
    setOpen(false);
  }

  return (
    <div
      className="home-card-overflow"
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="home-card-overflow-trigger"
        aria-label={`More actions for ${label}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
      >
        <MoreHorizontal size={19} aria-hidden="true" />
      </button>
      {open ? (
        <div className="home-card-overflow-menu" role="menu">
          <button
            ref={archiveRef}
            type="button"
            role="menuitem"
            onClick={() => {
              // The menu goes away, so the dialog that opens next must return focus to its trigger.
              close();
              onArchive();
            }}
          >
            <Archive size={16} aria-hidden="true" /> Archive
          </button>
        </div>
      ) : null}
    </div>
  );
}
