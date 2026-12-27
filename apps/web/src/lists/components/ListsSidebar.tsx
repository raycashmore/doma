import { Plus } from 'lucide-react';

import { ListCard } from './ListCard';
import { ListsNav } from './ListsNav';
import { VisibilityTabs } from './VisibilityTabs';
import type { ListPickerProps } from '../listPicker';
import type { VisibleList } from '../types';

type ListsSidebarProps = ListPickerProps & {
  onRename: (list: VisibleList) => void;
  onDelete: (list: VisibleList) => void;
};

export function ListsSidebar({ tab, onTabChange, onCreate, onRename, onDelete, ...picker }: ListsSidebarProps) {
  return (
    <aside
      aria-label="My lists"
      className="hidden flex-col rounded-[28px] border border-warm-border bg-warm-bg-card p-5 shadow-[0_18px_44px_rgb(20_17_12_/_10%)] min-[900px]:flex min-[900px]:max-h-[42vh] min-[900px]:min-h-0 min-[1100px]:h-full min-[1100px]:max-h-none min-[1100px]:w-[300px]"
    >
      <div className="mb-4 flex shrink-0 items-center justify-between">
        <h2 className="font-warm-display text-xl font-semibold">My Lists</h2>
        <button
          type="button"
          aria-label="New list"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-warm-bg-dark text-warm-text-on-dark"
          onClick={onCreate}
        >
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
      <VisibilityTabs label="Show lists" value={tab} onChange={onTabChange} />
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
        <ListsNav
          {...picker}
          tab={tab}
          className="flex flex-col gap-2"
          renderList={(list, isOpen) => (
            <ListCard list={list} isOpen={isOpen} onRename={() => onRename(list)} onDelete={() => onDelete(list)} />
          )}
        />
      </div>
    </aside>
  );
}
