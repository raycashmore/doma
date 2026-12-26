import { useState } from 'react';

import { TextDraftsContext } from '../textDraftsContext';
import { useListRouting } from '../useListRouting';
import { useSaveAction } from '../useSaveAction';
import { ListDialog } from './ListDialog';
import { ListSwitcher } from './ListSwitcher';
import { ListUnavailable } from './ListUnavailable';
import { ListWorkspace } from './ListWorkspace';
import { ListsSidebar } from './ListsSidebar';
import { NoLists } from './NoLists';
import { WorkspacePlaceholder } from './WorkspacePlaceholder';
import type { ListStore, ListVisibility } from '../store/listStore';
import type { TextDrafts } from '../textDraftsContext';
import type { ListDialogState } from './ListDialog';
import { StartupPlaceholder } from '@/components/StartupPlaceholder';

type ListsViewProps = {
  store: ListStore;
  /** The list in the address, or null at /lists. */
  publicId: string | null;
};

export function ListsView({ store, publicId }: ListsViewProps) {
  const { lists, selected } = store;
  const [chosenTab, setChosenTab] = useState<{ publicId: string | null; tab: ListVisibility } | null>(null);
  const [dialog, setDialog] = useState<ListDialogState | null>(null);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(new Set());
  const drafts = useState<TextDrafts>({});
  const openList = selected?.list ?? lists?.find((list) => list.publicId === publicId);
  const saves = useSaveAction(openList?.name);
  const [savesPublicId, setSavesPublicId] = useState(publicId);
  useListRouting(store, publicId);

  // Opening another list drops the last one's error. A save still running can report its own later.
  if (savesPublicId !== publicId) {
    setSavesPublicId(publicId);
    saves.clearError();
  }

  if (!lists) return <StartupPlaceholder message="Loading lists…" />;

  // Opening a list shows its own tab. A tab picked by hand lasts until another list is opened.
  const tab = chosenTab?.publicId === publicId ? chosenTab.tab : (openList?.visibility ?? 'personal');

  const picker = {
    lists,
    openPublicId: publicId,
    tab,
    onTabChange: (next: ListVisibility) => setChosenTab({ publicId, tab: next }),
    onReorder: store.reorderList,
    onCreate: () => setDialog({ kind: 'create', visibility: tab })
  };

  function toggleGroup(key: string) {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function renderWorkspace() {
    if (!publicId) return lists?.length ? <WorkspacePlaceholder /> : <NoLists onCreate={picker.onCreate} />;
    if (selected === undefined) return <WorkspacePlaceholder />;
    if (selected === null) return <ListUnavailable onChooseList={() => setIsSwitcherOpen(true)} />;
    return (
      <ListWorkspace
        key={publicId}
        store={store}
        data={selected}
        saves={saves}
        collapsedGroups={collapsedGroups}
        onToggleGroup={toggleGroup}
        onOpenSwitcher={() => setIsSwitcherOpen(true)}
        onDeleteList={() => setDialog({ kind: 'delete', list: selected.list })}
      />
    );
  }

  return (
    <div className="flex min-h-full flex-col gap-4 text-warm-text-primary md:h-full md:min-h-0 min-[1100px]:flex-row">
      <ListsSidebar
        {...picker}
        onRename={(list) => setDialog({ kind: 'rename', list })}
        onDelete={(list) => setDialog({ kind: 'delete', list })}
      />

      <section
        aria-label={selected?.list.name ?? 'List'}
        className="min-w-0 flex-1 rounded-[28px] border border-warm-border bg-warm-bg-card p-3 shadow-[0_18px_44px_rgb(20_17_12_/_10%)] md:flex md:min-h-0 md:flex-col md:p-5"
      >
        <TextDraftsContext value={drafts}>{renderWorkspace()}</TextDraftsContext>
      </section>

      {isSwitcherOpen ? (
        <ListSwitcher
          {...picker}
          onCreate={() => {
            setIsSwitcherOpen(false);
            picker.onCreate();
          }}
          onDismiss={() => setIsSwitcherOpen(false)}
        />
      ) : null}
      {dialog ? (
        <ListDialog store={store} state={dialog} openPublicId={publicId} onDismiss={() => setDialog(null)} />
      ) : null}
    </div>
  );
}
