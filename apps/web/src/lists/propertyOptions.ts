import type { VisibleListProperty } from './types';

export type PropertyOption = NonNullable<VisibleListProperty['options']>[number];

export const PROPERTY_TYPE_LABELS = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  select: 'Select',
  checkbox: 'Checkbox'
} satisfies Record<VisibleListProperty['type'], string>;

function unusedOptionId(usedIds: ReadonlySet<string>) {
  let number = usedIds.size + 1;
  while (usedIds.has(`option_${number}`)) number += 1;
  return `option_${number}`;
}

/** Reads the options typed for a new select property, such as "High, Medium, Low". */
export function parsePropertyOptions(input: string): Array<PropertyOption> {
  const labels = input
    .split(',')
    .map((label) => label.trim())
    .filter(Boolean);
  const usedIds = new Set<string>();

  return labels.map((label) => {
    const slug = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    // Labels such as "C" and "C++" share a slug, and the backend rejects a repeated id.
    const id = slug && !usedIds.has(slug) ? slug : unusedOptionId(usedIds);
    usedIds.add(id);
    return { id, label };
  });
}

/** Adds an empty option with an id no other option uses, so saved values keep pointing at their own option. */
export function addPropertyOption(options: Array<PropertyOption>): Array<PropertyOption> {
  const usedIds = new Set(options.map((option) => option.id));
  return [...options, { id: unusedOptionId(usedIds), label: '' }];
}
