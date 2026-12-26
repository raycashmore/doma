import { useSaveAction } from '../useSaveAction';
import type { ReactNode } from 'react';
import type { ListPickerProps } from '../listPicker';
import type { VisibleList } from '../types';
import { SortableList } from '@/components/SortableList';

type ListsNavProps = Pick<ListPickerProps, 'lists' | 'openPublicId' | 'tab' | 'onReorder'> & {
  className: string;
  renderList: (list: VisibleList, isOpen: boolean) => ReactNode;
};

/** The lists in one tab, in the person's own order. */
export function ListsNav({ lists, openPublicId, tab, onReorder, className, renderList }: ListsNavProps) {
  const { error, run } = useSaveAction();
  const listsInTab = lists.filter((list) => list.visibility === tab);

  return (
    <>
      {listsInTab.length ? (
        <SortableList
          label="Lists"
          className={className}
          items={listsInTab}
          getId={(list) => list.publicId}
          getName={(list) => list.name}
          onMove={(publicId, targetIndex) =>
            void run(() => onReorder({ publicId, targetIndex }), 'Unable to save the new list order.')
          }
          renderItem={(list) => renderList(list, list.publicId === openPublicId)}
        />
      ) : (
        <p className="text-sm text-warm-text-secondary">No {tab} lists yet.</p>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-warm-accent">
          {error}
        </p>
      ) : null}
    </>
  );
}
