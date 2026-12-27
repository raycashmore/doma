import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SAMPLE_BOARD } from '../sampleBoard';
import { ActiveBoard } from './ActiveBoard';
import type { Board, MealsItem, TodayItem } from '../board';

import { renderInRouter } from '@/test/renderInRouter';

const sample: Board = SAMPLE_BOARD;

async function renderBoard(items: Board['items'] = sample.items) {
  const onEditNote = vi.fn();
  const onArchive = vi.fn();
  const router = await renderInRouter(
    <ActiveBoard board={{ ...sample, items }} onEditNote={onEditNote} onArchive={onArchive} />
  );
  return { onEditNote, onArchive, router };
}

function withToday(change: Partial<TodayItem>) {
  return sample.items.map((item) => (item.kind === 'today' ? { ...item, ...change } : item));
}

function withMeals(change: Partial<MealsItem>) {
  return sample.items.map((item) => (item.kind === 'meals' ? { ...item, ...change } : item));
}

const card = (name: string) => within(screen.getByRole('article', { name }));

describe('ActiveBoard', () => {
  it('shows Today, then Meals, then notes and notices', async () => {
    await renderBoard();
    const headings = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    expect(headings).toEqual([
      'Today',
      'Today’s Meals',
      'Return library books',
      'Permission form due',
      'Be seated by 11:15 for the assembly',
      'June spending settled'
    ]);
  });

  it('shows the briefing and later events in the household time zone', async () => {
    await renderBoard();
    const today = card('Today');
    expect(today.getByText(/MORNING BRIEFING · 7:35/)).toBeTruthy();
    expect(today.getByText('Morning · memberA — Bring library bag')).toBeTruthy();
    expect(today.getByText(/^Afternoon · memberB — Bring sports bag · 4:00/)).toBeTruthy();
    expect(today.getByText('Watchout · Signed form due tomorrow')).toBeTruthy();
  });

  it('links each card to its area', async () => {
    await renderBoard();
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
    expect(href('Open Schedule')).toBe('/schedule');
    expect(href('Open Meals')).toBe('/meals');
    expect(href('Open Budget')).toBe('/budget');
    expect(href('Open notice details')).toBe('/notices/preview-permission-form');
  });

  it('opens a notice without reloading the page', async () => {
    const { router } = await renderBoard();
    fireEvent.click(screen.getByRole('link', { name: 'Open notice details' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/notices/preview-permission-form'));
  });

  it('says when each note and notice is due', async () => {
    await renderBoard();
    expect(card('Return library books').getByText('Due today')).toBeTruthy();
    expect(card('Permission form due').getByText('Due 2026-07-17')).toBeTruthy();
    expect(card('June spending settled').getByText('Monthly spending insight · 2026-06')).toBeTruthy();
  });

  it('shows a posted notice as plain text with who sent it and no link', async () => {
    await renderBoard(
      sample.items.map((item) =>
        item.kind === 'sourceNotice' && item.sourceKind === 'webhookNotice'
          ? { ...item, detail: '<b>Award</b> at the school hall.' }
          : item
      )
    );
    const notice = card('Be seated by 11:15 for the assembly');
    expect(notice.getByText('Due 2026-07-16 · From Example Agent')).toBeTruthy();
    expect(notice.getByText('<b>Award</b> at the school hall.')).toBeTruthy();
    expect(notice.queryByRole('link')).toBeNull();
  });

  it('opens a shared note for editing', async () => {
    const { onEditNote } = await renderBoard();
    fireEvent.click(screen.getByRole('button', { name: 'Edit note: Return library books' }));
    expect(onEditNote).toHaveBeenCalledWith(expect.objectContaining({ noteId: 'preview-library-books' }));
  });

  it('offers archive on every card', async () => {
    const { onArchive } = await renderBoard();
    const menus = screen.getAllByRole('button', { name: /^More actions for / });
    expect(menus).toHaveLength(sample.items.length);

    fireEvent.click(menus[0]);
    const archive = screen.getByRole('menuitem', { name: 'Archive' });
    expect(document.activeElement).toBe(archive);
    fireEvent.click(archive);
    expect(onArchive).toHaveBeenCalledWith(expect.objectContaining({ id: 'today:2026-07-13' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('says when nothing else needs attention', async () => {
    await renderBoard(sample.items.slice(0, 2));
    expect(screen.getByText('Nothing else needs attention right now.')).toBeTruthy();
  });

  it('keeps the other cards when Today has been archived', async () => {
    await renderBoard(sample.items.filter((item) => item.kind !== 'today'));
    expect(screen.queryByRole('article', { name: 'Today' })).toBeNull();
    expect(screen.getByRole('article', { name: 'Today’s Meals' })).toBeTruthy();
  });

  it('leaves Today out when there is no briefing and nothing left to list', async () => {
    await renderBoard(withToday({ briefingStatus: 'missing', morning: [], laterToday: [], watchouts: [] }));
    expect(screen.queryByRole('article', { name: 'Today' })).toBeNull();
  });

  it('lists events without mentioning a briefing or an afternoon when there is no briefing', async () => {
    await renderBoard(withToday({ briefingStatus: 'missing', generatedAt: null, morning: [], watchouts: [] }));
    const text = screen.getByRole('article', { name: 'Today' }).textContent;
    expect(text).toContain('memberB — Bring sports bag');
    expect(text).not.toMatch(/morning briefing|afternoon/i);
  });

  it('is calm when the briefing has no items', async () => {
    await renderBoard(withToday({ briefingStatus: 'empty', morning: [], laterToday: [], watchouts: [] }));
    expect(screen.getByText('Nothing needs attention in the morning briefing.')).toBeTruthy();
  });

  it.each([
    ['Pasta salad', 'Vegetable bake'],
    [null, null]
  ])('shows lunch %s and dinner %s', async (schoolLunch, dinner) => {
    await renderBoard(withMeals({ schoolLunch, dinner }));
    expect(screen.getByText(`School lunch · ${schoolLunch ?? 'Not planned'}`)).toBeTruthy();
    expect(screen.getByText(`Dinner · ${dinner ?? 'Not planned'}`)).toBeTruthy();
  });
});
