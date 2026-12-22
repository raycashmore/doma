import { describe, expect, it } from 'vitest';

import { linkSite, plainNoticeText } from './noticeText';

describe('plainNoticeText', () => {
  it.each([
    ['a named link with bold', '**My pick:** [Stay A — $216](https://example.com/rooms/1)', 'My pick: Stay A — $216'],
    ['paragraphs', 'Option one.\n\nOption two.', 'Option one. Option two.'],
    ['a bare web address', 'Book here: https://www.example.com/rooms/123', 'Book here: example.com'],
    ['a bare web address ending a sentence', 'See https://example.com/a.', 'See example.com.'],
    ['a bullet line', 'Fallbacks:\n- Motel ~$190', 'Fallbacks: • Motel ~$190'],
    ['a link that is not a web address', '[Call them](tel:0200000000)', 'Call them'],
    ['italics', 'Free cancellation *until 2 Jan*', 'Free cancellation until 2 Jan'],
    ['HTML and headings', '# Stays\n<b>hi</b>', '# Stays <b>hi</b>'],
    ['a broken link', 'Pick [Stay A](', 'Pick [Stay A]('],
    ['prices and arithmetic stars', '2 * 3 nights, $5*', '2 * 3 nights, $5*']
  ])('flattens %s', (_label, body, expected) => {
    expect(plainNoticeText(body)).toBe(expected);
  });
});

describe('linkSite', () => {
  it('names the site without www', () => {
    expect(linkSite('https://www.example.com.au/rooms/1?x=1')).toBe('example.com.au');
  });

  it('keeps text that is not a web address', () => {
    expect(linkSite('not a url')).toBe('not a url');
  });
});
