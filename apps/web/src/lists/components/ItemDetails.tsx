import { Check, Trash2 } from 'lucide-react';

import { findPropertyValue } from '../propertyValues';
import { useSaveAction } from '../useSaveAction';
import { ItemNotes } from './ItemNotes';
import { ItemTitle } from './ItemTitle';
import { PropertyValue } from './PropertyValue';
import type { ListStore } from '../store/listStore';
import type { VisibleListItem, VisibleListProperty } from '../types';

type ItemDetailsProps = {
  store: ListStore;
  item: VisibleListItem;
  properties: Array<VisibleListProperty>;
  onToggleComplete: () => void;
  onDelete: () => void;
};

export function ItemDetails({ store, item, properties, onToggleComplete, onDelete }: ItemDetailsProps) {
  const { error, run } = useSaveAction();
  const itemId = item._id;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ItemTitle
        title={item.title}
        onSave={(title) => run(() => store.renameItem({ itemId, title }), 'Unable to rename item.')}
      />
      {error ? (
        <p role="alert" className="text-sm text-warm-accent">
          {error}
        </p>
      ) : null}
      <ItemNotes
        notes={item.notes ?? ''}
        onSave={(notes) => run(() => store.setItemNotes({ itemId, notes }), 'Unable to save notes.')}
      />
      <div>
        {properties.map((property) => (
          <PropertyValue
            key={property._id}
            property={property}
            value={findPropertyValue(item, property._id)}
            onSave={(value) =>
              run(() => store.setPropertyValue({ itemId, propertyId: property._id, value }), 'Unable to save value.')
            }
            onClear={() =>
              run(() => store.clearPropertyValue({ itemId, propertyId: property._id }), 'Unable to clear value.')
            }
          />
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-2">
        <button
          type="button"
          className="flex items-center justify-center gap-2 rounded-full bg-warm-text-primary px-4 py-3 text-sm font-bold text-warm-text-on-dark"
          onClick={onToggleComplete}
        >
          <Check size={15} aria-hidden="true" />
          {item.completedAt === undefined ? 'Complete' : 'Reopen'}
        </button>
        <button
          type="button"
          className="flex items-center justify-center gap-2 rounded-full border border-warm-border px-4 py-2 text-sm font-semibold text-warm-accent"
          onClick={onDelete}
        >
          <Trash2 size={15} aria-hidden="true" />
          Delete item
        </button>
      </div>
    </div>
  );
}
