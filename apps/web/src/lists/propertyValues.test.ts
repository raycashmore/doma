import { describe, expect, it } from 'vitest';

import { fromDraft, toDraft } from './propertyValues';
import type { VisibleListItemPropertyValue, VisibleListProperty } from './types';

function property(type: VisibleListProperty['type'], options?: VisibleListProperty['options']): VisibleListProperty {
  return { _id: 'property', listId: 'list', name: 'Property', type, sortOrder: 0, options };
}

function value(fields: Partial<VisibleListItemPropertyValue>): VisibleListItemPropertyValue {
  return { _id: 'value', listItemId: 'item', listPropertyId: 'property', ...fields };
}

describe('property value drafts', () => {
  it('keeps the chosen calendar day through save and edit', () => {
    const saved = fromDraft(property('date'), '2026-03-29');
    if (saved?.type !== 'date') throw new Error('Expected a date');
    expect(toDraft(property('date'), value({ dateValue: saved.date }))).toBe('2026-03-29');
  });

  it('starts a new select value on the first option', () => {
    expect(toDraft(property('select', [{ id: 'high', label: 'High' }]), null)).toBe('high');
  });

  it('saves zero and an unchecked box as real values', () => {
    expect(fromDraft(property('number'), '0')).toEqual({ type: 'number', number: 0 });
    expect(fromDraft(property('checkbox'), 'false')).toEqual({ type: 'checkbox', checked: false });
  });

  it('has nothing to save while the draft is empty or not a number', () => {
    expect(fromDraft(property('text'), '   ')).toBeNull();
    expect(fromDraft(property('number'), 'lots')).toBeNull();
    expect(fromDraft(property('date'), '')).toBeNull();
  });
});
