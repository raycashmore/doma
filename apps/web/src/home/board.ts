import type { api } from '@repo/convex';
import type { FunctionReturnType } from 'convex/server';

export type Board = FunctionReturnType<typeof api.home.activeBoard.activeBoard>;
export type BoardItem = Board['items'][number];
export type TodayItem = Extract<BoardItem, { kind: 'today' }>;
export type MealsItem = Extract<BoardItem, { kind: 'meals' }>;
export type SourceNotice = Extract<BoardItem, { kind: 'sourceNotice' }>;
export type ForwardedEmailNotice = Extract<SourceNotice, { sourceKind: 'forwardedEmail' }>;
export type ManualNote = Extract<BoardItem, { kind: 'manualNote' }>;
export type NoteInput = { title: string; detail?: string; dueDate?: string };

type DueState = ManualNote['dueState'];

export function boardItemTitle(item: BoardItem) {
  if (item.kind === 'today') return item.headline;
  if (item.kind === 'meals') return 'Today’s Meals';
  return item.title;
}

export function dueLabel(dueState: DueState, dueDate: string | undefined, fallback: string) {
  if (dueState === 'overdue') return `Overdue · ${dueDate}`;
  if (dueState === 'dueToday') return 'Due today';
  if (dueState === 'upcoming') return `Due ${dueDate}`;
  return fallback;
}

export function sourceLabel(item: SourceNotice) {
  if (item.sourceKind === 'monthlySpendingInsight') return `Monthly spending insight · ${item.period}`;
  if (item.sourceKind === 'webhookNotice') {
    const from = `From ${item.from}`;
    return item.dueState === 'none' ? from : `${dueLabel(item.dueState, item.dueDate, from)} · ${from}`;
  }
  const fallback =
    item.priority === 'high' ? 'High priority' : item.priority === 'low' ? 'Quiet notice' : 'Forwarded email';
  return 'dueState' in item && item.dueState ? dueLabel(item.dueState, item.dueDate, fallback) : fallback;
}

/** The household's date, such as "Mon, 13 Jul". */
export function formatBoardDate(localDate: string) {
  const date = new Date(`${localDate}T00:00:00.000Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(date);
  return `${part({ weekday: 'short' })}, ${part({ day: 'numeric' })} ${part({ month: 'short' })}`;
}

export function formatBoardTime(time: number, timeZone: string) {
  return new Intl.DateTimeFormat('en-AU', { timeZone, hour: 'numeric', minute: '2-digit' }).format(new Date(time));
}
