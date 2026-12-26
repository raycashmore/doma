import clsx from 'clsx';
import { useState } from 'react';

import { useSaveAction } from '../useSaveAction';
import { DetailsPanel } from './DetailsPanel';
import { ItemComposer } from './ItemComposer';
import { ItemDetails } from './ItemDetails';
import { ItemsSection } from './ItemsSection';
import { ListHeader } from './ListHeader';
import { ListSettings } from './ListSettings';
import type { ListStore } from '../store/listStore';
import type { VisibleListItem, VisibleListItemsResult } from '../types';

type ListWorkspaceProps = {
  store: ListStore;
  data: VisibleListItemsResult;
  onOpenSwitcher: () => void;
  onDeleteList: () => void;
};

type Panel = { kind: 'closed' } | { kind: 'settings' } | { kind: 'item'; itemId: string };

/** One open list. Its parent remounts it for each list, so panels and drafts never carry over. */
export function ListWorkspace({ store, data, onOpenSwitcher, onDeleteList }: ListWorkspaceProps) {
  const [panel, setPanel] = useState<Panel>({ kind: 'closed' });
  const { error, run } = useSaveAction();
  const { list, properties, activeItems, completedItems } = data;

  const openItem =
    panel.kind === 'item' ? [...activeItems, ...completedItems].find((item) => item._id === panel.itemId) : undefined;
  // An item deleted elsewhere closes its own details.
  const isPanelOpen = panel.kind === 'settings' || openItem !== undefined;

  function toggleComplete(item: VisibleListItem) {
    const save = item.completedAt === undefined ? store.completeItem : store.uncompleteItem;
    void run(() => save({ itemId: item._id }), `Unable to update ${item.title}.`);
  }

  function deleteItem(item: VisibleListItem) {
    void run(() => store.deleteItem({ itemId: item._id }), `Unable to delete ${item.title}.`);
  }

  function closePanel() {
    setPanel({ kind: 'closed' });
  }

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <ListHeader
        list={list}
        isSettingsOpen={panel.kind === 'settings'}
        onOpenSwitcher={onOpenSwitcher}
        onToggleSettings={() => setPanel(panel.kind === 'settings' ? { kind: 'closed' } : { kind: 'settings' })}
      />

      {error ? (
        <p role="alert" className="text-sm text-warm-accent">
          {error}
        </p>
      ) : null}

      <div
        className={clsx(
          'grid gap-4 md:min-h-0 md:flex-1 md:grid-rows-[minmax(0,1fr)]',
          isPanelOpen && 'min-[900px]:grid-cols-[minmax(0,1fr)_300px]'
        )}
      >
        <div className="flex min-w-0 flex-col gap-4 md:min-h-0">
          <ItemComposer listPublicId={list.publicId} createItem={store.createItem} createItems={store.createItems} />
          <ItemsSection
            store={store}
            data={data}
            run={run}
            openItemId={openItem?._id ?? null}
            onOpenItem={(item) => setPanel({ kind: 'item', itemId: item._id })}
            onToggleComplete={toggleComplete}
            onDeleteItem={deleteItem}
          />
        </div>

        {panel.kind === 'settings' ? (
          <DetailsPanel label="List settings" onDismiss={closePanel}>
            <ListSettings store={store} data={data} onDeleteList={onDeleteList} />
          </DetailsPanel>
        ) : null}
        {openItem ? (
          <DetailsPanel label="Item details" onDismiss={closePanel}>
            <ItemDetails
              key={openItem._id}
              store={store}
              item={openItem}
              properties={properties}
              onToggleComplete={() => toggleComplete(openItem)}
              onDelete={() => {
                closePanel();
                deleteItem(openItem);
              }}
            />
          </DetailsPanel>
        ) : null}
      </div>
    </div>
  );
}
