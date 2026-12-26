import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import clsx from 'clsx';
import { SortableHandleContext } from './sortableHandleContext';
import type { ReactNode } from 'react';

export function SortableRow({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={clsx('relative min-w-0', isDragging && 'z-10 rounded-2xl bg-warm-bg-card shadow-lg')}
    >
      <SortableHandleContext value={{ name, attributes, listeners, setActivatorNodeRef }}>
        {children}
      </SortableHandleContext>
    </li>
  );
}
