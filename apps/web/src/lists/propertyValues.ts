import type { ListItemPropertyValueInput } from '@repo/convex/lists/transitions';

import type { VisibleListItem, VisibleListItemPropertyValue, VisibleListProperty } from './types';

export function findPropertyValue(item: VisibleListItem, propertyId: string) {
  return item.propertyValues.find((value) => value.listPropertyId === propertyId) ?? null;
}

export function describePropertyValue(property: VisibleListProperty, value: VisibleListItemPropertyValue) {
  switch (property.type) {
    case 'text':
      return value.textValue ?? '';
    case 'number':
      return value.numberValue === undefined ? '' : `${value.numberValue}`;
    case 'date':
      return value.dateValue === undefined ? '' : new Date(value.dateValue).toLocaleDateString();
    case 'checkbox':
      return value.checkboxValue ? 'Checked' : 'Unchecked';
    case 'select':
      return property.options?.find((option) => option.id === value.selectOptionId)?.label ?? '';
  }
}

/** One line for an item's row, in property order. */
export function summarizeItemValues(item: VisibleListItem, properties: Array<VisibleListProperty>) {
  return properties
    .map((property) => {
      const value = findPropertyValue(item, property._id);
      return value ? describePropertyValue(property, value) : '';
    })
    .filter(Boolean)
    .join(' · ');
}

function dateInputValue(timestamp: number) {
  const date = new Date(timestamp);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The stored value as the text a form control holds. A checkbox uses 'true' and 'false'. */
export function toDraft(property: VisibleListProperty, value: VisibleListItemPropertyValue | null) {
  switch (property.type) {
    case 'text':
      return value?.textValue ?? '';
    case 'number':
      return value?.numberValue === undefined ? '' : `${value.numberValue}`;
    case 'date':
      return value?.dateValue === undefined ? '' : dateInputValue(value.dateValue);
    case 'select':
      return value?.selectOptionId ?? property.options?.[0]?.id ?? '';
    case 'checkbox':
      return `${value?.checkboxValue ?? false}`;
  }
}

/** The value to save, or null while the draft is empty or not valid for the property. */
export function fromDraft(property: VisibleListProperty, draft: string): ListItemPropertyValueInput | null {
  const text = draft.trim();
  if (!text) return null;

  switch (property.type) {
    case 'text':
      return { type: 'text', text };
    case 'number': {
      const number = Number(text);
      return Number.isFinite(number) ? { type: 'number', number } : null;
    }
    case 'date': {
      // Midday keeps the chosen day in every household timezone.
      const date = new Date(`${text}T12:00:00`).valueOf();
      return Number.isNaN(date) ? null : { type: 'date', date };
    }
    case 'select':
      return { type: 'select', optionId: text };
    case 'checkbox':
      return { type: 'checkbox', checked: text === 'true' };
  }
}
