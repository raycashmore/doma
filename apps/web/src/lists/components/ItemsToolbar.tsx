import { Sparkles, Trash2 } from 'lucide-react';

import type { useAutoCategorise } from '../useAutoCategorise';
import type { VisibleListProperty } from '../types';

type ItemsToolbarProps = {
  activeCount: number;
  hasCompletedItems: boolean;
  properties: Array<VisibleListProperty>;
  groupedByPropertyId: string | null;
  categorisation: ReturnType<typeof useAutoCategorise>;
  onGroupBy: (propertyId: string | null) => void;
  onClearCompleted: () => void;
};

export function ItemsToolbar({
  activeCount,
  hasCompletedItems,
  properties,
  groupedByPropertyId,
  categorisation,
  onGroupBy,
  onClearCompleted
}: ItemsToolbarProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-2">
      <div className="flex min-w-0 items-center gap-2 pl-2">
        <h3 className="text-sm font-bold">Items</h3>
        <span className="rounded-full bg-warm-section-mortgage px-2.5 py-0.5 text-[11px] font-semibold text-warm-text-secondary">
          {activeCount}
          <span className="sr-only"> active</span>
        </span>
      </div>
      <div className="flex items-center gap-2">
        {categorisation.property ? (
          <button
            type="button"
            aria-label={`Auto categorise ${categorisation.unassignedCount} unassigned items`}
            className="flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-warm-accent bg-warm-section-spend text-xs font-semibold text-warm-accent disabled:opacity-40 sm:h-8 sm:w-36 sm:rounded-full sm:bg-transparent"
            disabled={categorisation.isPending || categorisation.unassignedCount === 0}
            onClick={() => void categorisation.start()}
          >
            <Sparkles size={16} aria-hidden="true" />
            <span className="hidden whitespace-nowrap sm:inline">
              {categorisation.isPending ? 'Categorising…' : 'Auto categorise'}
            </span>
          </button>
        ) : null}
        <label className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-warm-section-mortgage px-2 text-xs font-semibold text-warm-text-secondary sm:h-8 sm:rounded-full">
          <span className="hidden text-[11px] min-[420px]:inline">Group</span>
          <select
            aria-label="Group active items by"
            value={groupedByPropertyId ?? ''}
            className="max-w-36 bg-transparent font-semibold text-warm-text-primary"
            onChange={(event) => onGroupBy(event.target.value || null)}
          >
            <option value="">Manual order</option>
            {properties.map((property) => (
              <option key={property._id} value={property._id}>
                {property.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-label="Clear completed items"
          title="Clear completed"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-warm-text-tertiary hover:text-warm-accent disabled:opacity-40 sm:h-8 sm:w-8 sm:rounded-full"
          disabled={!hasCompletedItems}
          onClick={onClearCompleted}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
