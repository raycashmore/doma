import { useState } from 'react';

import { fieldClassName } from '../fieldClassName';
import type { VisibleListProperty } from '../types';

type CategorisationSettingsProps = {
  selectProperties: Array<VisibleListProperty>;
  configured: VisibleListProperty | undefined;
  onSave: (input: { propertyId: string; instruction: string }) => void;
  onTurnOff: (propertyId: string) => void;
};

export function CategorisationSettings({
  selectProperties,
  configured,
  onSave,
  onTurnOff
}: CategorisationSettingsProps) {
  const [propertyId, setPropertyId] = useState(configured?._id ?? '');
  const [instruction, setInstruction] = useState(configured?.categorisationInstruction ?? '');

  return (
    <form
      className="border-b border-warm-border py-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ propertyId, instruction });
      }}
    >
      <p className="text-sm font-semibold">AI categorisation</p>
      <p className="mt-1 text-xs leading-5 text-warm-text-secondary">
        Choose one select property and tell AI how to use its existing options.
      </p>
      <select
        aria-label="AI categorisation property"
        value={propertyId}
        className={`mt-3 ${fieldClassName}`}
        onChange={(event) => setPropertyId(event.target.value)}
      >
        <option value="" disabled>
          Select property
        </option>
        {selectProperties.map((property) => (
          <option key={property._id} value={property._id}>
            {property.name}
          </option>
        ))}
      </select>
      <input
        aria-label="AI categorisation instruction"
        value={instruction}
        maxLength={500}
        placeholder="Place groceries into the correct store section"
        className={`mt-2 ${fieldClassName}`}
        onChange={(event) => setInstruction(event.target.value)}
      />
      <button
        type="submit"
        className="mt-2 w-full rounded-full bg-warm-text-primary px-4 py-2 text-sm font-bold text-warm-text-on-dark disabled:opacity-60"
        disabled={!propertyId || !instruction.trim()}
      >
        Save AI categorisation
      </button>
      {configured ? (
        <button
          type="button"
          className="mt-2 w-full rounded-full border border-warm-border px-4 py-2 text-sm font-semibold text-warm-text-secondary"
          onClick={() => onTurnOff(configured._id)}
        >
          Turn off AI categorisation
        </button>
      ) : null}
    </form>
  );
}
