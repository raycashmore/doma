import { useState } from 'react';

import { groupActiveItemsByProperty } from '../grouping';
import { summarizeItemValues } from '../propertyValues';
import { useAutoCategorise } from '../useAutoCategorise';
import { useSaveAction } from '../useSaveAction';
import { CategorisingNotice } from './CategorisingNotice';
import { ItemGroup } from './ItemGroup';
import { ItemRow } from './ItemRow';
import { ItemsToolbar } from './ItemsToolbar';
import type { ListStore } from '../store/listStore';
import type { VisibleListItem, VisibleListItemsResult } from '../types';
import { DragHandle } from '@/components/DragHandle';
import { SortableList } from '@/components/SortableList';

type ItemsSectionProps = {
  store: ListStore;
  data: VisibleListItemsResult;
  openItemId: string | null;
  onOpenItem: (item: VisibleListItem) => void;
  onToggleComplete: (item: VisibleListItem) => void;
  onDeleteItem: (item: VisibleListItem) => void;
};

const rowsClassName = 'flex min-w-0 flex-col divide-y divide-warm-border/60';

export function ItemsSection({
  store,
  data,
  openItemId,
  onOpenItem,
  onToggleComplete,
  onDeleteItem
}: ItemsSectionProps) {
  const { list, properties, activeItems, completedItems } = data;
  const { error, run } = useSaveAction();
  const categorisation = useAutoCategorise(store, data);
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(new Set());

  // A saved grouping can name a property that has since been removed. The list then uses manual order.
  const groupedBy = properties.find((property) => property._id === store.activeGroupingPropertyId);

  function toggleGroup(key: string) {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function renderRow(item: VisibleListItem, isReorderable = false) {
    return (
      <ItemRow
        item={item}
        valueSummary={summarizeItemValues(item, properties)}
        isOpen={item._id === openItemId}
        handle={isReorderable ? <DragHandle className="-my-2 h-11 w-6" /> : <span className="w-6 shrink-0" />}
        onToggleComplete={() => onToggleComplete(item)}
        onOpen={() => onOpenItem(item)}
        onDelete={() => onDeleteItem(item)}
      />
    );
  }

  function renderActiveItems() {
    if (categorisation.isPending) return <CategorisingNotice propertyName={categorisation.property?.name ?? ''} />;
    if (!activeItems.length) {
      return completedItems.length ? null : <p className="mt-4 pl-4 text-sm text-warm-text-secondary">No items yet.</p>;
    }
    if (groupedBy) {
      return (
        <div className="mt-3 flex min-w-0 flex-col divide-y divide-warm-border/60">
          {groupActiveItemsByProperty({ property: groupedBy, items: activeItems }).map((group) => {
            const key = `${groupedBy._id}:${group.key}`;
            return (
              <ItemGroup
                key={key}
                label={group.label}
                count={group.items.length}
                isCollapsed={collapsedGroups.has(key)}
                onToggle={() => toggleGroup(key)}
              >
                <ul className={rowsClassName}>
                  {group.items.map((item) => (
                    <li key={item._id} className="min-w-0">
                      {renderRow(item)}
                    </li>
                  ))}
                </ul>
              </ItemGroup>
            );
          })}
        </div>
      );
    }
    return (
      <SortableList
        label="Active items"
        className={`mt-3 ${rowsClassName}`}
        items={activeItems}
        getId={(item) => item._id}
        getName={(item) => item.title}
        onMove={(itemId, targetIndex) =>
          void run(() => store.reorderItem({ itemId, targetIndex }), 'Unable to save the new item order.')
        }
        renderItem={(item) => renderRow(item, true)}
      />
    );
  }

  const shownError = error ?? categorisation.error;

  return (
    <section
      aria-label="Items"
      className="min-w-0 rounded-[24px] border border-warm-border bg-warm-bg py-2 md:flex md:min-h-0 md:flex-1 md:flex-col"
    >
      <ItemsToolbar
        activeCount={activeItems.length}
        hasCompletedItems={completedItems.length > 0}
        properties={properties}
        groupedByPropertyId={groupedBy?._id ?? null}
        categorisation={categorisation}
        onGroupBy={(propertyId) =>
          void run(
            () => store.setActiveGroupingProperty({ listPublicId: list.publicId, propertyId }),
            'Unable to save the grouping preference.'
          )
        }
        onClearCompleted={() =>
          void run(() => store.clearCompleted({ listPublicId: list.publicId }), 'Unable to clear completed items.')
        }
      />
      {shownError ? (
        <p role="alert" className="mt-2 px-4 text-sm text-warm-accent">
          {shownError}
        </p>
      ) : null}
      <div className="md:min-h-0 md:flex-1 md:overflow-y-auto">
        {renderActiveItems()}
        {completedItems.length ? (
          <ul aria-label="Completed items" className={`mt-1 ${rowsClassName}`}>
            {completedItems.map((item) => (
              <li key={item._id} className="min-w-0">
                {renderRow(item)}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
