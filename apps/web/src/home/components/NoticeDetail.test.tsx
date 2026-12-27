import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SAMPLE_BOARD } from '../sampleBoard';
import { NoticeDetail } from './NoticeDetail';
import type { Board } from '../board';

import { renderInRouter } from '@/test/renderInRouter';

const store = vi.hoisted<{ board: unknown; failed: boolean }>(() => ({ board: undefined, failed: false }));

vi.mock('../useBoardStore', () => ({ useBoardStore: () => store }));

const sample: Board = SAMPLE_BOARD;
const renderNotice = (noticeId = 'preview-permission-form') => renderInRouter(<NoticeDetail noticeId={noticeId} />);

beforeEach(() => Object.assign(store, { board: sample, failed: false }));

describe('NoticeDetail', () => {
  it('shows the notice, its facts and when it is due', async () => {
    store.board = {
      ...sample,
      items: sample.items.map((item) =>
        item.kind === 'sourceNotice' && item.sourceKind === 'forwardedEmail' ? { ...item, dueState: 'overdue' } : item
      )
    };
    await renderNotice();
    expect(screen.getByRole('heading', { name: 'Permission form due' })).toBeTruthy();
    expect(screen.getByText('Overdue · 2026-07-17')).toBeTruthy();
    expect(screen.getByText('Friday')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to noticeboard' }).getAttribute('href')).toBe('/');
  });

  it('says when the notice has gone', async () => {
    await renderNotice('gone');
    expect(screen.getByRole('status').textContent).toBe('This notice is no longer active.');
  });

  it('says when it is still loading', async () => {
    store.board = undefined;
    await renderNotice();
    expect(screen.getByRole('status').textContent).toBe('Loading notice…');
  });

  it('says when it cannot be read', async () => {
    Object.assign(store, { board: undefined, failed: true });
    await renderNotice();
    expect(screen.getByRole('alert').textContent).toBe('Notice details are unavailable right now.');
  });
});
