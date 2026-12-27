import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { PROPERTY_TYPE_LABELS } from '../propertyOptions';
import type { VisibleListProperty } from '../types';
import { DragHandle } from '@/components/DragHandle';

type PropertyRowProps = {
  property: VisibleListProperty;
  onEdit: () => void;
  onRemove: () => Promise<boolean>;
};

export function PropertyRow({ property, onEdit, onRemove }: PropertyRowProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  async function remove() {
    if (isRemoving) return;
    setIsRemoving(true);
    await onRemove();
    setIsRemoving(false);
  }

  return (
    <div className="py-3">
      <div className="flex items-center gap-2">
        <DragHandle className="-my-2 h-11 w-6" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{property.name}</p>
          <p className="text-xs text-warm-text-secondary">{PROPERTY_TYPE_LABELS[property.type]}</p>
        </div>
        <button
          type="button"
          aria-label={`Edit ${property.name}`}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-warm-border text-warm-text-secondary hover:text-warm-text-primary"
          onClick={onEdit}
        >
          <Pencil size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Remove ${property.name}`}
          className="flex h-8 w-8 items-center justify-center rounded-full text-warm-accent hover:bg-warm-section-spend"
          onClick={() => setIsConfirming(true)}
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>
      {isConfirming ? (
        <div className="mt-3 rounded-xl border border-warm-border bg-warm-bg p-3">
          <p className="text-sm text-warm-text-secondary">Removing this property clears its values from every item.</p>
          <div className="mt-2 flex gap-2 text-xs">
            <button
              type="button"
              className="flex-1 rounded-full border border-warm-border px-3 py-2 font-medium text-warm-text-secondary"
              onClick={() => setIsConfirming(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="flex-1 rounded-full bg-warm-accent px-3 py-2 font-bold text-warm-text-on-dark aria-disabled:opacity-60"
              aria-disabled={isRemoving}
              onClick={() => void remove()}
            >
              Confirm remove
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
