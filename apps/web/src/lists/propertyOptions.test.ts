import { describe, expect, it } from 'vitest';

import { addPropertyOption, parsePropertyOptions } from './propertyOptions';

describe('parsePropertyOptions', () => {
  it('reads trimmed labels and gives each a readable id', () => {
    expect(parsePropertyOptions(' High, Not urgent ,, ')).toEqual([
      { id: 'high', label: 'High' },
      { id: 'not_urgent', label: 'Not urgent' }
    ]);
  });

  it('gives every option its own id when labels look alike or have no plain letters', () => {
    const options = parsePropertyOptions('C, C++, option 3, 🥦, 🍎');
    expect(options.map((option) => option.label)).toEqual(['C', 'C++', 'option 3', '🥦', '🍎']);
    expect(new Set(options.map((option) => option.id)).size).toBe(5);
  });
});

describe('addPropertyOption', () => {
  it('does not reuse the id of an option that remains', () => {
    const options = [{ id: 'option_2', label: 'Low' }];
    expect(addPropertyOption(options)[1]?.id).toBe('option_3');
  });
});
