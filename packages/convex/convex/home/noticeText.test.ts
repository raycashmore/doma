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
    ['prices and arithmetic stars', '2 * 3 nights, $5*', '2 * 3 nights, $5*'],
    // Kept in step with `sharedCases` in apps/ios/DomaTests/NoticeTextTests.swift.
    ['bold around a bare address', '**My pick: https://example.com/a**', 'My pick: example.com'],
    ['a link with parentheses', '[Wiki](https://en.wikipedia.org/wiki/Foo_(bar))', 'Wiki'],
    ['a bare address with parentheses', 'See https://en.wikipedia.org/wiki/Foo_(bar) now', 'See en.wikipedia.org now'],
    ['an image', '![Photo](https://example.com/p.jpg)', 'Photo'],
    ['underscore italics', '_until 2 Jan_', 'until 2 Jan'],
    ['escaped stars', '\\*not italic\\*', '*not italic*'],
    ['a link with a title', '[Stay A](https://example.com/a "Title")', 'Stay A'],
    ['underscores in an address', 'https://example.com/_next/a_b', 'example.com'],
    ['an address with an accent', 'https://example.com/café', 'example.com'],
    ['a link named like an address', '[HTTP Hotel deals](https://example.com/x)', 'HTTP Hotel deals'],
    ['inline HTML', 'Say <b>hi</b>', 'Say <b>hi</b>']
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
