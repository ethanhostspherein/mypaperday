'use client';

import { useT } from '@/lib/i18n';
import { usePrefs } from '@/lib/prefs';

/**
 * The words the Tools pages use, in English or Hindi. Sentences with a number or a name in them are
 * kept whole ("{name}’s birthday in {n} days") so each language can order them its own way; see
 * TOOLS_HI in lib/i18n.ts.
 */
export function useToolsWords() {
  const tr = useT();
  const { lang } = usePrefs();
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const f = (key: string, vars: Record<string, string | number> = {}) => tr(key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
  const at = (day: string) => new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o).format(at(day));
  /** "Sun 20 Dec" */
  const dayName = (day: string) => fmt(day, { weekday: 'short', day: 'numeric', month: 'short' });
  /** "20 December 2025" */
  const longDate = (day: string) => fmt(day, { day: 'numeric', month: 'long', year: 'numeric' });
  /** "20 Dec" */
  const shortDate = (day: string) => fmt(day, { day: 'numeric', month: 'short' });
  /** "today", "tomorrow", "in 4 days" */
  const until = (n: number) => (n <= 0 ? tr('today') : n === 1 ? tr('tomorrow') : f('in {n} days', { n }));
  /** "1 year ago", "3 years ago" */
  const yearsAgo = (n: number) => (n === 1 ? tr('1 year ago') : f('{n} years ago', { n }));
  /** "3 things", with the singular */
  const count = (n: number, one: string, many: string) => (n === 1 ? tr(one) : f(many, { n }));
  return { tr, f, lang, locale, dayName, longDate, shortDate, until, yearsAgo, count };
}
