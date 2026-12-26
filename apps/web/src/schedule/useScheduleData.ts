import { api } from '@repo/convex';
import { useAction, useQuery } from 'convex/react';
import { useCallback, useEffect, useState } from 'react';

import { createFixtureScheduleEvents } from './scheduleFixture';
import type { ScheduleMemberDisplay } from './scheduleData';
import type { ConvexScheduleEvent } from './scheduleLayout';

import { FIXTURE_MODE } from '@/config/runtime';

type ScheduleWeek = {
  /** The current minute, which makes Convex read the clock again. */
  minute: number;
  weekStartMs: number;
};

type ScheduleData = {
  /** `undefined` while first loading. */
  events: Array<ConvexScheduleEvent> | undefined;
  members?: Array<ScheduleMemberDisplay>;
  lastSyncedAt: number | null;
  isRefreshing: boolean;
  refreshError?: string;
  refresh: () => void;
};

function describeError(error: unknown) {
  return error instanceof Error ? error.message : 'Refresh failed';
}

/** Opening the screen asks for a sync, which the backend skips if the calendar was read recently. */
function useConvexScheduleData({ minute }: ScheduleWeek): ScheduleData {
  const current = useQuery(api.schedule.queries.currentWeek, { refreshToken: minute });
  // Each new minute is a new query with no result yet, so keep showing the last one until it arrives.
  const [data, setData] = useState(current);
  if (current !== undefined && current !== data) setData(current);

  const sync = useAction(api.schedule.sync.refresh);
  const [refreshError, setRefreshError] = useState<string>();
  const [isRefreshing, setIsRefreshing] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void sync({ force: false })
      .catch((error: unknown) => {
        if (!cancelled) setRefreshError(describeError(error));
      })
      .finally(() => {
        if (!cancelled) setIsRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sync]);

  const refresh = useCallback(() => {
    setRefreshError(undefined);
    setIsRefreshing(true);
    void sync({ force: true })
      .catch((error: unknown) => setRefreshError(describeError(error)))
      .finally(() => setIsRefreshing(false));
  }, [sync]);

  return {
    events: data?.events,
    members: data?.members,
    lastSyncedAt: data?.lastSyncedAt ?? null,
    isRefreshing,
    refreshError,
    refresh
  };
}

function useFixtureScheduleData({ minute, weekStartMs }: ScheduleWeek): ScheduleData {
  return {
    events: createFixtureScheduleEvents(weekStartMs),
    lastSyncedAt: minute * 60_000,
    isRefreshing: false,
    refresh: () => {}
  };
}

export const useScheduleData = FIXTURE_MODE ? useFixtureScheduleData : useConvexScheduleData;
