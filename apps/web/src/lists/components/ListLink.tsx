import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import { Users } from 'lucide-react';

import type { VisibleList } from '../types';

type ListLinkProps = {
  list: VisibleList;
  isOpen: boolean;
  className: string;
  onOpen?: () => void;
};

export function ListLink({ list, isOpen, className, onOpen }: ListLinkProps) {
  return (
    <Link
      to="/lists/l/$publicId/{-$slug}"
      params={{ publicId: list.publicId, slug: list.slug }}
      resetScroll={false}
      draggable={false}
      aria-label={`Open ${list.name} list`}
      aria-current={isOpen ? 'page' : undefined}
      className={clsx('min-w-0 flex-1 rounded-2xl', className)}
      onClick={onOpen}
    >
      <span
        className={clsx(
          'block truncate text-sm',
          isOpen ? 'font-bold text-warm-text-primary' : 'font-semibold text-warm-text-secondary'
        )}
      >
        {list.name}
      </span>
      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-warm-text-secondary">
        {list.visibility === 'shared' ? <Users size={12} aria-hidden="true" className="text-warm-accent" /> : null}
        {list.visibility === 'shared' ? 'Shared list' : 'Personal list'}
      </span>
    </Link>
  );
}
