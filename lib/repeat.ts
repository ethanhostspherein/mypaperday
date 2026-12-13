import { dowIndex, parseKey } from './dates';

export type Repeat = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly';

export const REPEAT_LABEL: Record<Repeat, string> = {
  daily: 'Every day',
  weekdays: 'Every weekday',
  weekly: 'Every week',
  monthly: 'Every month',
  yearly: 'Every year',
};

const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

/** Does a series that starts on `start` land on `k`? (Both YYYY-MM-DD, local.) */
export function occursOn(start: string, repeat: Repeat, k: string): boolean {
  if (k < start) return false;
  if (k === start) return true;
  const s = parseKey(start), d = parseKey(k);
  switch (repeat) {
    case 'daily': return true;
    case 'weekdays': return dowIndex(d) < 5;
    case 'weekly': return dowIndex(d) === dowIndex(s);
    // the 31st falls on the last day of shorter months; 29 Feb on 28 Feb in other years
    case 'monthly': return d.getDate() === Math.min(s.getDate(), daysIn(d.getFullYear(), d.getMonth()));
    case 'yearly': return d.getMonth() === s.getMonth() && d.getDate() === Math.min(s.getDate(), daysIn(d.getFullYear(), d.getMonth()));
  }
}
