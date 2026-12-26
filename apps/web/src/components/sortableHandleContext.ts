import { createContext } from 'react';
import type { useSortable } from '@dnd-kit/sortable';

type SortableHandle = Pick<ReturnType<typeof useSortable>, 'attributes' | 'listeners' | 'setActivatorNodeRef'> & {
  name: string;
};

export const SortableHandleContext = createContext<SortableHandle | null>(null);
