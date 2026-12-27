import { useState } from 'react';

import { fromDraft, toDraft } from '../propertyValues';
import { PropertyValueInput } from './PropertyValueInput';
import type { ListItemPropertyValueInput } from '@repo/convex/lists/transitions';
import type { VisibleListItemPropertyValue, VisibleListProperty } from '../types';

type PropertyValueEditorProps = {
  property: VisibleListProperty;
  value: VisibleListItemPropertyValue | null;
  onSave: (value: ListItemPropertyValueInput) => void;
  onClear: () => void;
  onCancel: () => void;
};

export function PropertyValueEditor({ property, value, onSave, onClear, onCancel }: PropertyValueEditorProps) {
  const [draft, setDraft] = useState(() => toDraft(property, value));
  const next = fromDraft(property, draft);

  return (
    <form
      className="mt-3 flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (next) onSave(next);
      }}
    >
      <PropertyValueInput property={property} draft={draft} onChange={setDraft} />
      <div className="flex gap-2 text-xs">
        <button
          type="button"
          className="flex-1 rounded-full border border-warm-border px-3 py-2 font-medium text-warm-text-secondary"
          onClick={onCancel}
        >
          Cancel
        </button>
        {value ? (
          <button
            type="button"
            className="rounded-full border border-warm-border px-3 py-2 font-semibold text-warm-accent"
            onClick={onClear}
          >
            Clear
          </button>
        ) : null}
        <button
          type="submit"
          className="flex-1 rounded-full bg-warm-text-primary px-3 py-2 font-bold text-warm-text-on-dark disabled:opacity-60"
          disabled={!next}
        >
          Save
        </button>
      </div>
    </form>
  );
}
