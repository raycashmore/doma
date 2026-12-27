import clsx from 'clsx';
import { GripVertical } from 'lucide-react';
import { use } from 'react';

import { SortableHandleContext } from './sortableHandleContext';

/** The part of a `SortableList` row that moves it. The rest of the row still scrolls and opens. */
export function DragHandle({ className }: { className: string }) {
  const handle = use(SortableHandleContext);
  if (!handle) throw new Error('DragHandle must be inside a SortableList row');

  return (
    <button
      type="button"
      ref={handle.setActivatorNodeRef}
      {...handle.attributes}
      {...handle.listeners}
      aria-label={`Drag to reorder ${handle.name}`}
      className={clsx(
        'flex shrink-0 touch-none items-center justify-center text-warm-text-secondary not-disabled:cursor-grab active:cursor-grabbing',
        className
      )}
    >
      <GripVertical size={16} aria-hidden="true" />
    </button>
  );
}
