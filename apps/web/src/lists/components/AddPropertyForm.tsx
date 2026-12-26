import { useState } from 'react';

import { fieldClassName } from '../fieldClassName';
import { PROPERTY_TYPE_LABELS, parsePropertyOptions } from '../propertyOptions';
import type { PropertyOption } from '../propertyOptions';
import type { VisibleListProperty } from '../types';

type PropertyType = VisibleListProperty['type'];

type AddPropertyFormProps = {
  onCreate: (input: { name: string; type: PropertyType; options?: Array<PropertyOption> }) => Promise<boolean>;
  onCancel: () => void;
};

export function AddPropertyForm({ onCreate, onCancel }: AddPropertyFormProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<PropertyType>('text');
  const [optionsText, setOptionsText] = useState('');
  const options = type === 'select' ? parsePropertyOptions(optionsText) : undefined;

  async function create() {
    if (!(await onCreate({ name, type, options }))) return;
    setName('');
    setType('text');
    setOptionsText('');
  }

  return (
    <form
      aria-label="Add property"
      className="mt-5 flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void create();
      }}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Add property</p>
        <button
          type="button"
          className="text-xs font-medium text-warm-text-secondary hover:text-warm-text-primary"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
      <input
        autoFocus
        aria-label="New property name"
        value={name}
        placeholder="Priority"
        className={fieldClassName}
        onChange={(event) => setName(event.target.value)}
      />
      <select
        aria-label="Property type"
        value={type}
        className={fieldClassName}
        onChange={(event) => setType(event.target.value as PropertyType)}
      >
        {Object.entries(PROPERTY_TYPE_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {options ? (
        <input
          aria-label="Options, separated by commas"
          value={optionsText}
          placeholder="High, Medium, Low"
          className={fieldClassName}
          onChange={(event) => setOptionsText(event.target.value)}
        />
      ) : null}
      <button
        type="submit"
        className="rounded-full bg-warm-text-primary px-4 py-2 text-sm font-bold text-warm-text-on-dark disabled:opacity-60"
        disabled={!name.trim() || options?.length === 0}
      >
        Add property
      </button>
    </form>
  );
}
