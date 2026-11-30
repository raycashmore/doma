import type { RenderOptions } from '@testing-library/vue';
import { cleanup, render, screen, waitFor, within } from '@testing-library/vue';
import { afterEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { homeUrlBuilderKey } from '../config/navigation';
import ActiveBoard from './ActiveBoard.vue';

afterEach(cleanup);

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<main />' } },
      { path: '/notices/:noticeId', component: { template: '<main />' } }
    ]
  });
}

function renderBoard(options: RenderOptions<typeof ActiveBoard>, router = createTestRouter()) {
  return render(ActiveBoard, {
    ...options,
    global: { ...options.global, plugins: [router] }
  });
}

const completeBoard = {
  localDate: '2026-07-14',
  timeZone: 'Australia/Sydney',
  items: [
    {
      kind: 'today' as const,
      id: 'today:2026-07-14',
      sourceKind: 'today' as const,
      sourceApp: 'schedule' as const,
      destination: '/schedule',
      briefingStatus: 'available' as const,
      headline: 'Tuesday ready',
      generatedAt: Date.parse('2026-07-13T21:35:00.000Z'),
      morning: [{ text: 'Bring library bag', who: ['memberA'], sourceIds: ['requirements:bag:1'] }],
      laterToday: [
        {
          id: 'requirements-calendar:sport-kit:1',
          title: 'Bring sports bag',
          detail: 'Pack it before leaving.',
          start: Date.parse('2026-07-13T23:30:00.000Z'),
          end: Date.parse('2026-07-14T00:00:00.000Z'),
          allDay: false,
          who: ['memberB'],
          destination: 'https://calendar.example.test/event/sport-kit'
        }
      ],
      watchouts: [{ text: 'Signed form due tomorrow', who: [], sourceIds: ['requirements:form:2'] }]
    },
    {
      kind: 'meals' as const,
      id: 'meals:2026-07-14',
      sourceKind: 'meals' as const,
      sourceApp: 'meals' as const,
      destination: '/meals',
      schoolLunch: 'Pasta salad',
      dinner: null
    },
    {
      kind: 'manualNote' as const,
      id: 'manualNote:manual_note_1',
      noteId: 'manual_note_1' as never,
      sourceKind: 'manualNote' as const,
      sourceApp: 'home' as const,
      display: 'wide' as const,
      priority: 'high' as const,
      title: 'Return library books',
      detail: 'Leave them by the door.',
      dueDate: '2026-07-13',
      dueState: 'overdue' as const,
      authorUserId: 'household-user-1',
      createdAt: 1,
      updatedAt: 2
    },
    {
      kind: 'sourceNotice' as const,
      id: 'emailNotice:emailNotices_urgent',
      sourceKind: 'forwardedEmail' as const,
      sourceApp: 'home' as const,
      display: 'wide' as const,
      priority: 'high' as const,
      title: 'Permission form due',
      detail: 'Return the form before Friday.',
      facts: [{ label: 'due', value: 'Friday' }],
      dueDate: '2026-07-17',
      dueState: 'upcoming' as const,
      obligationAction: 'Return the permission form',
      occurredAt: Date.parse('2026-07-11T02:00:00.000Z'),
      destination: '/notices/emailNotices_urgent'
    },
    {
      kind: 'sourceNotice' as const,
      id: 'emailNotice:emailNotices_quiet',
      sourceKind: 'forwardedEmail' as const,
      sourceApp: 'home' as const,
      display: 'compact' as const,
      priority: 'low' as const,
      title: 'Library opening hours changed',
      detail: 'The household collection window has moved.',
      facts: [],
      occurredAt: Date.parse('2026-07-10T02:00:00.000Z'),
      destination: '/notices/emailNotices_quiet'
    },
    {
      kind: 'sourceNotice' as const,
      id: 'spendingInsight:2026-06',
      sourceKind: 'monthlySpendingInsight' as const,
      sourceApp: 'budget' as const,
      display: 'standard' as const,
      priority: 'medium' as const,
      title: 'June spending settled',
      detail: 'Groceries drifted upward while dining out fell.',
      occurredAt: Date.parse('2026-07-01T02:00:00.000Z'),
      period: '2026-06',
      destination: '/budget'
    },
    {
      kind: 'sourceNotice' as const,
      id: 'webhookNotice:webhook_1',
      sourceKind: 'webhookNotice' as const,
      sourceApp: 'home' as const,
      from: 'Example Agent',
      display: 'standard' as const,
      priority: 'low' as const,
      title: 'Be seated by 11:15 for the assembly',
      detail: '<b>Award</b> at the school hall.',
      dueDate: '2026-07-16',
      dueState: 'upcoming' as const,
      occurredAt: 1
    }
  ]
};

describe('ActiveBoard', () => {
  it('shows card-shaped placeholders while the board query is loading', () => {
    renderBoard({
      props: { data: undefined, isPending: true, error: null }
    });

    expect(screen.getByRole('status').textContent).toContain('Loading noticeboard');
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('explains query failures and offers a retry action', async () => {
    const { emitted } = renderBoard({
      props: { data: undefined, isPending: false, error: new Error('Connection failed') }
    });

    expect(screen.getByRole('alert').textContent).toContain('Household noticeboard is unavailable');
    await screen.getByRole('button', { name: 'Retry loading noticeboard' }).click();
    expect(emitted()).toHaveProperty('retry');
  });

  it('renders Today before Today’s Meals with canonical destinations', () => {
    renderBoard({
      props: { data: completeBoard, isPending: false, error: null }
    });

    const cards = screen.getAllByRole('article');
    expect(within(cards[0]!).getByRole('heading', { name: 'Tuesday ready' })).not.toBeNull();
    expect(within(cards[0]!).getByText('Morning · memberA — Bring library bag')).not.toBeNull();
    expect(within(cards[0]!).getByText(/Afternoon · memberB — Bring sports bag/)).not.toBeNull();
    expect(within(cards[0]!).getByText('Watchout · Signed form due tomorrow')).not.toBeNull();
    expect(within(cards[0]!).getByRole('link', { name: 'Open Schedule' }).getAttribute('href')).toBe(
      'http://localhost:3003/'
    );

    expect(within(cards[1]!).getByRole('heading', { name: 'Today’s Meals' })).not.toBeNull();
    expect(within(cards[1]!).getByText('School lunch · Pasta salad')).not.toBeNull();
    expect(within(cards[1]!).getByText('Dinner · Not planned')).not.toBeNull();
    expect(within(cards[1]!).getByRole('link', { name: 'Open Meals' }).getAttribute('href')).toBe(
      'http://localhost:3005/'
    );
  });

  it('preserves the authenticated cross-origin handoff for local app links', () => {
    renderBoard({
      props: { data: completeBoard, isPending: false, error: null },
      global: {
        provide: {
          [homeUrlBuilderKey as symbol]: (url: string) => `${url}?__clerk_db_jwt=test-token`
        }
      }
    });

    expect(screen.getByRole('link', { name: 'Open Schedule' }).getAttribute('href')).toBe(
      'http://localhost:3003/?__clerk_db_jwt=test-token'
    );
    expect(screen.getByRole('link', { name: 'Open Meals' }).getAttribute('href')).toBe(
      'http://localhost:3005/?__clerk_db_jwt=test-token'
    );
    expect(screen.getByRole('link', { name: 'Open Budget' }).getAttribute('href')).toBe(
      'http://localhost:3001/?__clerk_db_jwt=test-token'
    );
  });

  it('renders urgent, quiet, and spending source cards after Today and Meals', () => {
    renderBoard({
      props: { data: completeBoard, isPending: false, error: null }
    });

    const cards = screen.getAllByRole('article');
    expect(within(cards[3]!).getByRole('heading', { name: 'Permission form due' })).not.toBeNull();
    expect(within(cards[3]!).getByText('Due 2026-07-17')).not.toBeNull();
    expect(within(cards[3]!).getByRole('link', { name: 'Open notice details' }).getAttribute('href')).toBe(
      '/notices/emailNotices_urgent'
    );
    expect(within(cards[4]!).getByRole('heading', { name: 'Library opening hours changed' })).not.toBeNull();
    expect(within(cards[4]!).getByText('Quiet notice')).not.toBeNull();
    expect(within(cards[5]!).getByRole('heading', { name: 'June spending settled' })).not.toBeNull();
    expect(within(cards[5]!).getByRole('link', { name: 'Open Budget' })).not.toBeNull();
  });

  it('shows a posted notice as plain text with who sent it and no link', () => {
    renderBoard({ props: { data: completeBoard, isPending: false, error: null } });

    const card = screen.getByRole('article', { name: 'Be seated by 11:15 for the assembly' });
    expect(within(card).getByText('Due 2026-07-16 · From Example Agent')).not.toBeNull();
    expect(within(card).getByText('<b>Award</b> at the school hall.')).not.toBeNull();
    expect(within(card).queryByRole('link')).toBeNull();
    expect(within(card).getByRole('button', { name: /Be seated by 11:15/ })).not.toBeNull();
  });

  it('opens Home notice details without reloading the document', async () => {
    const router = createTestRouter();
    await router.push('/');

    renderBoard({ props: { data: completeBoard, isPending: false, error: null } }, router);

    await screen.getAllByRole('link', { name: 'Open notice details' })[0]?.click();

    await waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/notices/emailNotices_urgent'));
  });

  it('renders overdue shared notes and opens them for collaborative editing', async () => {
    const { emitted } = renderBoard({
      props: { data: completeBoard, isPending: false, error: null }
    });

    const card = screen.getByRole('heading', { name: 'Return library books' }).closest('article');
    expect(card).not.toBeNull();
    expect(within(card!).getByText('Overdue · 2026-07-13')).not.toBeNull();
    await within(card!).getByRole('button', { name: 'Edit note: Return library books' }).click();
    const editEvents = emitted().editNote as unknown[][];
    expect(editEvents[0]?.[0]).toMatchObject({ noteId: 'manual_note_1', dueState: 'overdue' });
  });

  it('exposes archive from an accessible overflow menu on every active card', async () => {
    const { emitted } = renderBoard({
      props: { data: completeBoard, isPending: false, error: null }
    });

    const overflowButtons = screen.getAllByRole('button', { name: /^More actions for / });
    expect(overflowButtons).toHaveLength(completeBoard.items.length);

    await overflowButtons[0]!.click();
    const archiveItem = screen.getByRole('menuitem', { name: 'Archive' });
    await waitFor(() => expect(globalThis.document.activeElement).toBe(archiveItem));
    await archiveItem.click();
    const archiveEvents = emitted().archive as unknown[][];
    expect(archiveEvents[0]?.[0]).toMatchObject({ id: 'today:2026-07-14', sourceKind: 'today' });
  });

  it('shows an intentional empty state when there are no source notices', () => {
    renderBoard({
      props: {
        data: { ...completeBoard, items: completeBoard.items.slice(0, 2) },
        isPending: false,
        error: null
      }
    });

    expect(screen.getByText('Nothing else needs attention right now.')).not.toBeNull();
  });

  it('keeps remaining cards visible when Today or Meals has been archived', () => {
    renderBoard({
      props: {
        data: { ...completeBoard, items: completeBoard.items.filter((item) => item.kind !== 'today') },
        isPending: false,
        error: null
      }
    });

    expect(screen.queryByRole('heading', { name: 'Tuesday ready' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Today’s Meals' })).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Return library books' })).not.toBeNull();
  });

  it('distinguishes an empty briefing from missing meal assignments', () => {
    renderBoard({
      props: {
        data: {
          localDate: '2026-07-19',
          timeZone: 'Australia/Sydney',
          items: [
            {
              kind: 'today',
              id: 'today:2026-07-19',
              sourceKind: 'today',
              sourceApp: 'schedule',
              destination: '/schedule',
              briefingStatus: 'missing',
              headline: 'Today',
              generatedAt: null,
              morning: [],
              laterToday: [],
              watchouts: []
            },
            {
              kind: 'meals',
              id: 'meals:2026-07-19',
              sourceKind: 'meals',
              sourceApp: 'meals',
              destination: '/meals',
              schoolLunch: null,
              dinner: null
            }
          ]
        },
        isPending: false,
        error: null
      }
    });

    expect(screen.queryByRole('article', { name: 'Today' })).toBeNull();
    expect(screen.getByText('School lunch · Not planned')).not.toBeNull();
    expect(screen.getByText('Dinner · Not planned')).not.toBeNull();
  });

  it('lists today’s events without mentioning a briefing or an afternoon when there is no briefing', () => {
    renderBoard({
      props: {
        data: {
          ...completeBoard,
          items: completeBoard.items.map((item) =>
            item.kind === 'today'
              ? {
                  ...item,
                  briefingStatus: 'missing' as const,
                  headline: 'Today',
                  generatedAt: null,
                  morning: [],
                  watchouts: []
                }
              : item
          )
        },
        isPending: false,
        error: null
      }
    });

    const today = screen.getByRole('article', { name: 'Today' });
    expect(today.textContent).toContain('memberB — Bring sports bag');
    expect(today.textContent).not.toMatch(/morning briefing|afternoon/i);
  });

  it('shows a calm state when today’s stored briefing has no items', () => {
    renderBoard({
      props: {
        data: {
          ...completeBoard,
          items: completeBoard.items.map((item) =>
            item.kind === 'today'
              ? {
                  ...item,
                  briefingStatus: 'empty' as const,
                  morning: [],
                  laterToday: [],
                  watchouts: []
                }
              : item
          )
        },
        isPending: false,
        error: null
      }
    });

    expect(screen.getByText('Nothing needs attention in the morning briefing.')).not.toBeNull();
  });

  it.each([
    ['Pasta salad', 'Vegetable bake'],
    ['Pasta salad', null],
    [null, 'Vegetable bake'],
    [null, null]
  ])('shows lunch %s and dinner %s independently', (schoolLunch, dinner) => {
    renderBoard({
      props: {
        data: {
          ...completeBoard,
          items: completeBoard.items.map((item) => (item.kind === 'meals' ? { ...item, schoolLunch, dinner } : item))
        },
        isPending: false,
        error: null
      }
    });

    expect(screen.getByText(`School lunch · ${schoolLunch ?? 'Not planned'}`)).not.toBeNull();
    expect(screen.getByText(`Dinner · ${dinner ?? 'Not planned'}`)).not.toBeNull();
  });
});
