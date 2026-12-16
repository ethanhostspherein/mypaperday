'use client';

import { useT } from '@/lib/i18n';
import { usePrefs } from '@/lib/prefs';
import { DEFAULT_CATS, parseRupees, zeroOrLess } from '@/lib/money';

/**
 * The words the money cards use, in English or Hindi. Sentences with a number in them are kept whole
 * ("due in {n} days") so each language can put the number where it belongs; see the money strings in lib/i18n.ts.
 */
export function useMoneyWords() {
  const tr = useT();
  const { lang } = usePrefs();
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const f = (key: string, vars: Record<string, string | number> = {}) => tr(key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
  const at = (ym: string, d = 1) => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, d);
  const monthName = (ym: string) => new Intl.DateTimeFormat(locale, { month: 'long' }).format(at(ym));
  const monthYear = (ym: string) => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(at(ym));
  const dayName = (day: string) => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(at(day.slice(0, 7), +day.slice(8, 10)));
  const shortMonth = (day: string) => new Intl.DateTimeFormat(locale, { month: 'short' }).format(at(day.slice(0, 7), +day.slice(8, 10)));
  const nth = (n: number) => {
    if (lang === 'hi') return String(n);
    const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
    return `${n}${s}`;
  };
  /** "due in 3 days", "due today", "2 days late" */
  const dueText = (days: number) =>
    days < -1 ? f('{n} days late', { n: -days }) : days === -1 ? tr('1 day late') : days === 0 ? tr('due today') : days === 1 ? tr('due tomorrow') : f('due in {n} days', { n: days });
  const daysToGo = (n: number) => (n <= 1 ? tr('last day of the month') : f('{n} days to go', { n }));
  /** the built-in categories have Hindi names; ones people add stay as typed */
  const catName = (c: string) => (DEFAULT_CATS.includes(c) ? tr(c) : c);
  /** what's wrong with a typed amount, or '' when it's fine: ₹0 and below get their own gentle line, anything else the example */
  const amountErr = (raw: string, like = 'Type an amount, like 250') => (parseRupees(raw) != null ? '' : zeroOrLess(raw) ? tr('The amount needs to be more than ₹0.') : tr(like));
  return { tr, f, lang, monthName, monthYear, dayName, shortMonth, nth, dueText, daysToGo, catName, amountErr };
}
