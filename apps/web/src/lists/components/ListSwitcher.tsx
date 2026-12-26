import clsx from 'clsx';
import { Plus, X } from 'lucide-react';

import { ListLink } from './ListLink';
import { ListsNav } from './ListsNav';
import { VisibilityTabs } from './VisibilityTabs';
import type { ListPickerProps } from '../listPicker';
import { Dialog } from '@/components/Dialog';
import { DragHandle } from '@/components/DragHandle';

type ListSwitcherProps = ListPickerProps & { onDismiss: () => void };

/** The list picker on narrow screens, where there is no sidebar. */
export function ListSwitcher({ tab, onTabChange, onCreate, onDismiss, ...picker }: ListSwitcherProps) {
  return (
    <Dialog
      label="My lists"
      onDismiss={onDismiss}
      className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[28px] border border-warm-border bg-warm-bg-card p-0 text-warm-text-primary shadow-[0_-12px_40px_rgba(61,46,34,0.18)] backdrop:bg-[#2D2D2D99] motion-safe:animate-in motion-safe:slide-in-from-bottom motion-safe:duration-300"
    >
      <div className="flex max-h-[80vh] min-h-[48vh] flex-col p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mb-3 flex shrink-0 items-center justify-between">
          <h2 className="font-warm-display text-base font-semibold">My Lists</h2>
          <button
            type="button"
            aria-label="Close list switcher"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-warm-bg-dark text-warm-text-on-dark"
            onClick={onDismiss}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <VisibilityTabs label="Show lists" value={tab} onChange={onTabChange} />
        <div className="mt-3 min-h-[180px] flex-1 overflow-y-auto pr-1">
          <ListsNav
            {...picker}
            tab={tab}
            className="flex flex-col gap-1.5"
            renderList={(list, isOpen) => (
              <div
                className={clsx(
                  'flex items-center rounded-2xl border',
                  isOpen ? 'border-warm-accent bg-warm-section-spend' : 'border-warm-border bg-warm-bg-card'
                )}
              >
                <DragHandle className="ml-1 h-11 w-8" />
                <ListLink list={list} isOpen={isOpen} className="py-3 pl-1 pr-3" onOpen={onDismiss} />
              </div>
            )}
          />
        </div>
        <button
          type="button"
          className="mt-3 flex w-full shrink-0 items-center justify-center gap-2 rounded-full border border-warm-border px-4 py-2 text-sm font-semibold text-warm-text-secondary"
          onClick={onCreate}
        >
          <Plus size={16} aria-hidden="true" /> New list
        </button>
      </div>
    </Dialog>
  );
}
