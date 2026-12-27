import { Pencil, X } from 'lucide-react';
import { useState } from 'react';

import { describePropertyValue } from '../propertyValues';
import { PropertyValueEditor } from './PropertyValueEditor';
import type { ListItemPropertyValueInput } from '@repo/convex/lists/transitions';
import type { VisibleListItemPropertyValue, VisibleListProperty } from '../types';

type PropertyValueProps = {
  property: VisibleListProperty;
  value: VisibleListItemPropertyValue | null;
  onSave: (value: ListItemPropertyValueInput) => Promise<boolean>;
  onClear: () => Promise<boolean>;
};

export function PropertyValue({ property, value, onSave, onClear }: PropertyValueProps) {
  const [isEditing, setIsEditing] = useState(false);

  async function closeAfter(action: Promise<boolean>) {
    if (await action) setIsEditing(false);
  }

  function renderValue() {
    if (!value) {
      return (
        <button
          type="button"
          aria-label={`Edit ${property.name}`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-warm-text-tertiary hover:text-warm-text-primary"
          onClick={() => setIsEditing(true)}
        >
          <Pencil size={14} aria-hidden="true" />
        </button>
      );
    }
    return (
      <div className="flex min-w-0 items-center gap-1">
        <button
          type="button"
          className="min-w-0 whitespace-pre-wrap break-words text-right text-sm font-semibold"
          onClick={() => setIsEditing(true)}
        >
          <span className="sr-only">Edit {property.name}: </span>
          {describePropertyValue(property, value)}
        </button>
        <button
          type="button"
          aria-label={`Clear ${property.name}`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-warm-text-tertiary hover:text-warm-text-primary"
          onClick={() => void onClear()}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="border-b border-warm-border/60 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-warm-text-secondary">{property.name}</p>
        {isEditing ? null : renderValue()}
      </div>
      {isEditing ? (
        <PropertyValueEditor
          property={property}
          value={value}
          onSave={(next) => void closeAfter(onSave(next))}
          onClear={() => void closeAfter(onClear())}
          onCancel={() => setIsEditing(false)}
        />
      ) : null}
    </div>
  );
}
