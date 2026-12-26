import { slugifyListName } from '@repo/convex/lists/model';

import type { VisibleListProperty } from './types';

export type PropertyOption = NonNullable<VisibleListProperty['options']>[number];

export const PROPERTY_TYPE_LABELS = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  select: 'Select',
  checkbox: 'Checkbox'
} satisfies Record<VisibleListProperty['type'], string>;

/** Reads the options typed for a new select property, such as "High, Medium, Low". */
export function parsePropertyOptions(input: string): Array<PropertyOption> {
  return input
    .split(',')
    .map((label) => label.trim())
    .filter(Boolean)
    .map((label, index) => ({ id: slugifyListName(label).replace(/-/g, '_') || `option_${index + 1}`, label }));
}

/** Adds an empty option with an id no other option uses, so saved values keep pointing at their own option. */
export function addPropertyOption(options: Array<PropertyOption>): Array<PropertyOption> {
  const usedIds = new Set(options.map((option) => option.id));
  let number = options.length + 1;
  while (usedIds.has(`option_${number}`)) number += 1;
  return [...options, { id: `option_${number}`, label: '' }];
}
