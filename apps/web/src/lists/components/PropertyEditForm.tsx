import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import { fieldClassName } from '../fieldClassName';
import { addPropertyOption } from '../propertyOptions';
import type { PropertyOption } from '../propertyOptions';
import type { VisibleListProperty } from '../types';

type PropertyEditFormProps = {
  property: VisibleListProperty;
  onSave: (changes: { name: string; options?: Array<PropertyOption> }) => void;
  onCancel: () => void;
};

export function PropertyEditForm({ property, onSave, onCancel }: PropertyEditFormProps) {
  const [name, setName] = useState(property.name);
  const [options, setOptions] = useState(property.options ?? []);
  const isSelect = property.type === 'select';
  const canSave = name.trim() && (!isSelect || (options.length && options.every((option) => option.label.trim())));

  return (
    <form
      className="flex flex-col gap-2 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(isSelect ? { name, options } : { name });
      }}
    >
      <input
        autoFocus
        aria-label="Property name"
        value={name}
        className={fieldClassName}
        onChange={(event) => setName(event.target.value)}
      />
      {isSelect ? (
        <fieldset className="mt-1 flex flex-col gap-2 border-l-2 border-warm-border pl-3">
          <legend className="px-1 text-xs font-semibold text-warm-text-secondary">Options</legend>
          {options.map((option) => (
            <div key={option.id} className="flex items-center gap-2">
              <input
                aria-label={`Option ${option.label || 'new option'}`}
                value={option.label}
                className={fieldClassName}
                onChange={(event) =>
                  setOptions(
                    options.map((entry) => (entry.id === option.id ? { ...entry, label: event.target.value } : entry))
                  )
                }
              />
              <button
                type="button"
                aria-label={`Remove ${option.label || 'option'}`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-warm-accent hover:bg-warm-section-spend disabled:opacity-40"
                disabled={options.length === 1}
                onClick={() => setOptions(options.filter((entry) => entry.id !== option.id))}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
          <p className="text-xs leading-5 text-warm-text-secondary">
            Removing an option clears it from any assigned items.
          </p>
          <button
            type="button"
            className="self-start rounded-full border border-warm-border px-3 py-1.5 text-xs font-medium text-warm-text-secondary hover:bg-warm-bg-card"
            onClick={() => setOptions(addPropertyOption(options))}
          >
            Add option
          </button>
        </fieldset>
      ) : null}
      <div className="flex gap-2 text-xs">
        <button
          type="button"
          className="flex-1 rounded-full border border-warm-border px-3 py-2 font-medium text-warm-text-secondary"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="flex-1 rounded-full bg-warm-text-primary px-3 py-2 font-bold text-warm-text-on-dark disabled:opacity-60"
          disabled={!canSave}
        >
          Save
        </button>
      </div>
    </form>
  );
}
