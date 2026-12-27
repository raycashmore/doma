import clsx from 'clsx';

import { ListActionsMenu } from './ListActionsMenu';
import { ListLink } from './ListLink';
import type { VisibleList } from '../types';
import { DragHandle } from '@/components/DragHandle';

type ListCardProps = {
  list: VisibleList;
  isOpen: boolean;
  onRename: () => void;
  onDelete: () => void;
};

export function ListCard({ list, isOpen, onRename, onDelete }: ListCardProps) {
  return (
    <div
      className={clsx(
        'flex items-center rounded-2xl border transition-colors',
        isOpen
          ? 'border-warm-accent bg-warm-section-spend'
          : 'border-warm-border bg-warm-bg-card hover:bg-warm-section-mortgage'
      )}
    >
      <DragHandle className="ml-1 h-11 w-7" />
      <ListLink list={list} isOpen={isOpen} className="py-[14px] pl-1" />
      <ListActionsMenu name={list.name} onRename={onRename} onDelete={onDelete} />
    </div>
  );
}
