import { useState } from 'react';

import { AddPropertyForm } from './AddPropertyForm';
import { PropertyEditForm } from './PropertyEditForm';
import { PropertyRow } from './PropertyRow';
import type { ListStore } from '../store/listStore';
import type { useSaveAction } from '../useSaveAction';
import type { VisibleListProperty } from '../types';
import { SortableList } from '@/components/SortableList';

type PropertiesSettingsProps = {
  store: ListStore;
  listPublicId: string;
  properties: Array<VisibleListProperty>;
  run: ReturnType<typeof useSaveAction>['run'];
};

export function PropertiesSettings({ store, listPublicId, properties, run }: PropertiesSettingsProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  async function save(propertyId: string, changes: { name: string; options?: VisibleListProperty['options'] }) {
    const saved = await run(() => store.updateProperty({ propertyId, ...changes }), 'Unable to save property.');
    if (saved) setEditingId((current) => (current === propertyId ? null : current));
  }

  return (
    <section aria-label="Properties" className="border-b border-warm-border py-5">
      <div className="mb-1 flex items-baseline justify-between">
        <h4 className="text-sm font-semibold">Properties</h4>
        {isAdding ? null : (
          <button
            type="button"
            className="text-xs font-semibold text-warm-accent hover:text-warm-text-primary"
            onClick={() => setIsAdding(true)}
          >
            Add property
          </button>
        )}
      </div>
      {properties.length ? (
        <SortableList
          label="Properties"
          className="divide-y divide-warm-border border-y border-warm-border"
          items={properties}
          getId={(property) => property._id}
          getName={(property) => property.name}
          onMove={(propertyId, targetIndex) =>
            void run(() => store.reorderProperty({ propertyId, targetIndex }), 'Unable to save the new property order.')
          }
          renderItem={(property) =>
            property._id === editingId ? (
              <PropertyEditForm
                property={property}
                onSave={(changes) => void save(property._id, changes)}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <PropertyRow
                property={property}
                onEdit={() => setEditingId(property._id)}
                onRemove={() =>
                  run(() => store.removeProperty({ propertyId: property._id }), 'Unable to remove property.')
                }
              />
            )
          }
        />
      ) : (
        <p className="text-sm text-warm-text-secondary">
          No properties yet. Add one to shape what details each item can hold.
        </p>
      )}
      {isAdding ? (
        <AddPropertyForm
          onCreate={(input) =>
            run(() => store.createProperty({ listPublicId, ...input }), 'Unable to create property.')
          }
          onCancel={() => setIsAdding(false)}
        />
      ) : null}
    </section>
  );
}
