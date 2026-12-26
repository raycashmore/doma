import { useRefreshToken } from '@repo/shell';
import { useState } from 'react';

import { resolveScheduleMembers } from '../scheduleData';
import { getNextUpEvent, normalizeScheduleEvents } from '../scheduleLayout';
import { useScheduleData } from '../useScheduleData';
import { getDayLabel, getWeekStartMs } from '../week';
import { EventPanel } from './EventPanel';
import { MobileSchedule } from './MobileSchedule';
import { ScheduleSwimlanes } from './ScheduleSwimlanes';
import { SyncBanner } from './SyncBanner';
import type { ScheduleEvent } from '../scheduleLayout';

export function ScheduleScreen() {
  const minute = useRefreshToken();
  const now = new Date(minute * 60_000);
  const weekStartMs = getWeekStartMs(now);
  const schedule = useScheduleData({ minute, weekStartMs });
  const [selectedEvent, setSelectedEvent] = useState<ScheduleEvent | null>(null);

  if (!schedule.events) {
    return <div className="schedule-shell schedule-shell--loading">Loading schedule...</div>;
  }

  const events = normalizeScheduleEvents(schedule.events, weekStartMs);
  const members = resolveScheduleMembers(schedule.members);
  const nextUp = getNextUpEvent(events, now.getTime());
  const todayDay = getDayLabel(now, weekStartMs);

  return (
    <section className="schedule-shell" aria-label="Family schedule">
      <SyncBanner
        lastSyncedAt={schedule.lastSyncedAt}
        isRefreshing={schedule.isRefreshing}
        error={schedule.refreshError}
        onRefresh={schedule.refresh}
      />
      <ScheduleSwimlanes
        events={events}
        members={members}
        nextUp={nextUp}
        selectedEventId={selectedEvent?.id}
        todayDay={todayDay}
        nowMinutes={now.getHours() * 60 + now.getMinutes()}
        weekStartMs={weekStartMs}
        onSelect={setSelectedEvent}
      />
      <MobileSchedule
        events={events}
        members={members}
        nextUp={nextUp}
        selectedEventId={selectedEvent?.id}
        todayDay={todayDay}
        onSelect={setSelectedEvent}
      />
      <EventPanel
        event={selectedEvent}
        members={members}
        open={selectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
      />
    </section>
  );
}
