import { v } from 'convex/values';

import { query, type QueryCtx } from '../_generated/server';
import { localDateRangeMs, morningBriefingKey, sourceIdForEvent } from '../briefing/morning';
import { calendarDateInTimeZone, weekFactsForCalendarDate } from '../calendarDate';
import { pickLatestSpendingInsight } from '../insights/latest';
import { displayMembersFromConfig, parseScheduleMembers, type ScheduleDisplayMember } from '../schedule/config';
import { dueStateFor, dueStateRank, isActiveEmailNotice, webhookNoticeBoardId } from './boardRules';
import { plainNoticeText } from './noticeText';

type ActiveBoardQueryCtx = Pick<QueryCtx, 'auth' | 'db'>;

type ActiveBoardOptions = {
  now: Date;
  timeZone: string;
  includeArchived?: boolean;
  members?: ScheduleDisplayMember[];
};

export async function readActiveBoard(ctx: ActiveBoardQueryCtx, options: ActiveBoardOptions) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error('Not authenticated');

  const localDate = calendarDateInTimeZone(options.now, options.timeZone);
  const { weekStart, weekday } = weekFactsForCalendarDate(localDate);
  const [
    { start: dayStart, end: dayEnd },
    briefing,
    events,
    mealPlan,
    emailNotices,
    spendingInsights,
    manualNotes,
    webhookNotices,
    boardArchives
  ] = await Promise.all([
    Promise.resolve(localDateRangeMs({ localDate, timeZone: options.timeZone })),
    ctx.db
      .query('briefings')
      .withIndex('by_briefing_key', (q) =>
        q.eq('briefingKey', morningBriefingKey({ briefingKind: 'morning', localDate }))
      )
      .unique(),
    ctx.db.query('scheduleEvents').withIndex('by_start').collect(),
    ctx.db
      .query('weeklyMealPlans')
      .withIndex('by_week_start', (q) => q.eq('weekStart', weekStart))
      .unique(),
    ctx.db.query('emailNotices').collect(),
    ctx.db.query('spendingInsights').collect(),
    ctx.db.query('manualNotes').collect(),
    ctx.db
      .query('webhookNotices')
      .withIndex('by_expires_at', (q) => q.gt('expiresAt', options.now.getTime()))
      .collect(),
    ctx.db.query('boardArchives').collect()
  ]);

  const memberLabels = new Map((options.members ?? []).map((member) => [member.id, member.label]));
  const whoLabels = (who: string[]) => who.map((id) => memberLabels.get(id) ?? id);
  const withWhoLabels = <Line extends { who: string[] }>(line: Line) => ({ ...line, who: whoLabels(line.who) });

  const eventBySourceId = new Map(events.map((event) => [sourceIdForEvent(event), event]));
  const isCurrentBriefingLine = (line: { sourceIds: string[] }) =>
    line.sourceIds.length === 0 || line.sourceIds.every((sourceId) => eventBySourceId.has(sourceId));
  const isLaterToday = (event: (typeof events)[number]) =>
    event.start < dayEnd && event.end > dayStart && event.end > options.now.getTime();
  // A briefing covers daily requirements in its own lines, so only a day without one lists them as events.
  const fallbackLaterEvents = events.filter(
    (event) => isLaterToday(event) && (!briefing || event.kind !== 'dailyRequirements')
  );
  const afternoonLines = briefing?.briefing.afternoon.filter(isCurrentBriefingLine) ?? [];
  const curatedLaterToday = afternoonLines.flatMap((line) => {
    const linkedEvents = line.sourceIds.flatMap((sourceId) => {
      const event = eventBySourceId.get(sourceId);
      return event && isLaterToday(event) ? [event] : [];
    });
    if (linkedEvents.length === 0) return [];

    return [
      {
        id: line.sourceIds.join('|'),
        title: line.text,
        start: Math.min(...linkedEvents.map((event) => event.start)),
        end: Math.max(...linkedEvents.map((event) => event.end)),
        allDay: linkedEvents.every((event) => event.allDay),
        who: whoLabels(line.who),
        destination: '/schedule'
      }
    ];
  });
  const laterToday =
    curatedLaterToday.length > 0
      ? curatedLaterToday
      : fallbackLaterEvents
          .sort((left, right) => left.start - right.start || left.googleEventId.localeCompare(right.googleEventId))
          .map((event) => ({
            id: sourceIdForEvent(event),
            title: event.title,
            ...(event.description?.trim() ? { detail: event.description.trim() } : {}),
            start: event.start,
            end: event.end,
            allDay: event.allDay,
            who: whoLabels(event.who),
            destination: '/schedule'
          }));

  const briefingStatus = !briefing
    ? ('missing' as const)
    : briefing.briefing.shouldSend
      ? ('available' as const)
      : ('empty' as const);

  const assignments = mealPlan?.assignments.filter((assignment) => assignment.day === weekday) ?? [];
  const recipeNames = new Map<string, string>();
  await Promise.all(
    assignments.map(async (assignment) => {
      const recipe = await ctx.db
        .query('recipes')
        .withIndex('by_public_id', (q) => q.eq('publicId', assignment.recipePublicId))
        .unique();
      if (recipe) recipeNames.set(assignment.recipePublicId, recipe.name);
    })
  );

  const mealName = (meal: 'schoolLunch' | 'dinner') => {
    const assignment = assignments.find((candidate) => candidate.meal === meal);
    return (assignment && recipeNames.get(assignment.recipePublicId)) || null;
  };

  const emailNoticeItems = emailNotices
    .filter((notice) => isActiveEmailNotice(notice, options.now.getTime()))
    .sort((left, right) => right.createdAt - left.createdAt)
    .map((notice) => {
      const dueDate = notice.obligation?.dueOn;
      const dueState = dueStateFor(dueDate, localDate);
      return {
        kind: 'sourceNotice' as const,
        id: `emailNotice:${notice._id}`,
        sourceKind: 'forwardedEmail' as const,
        sourceApp: 'home' as const,
        display:
          notice.priority === 'high'
            ? ('wide' as const)
            : notice.priority === 'low'
              ? ('compact' as const)
              : ('standard' as const),
        priority: notice.priority,
        title: notice.title,
        detail: notice.body,
        facts: notice.extractedFacts,
        ...(dueDate ? { dueDate, dueState, obligationAction: notice.obligation?.action } : {}),
        occurredAt: notice.createdAt,
        destination: `/notices/${notice._id}`
      };
    });
  const currentMonthKey = localDate.slice(0, 7);
  const latestSpendingInsight = pickLatestSpendingInsight(
    spendingInsights.filter((insight) => insight.monthKey <= currentMonthKey)
  );
  const spendingInsightItems = latestSpendingInsight
    ? [
        {
          kind: 'sourceNotice' as const,
          id: `spendingInsight:${latestSpendingInsight.monthKey}`,
          sourceKind: 'monthlySpendingInsight' as const,
          sourceApp: 'budget' as const,
          display: 'standard' as const,
          priority: 'medium' as const,
          title: latestSpendingInsight.headline,
          detail: latestSpendingInsight.observations[0] ?? latestSpendingInsight.prediction,
          occurredAt: latestSpendingInsight.generatedAt,
          period: latestSpendingInsight.monthKey,
          destination: '/budget'
        }
      ]
    : [];
  const manualNoteItems = manualNotes
    .map((note) => {
      const dueState = dueStateFor(note.dueDate, localDate);
      return {
        kind: 'manualNote' as const,
        id: `manualNote:${note._id}`,
        noteId: note._id,
        sourceKind: 'manualNote' as const,
        sourceApp: 'home' as const,
        display: dueState === 'overdue' ? ('wide' as const) : ('standard' as const),
        priority:
          dueState === 'overdue' ? ('high' as const) : dueState === 'dueToday' ? ('medium' as const) : ('low' as const),
        title: note.title,
        detail: note.detail,
        dueDate: note.dueDate,
        dueState,
        authorUserId: note.authorUserId,
        createdAt: note.createdAt,
        updatedAt: note.updatedAt
      };
    })
    .sort((left, right) => {
      return (
        dueStateRank[left.dueState] - dueStateRank[right.dueState] ||
        (left.dueDate ?? '').localeCompare(right.dueDate ?? '') ||
        right.updatedAt - left.updatedAt
      );
    });

  const webhookNoticeItems = webhookNotices
    .map((notice) => {
      // A notice is about an event, so a past date is not overdue: the event has happened.
      const eventState = dueStateFor(notice.eventDate, localDate);
      const dueState = eventState === 'overdue' ? ('none' as const) : eventState;
      return {
        kind: 'sourceNotice' as const,
        id: webhookNoticeBoardId(notice._id),
        sourceKind: 'webhookNotice' as const,
        sourceApp: 'home' as const,
        /** The caller's own label, shown as "From …". */
        from: notice.source,
        display: 'standard' as const,
        priority: dueState === 'dueToday' ? ('medium' as const) : ('low' as const),
        title: notice.title,
        // `detail` is plain text for previews; the detail sheet renders `richDetail`.
        detail: notice.body && plainNoticeText(notice.body),
        ...(notice.body ? { richDetail: notice.body } : {}),
        ...(notice.eventDate ? { dueDate: notice.eventDate } : {}),
        dueState,
        occurredAt: notice.updatedAt
      };
    })
    .sort(
      (left, right) =>
        dueStateRank[left.dueState] - dueStateRank[right.dueState] ||
        (left.dueDate ?? '').localeCompare(right.dueDate ?? '') ||
        right.occurredAt - left.occurredAt
    );

  const items = [
    {
      kind: 'today' as const,
      id: `today:${localDate}`,
      sourceKind: 'today' as const,
      sourceApp: 'schedule' as const,
      destination: '/schedule',
      briefingStatus,
      headline: briefing?.briefing.headline || 'Today',
      generatedAt: briefing?.generatedAt ?? null,
      morning:
        briefingStatus === 'available' && briefing
          ? briefing.briefing.morning.filter(isCurrentBriefingLine).map(withWhoLabels)
          : [],
      laterToday,
      watchouts:
        briefingStatus === 'available' && briefing
          ? briefing.briefing.watchouts.filter(isCurrentBriefingLine).map(withWhoLabels)
          : []
    },
    {
      kind: 'meals' as const,
      id: `meals:${localDate}`,
      sourceKind: 'meals' as const,
      sourceApp: 'meals' as const,
      destination: '/meals',
      schoolLunch: mealName('schoolLunch'),
      dinner: mealName('dinner')
    },
    ...manualNoteItems,
    ...webhookNoticeItems,
    ...emailNoticeItems,
    ...spendingInsightItems
  ];
  const archivedIds = new Set(boardArchives.map((archive) => archive.occurrenceId));

  return {
    localDate,
    timeZone: options.timeZone,
    items: options.includeArchived ? items : items.filter((item) => !archivedIds.has(item.id))
  };
}

export const activeBoard = query({
  args: { refreshToken: v.number() },
  handler: async (ctx) =>
    readActiveBoard(ctx, {
      now: new Date(),
      timeZone: process.env.SCHEDULE_TZ ?? 'Australia/Sydney',
      members: displayMembersFromConfig(parseScheduleMembers())
    })
});
