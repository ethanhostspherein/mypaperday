'use client';

import { useT } from '@/lib/i18n';
import { usePrefs } from '@/lib/prefs';
import type { BookingKind, Trip } from '@/lib/trips';
import { parseRupees, zeroOrLess } from '@/lib/money';

/**
 * The words the trip planner uses, in English or Hindi. Sentences with a number or a place in them
 * are kept whole ("{place} in {n} days") so each language can put them where they belong; see the
 * trip strings in lib/i18n.ts.
 */
export function useTripWords() {
  const tr = useT();
  const { lang } = usePrefs();
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const f = (key: string, vars: Record<string, string | number> = {}) => tr(key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
  const at = (day: string) => new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o).format(at(day));
  /** "Fri 16 Jan" */
  const dayName = (day: string) => fmt(day, { weekday: 'short', day: 'numeric', month: 'short' });
  /** "Friday 16 January" */
  const longDay = (day: string) => fmt(day, { weekday: 'long', day: 'numeric', month: 'long' });
  /** "16 – 20 Jan", "30 Jan – 2 Feb", with the year when it isn't this one */
  const range = (t: Pick<Trip, 'start' | 'end'>, thisYear = new Date().getFullYear()) => {
    const y1 = +t.start.slice(0, 4), y2 = +t.end.slice(0, 4);
    const withYear = y1 !== thisYear || y2 !== thisYear;
    const o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) };
    if (t.start === t.end) return fmt(t.start, o);
    try {
      return new Intl.DateTimeFormat(locale, o).formatRange(at(t.start), at(t.end));
    } catch {
      return `${fmt(t.start, o)} – ${fmt(t.end, o)}`;
    }
  };
  /** "in 12 days", "tomorrow", "today" */
  const until = (n: number) => (n <= 0 ? tr('today') : n === 1 ? tr('tomorrow') : f('in {n} days', { n }));
  /** "Goa in 12 days", "Goa tomorrow", "Goa today" */
  const placeUntil = (place: string, n: number) => (n <= 0 ? f('{place} today', { place }) : n === 1 ? f('{place} tomorrow', { place }) : f('{place} in {n} days', { place, n }));
  const nights = (n: number) => (n === 1 ? tr('1 night') : f('{n} nights', { n }));
  const daysN = (n: number) => (n === 1 ? tr('1 day') : f('{n} days', { n }));
  const packed = (done: number, total: number) => f('{done} of {total} packed', { done, total });
  const kind = (k: BookingKind) => tr(KIND_NAMES[k]);
  /** what's wrong with a typed amount, or '' when it's fine (₹0 and below get their own gentle line) */
  const amountErr = (raw: string, like = 'Type an amount, like 250') => (parseRupees(raw) != null ? '' : zeroOrLess(raw) ? tr('The amount needs to be more than ₹0.') : tr(like));
  return { tr, f, lang, locale, dayName, longDay, range, until, placeUntil, nights, daysN, packed, kind, amountErr };
}

export const KIND_NAMES: Record<BookingKind, string> = { train: 'Train', flight: 'Flight', bus: 'Bus', hotel: 'Hotel', cab: 'Cab', other: 'Other' };
