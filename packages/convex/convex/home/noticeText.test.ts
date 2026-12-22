import { describe, expect, it } from 'vitest';

import noticeTextCases from '../../fixtures/noticeTextCases.json';
import { linkSite, plainNoticeText } from './noticeText';

// One line each, so the iOS detail sheet must show the same text: NoticeTextTests reads this file too.
const sharedCases = noticeTextCases as { case: string; body: string; shows: string }[];

describe('plainNoticeText', () => {
  it.each(sharedCases)('flattens $case', ({ body, shows }) => {
    expect(plainNoticeText(body)).toBe(shows);
  });

  it.each([
    ['paragraphs', 'Option one.\n\nOption two.', 'Option one. Option two.'],
    ['a bullet line', 'Fallbacks:\n- Motel ~$190', 'Fallbacks: • Motel ~$190'],
    ['HTML and headings', '# Stays\n<b>hi</b>', '# Stays <b>hi</b>']
  ])('joins lines in %s', (_label, body, expected) => {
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
