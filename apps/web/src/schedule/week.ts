import { DAY_LABELS } from './scheduleData';
import type { DayLabel } from './scheduleData';

export function getWeekStartMs(now: Date): number {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + mondayOffset);
  return date.getTime();
}

export function getDayLabel(now: Date, weekStartMs: number): DayLabel | undefined {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return DAY_LABELS[Math.round((today - weekStartMs) / 86_400_000)];
}
