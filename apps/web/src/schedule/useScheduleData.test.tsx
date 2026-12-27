import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useScheduleData } from './useScheduleData';

const convex = vi.hoisted<{ week: unknown; sync: ReturnType<typeof vi.fn> }>(() => ({
  week: undefined,
  sync: vi.fn()
}));

vi.mock('@/config/runtime', () => ({ FIXTURE_MODE: false }));
vi.mock('convex/react', () => ({ useQuery: () => convex.week, useAction: () => convex.sync }));

const week = (title: string) => ({ events: [{ title }], members: [], lastSyncedAt: 1 });

function renderSchedule() {
  return renderHook(({ minute }) => useScheduleData({ minute, weekStartMs: 0 }), { initialProps: { minute: 1 } });
}

afterEach(() => {
  convex.week = undefined;
  convex.sync.mockReset();
});

describe('useScheduleData', () => {
  it('keeps showing the week while the next minute loads', async () => {
    convex.sync.mockResolvedValue(null);
    convex.week = week('Training');
    const view = renderSchedule();
    await act(async () => {});

    convex.week = undefined;
    view.rerender({ minute: 2 });
    expect(view.result.current.events).toEqual([{ title: 'Training' }]);

    convex.week = week('Swimming');
    view.rerender({ minute: 2 });
    expect(view.result.current.events).toEqual([{ title: 'Swimming' }]);
  });

  it('syncs on opening, then reports a failed refresh until one works', async () => {
    convex.sync.mockResolvedValue(null);
    const { result } = renderSchedule();
    expect(result.current.isRefreshing).toBe(true);
    await act(async () => {});
    expect(convex.sync).toHaveBeenLastCalledWith({ force: false });
    expect(result.current.isRefreshing).toBe(false);

    convex.sync.mockRejectedValueOnce(new Error('Calendar unavailable'));
    await act(() => Promise.resolve(result.current.refresh()));
    expect(convex.sync).toHaveBeenLastCalledWith({ force: true });
    expect(result.current.refreshError).toBe('Calendar unavailable');

    await act(() => Promise.resolve(result.current.refresh()));
    expect(result.current.refreshError).toBeUndefined();
  });
});
