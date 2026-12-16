'use client';

import { useT } from '@/lib/i18n';
import { usePrefs } from '@/lib/prefs';
import { AISLE_NAMES, foodById, type Aisle, type MealSlot } from '@/lib/indianFoods';
import type { Meal } from '@/lib/meals';

/**
 * The words the meal planner uses, in English or Hindi (see the meal strings in lib/i18n.ts).
 * Sentences with a name or number in them are kept whole ("Added {food} to {slot}"), so each
 * language puts it where it belongs. A built-in food shows its Hindi name in Hindi; dishes you
 * typed stay as you typed them.
 */
export const SLOT_NAMES: Record<MealSlot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

export function useMealWords() {
  const tr = useT();
  const { lang } = usePrefs();
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const f = (key: string, vars: Record<string, string | number> = {}) => tr(key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
  const at = (day: string) => new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o).format(at(day));
  /** "Mon" */
  const dow = (day: string) => fmt(day, { weekday: 'short' });
  /** "Monday" */
  const weekday = (day: string) => fmt(day, { weekday: 'long' });
  /** "14 Dec" */
  const date = (day: string) => fmt(day, { day: 'numeric', month: 'short' });
  /** "Monday 14 December" */
  const longDay = (day: string) => fmt(day, { weekday: 'long', day: 'numeric', month: 'long' });
  /** "14 – 20 December" */
  const range = (from: string, to: string) => {
    const same = from.slice(0, 7) === to.slice(0, 7);
    return `${fmt(from, same ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} – ${fmt(to, { day: 'numeric', month: same ? 'long' : 'short' })}`;
  };
  const slotName = (s: MealSlot) => tr(SLOT_NAMES[s]);
  const aisleName = (a: Aisle) => tr(AISLE_NAMES[a]);
  /** a planned meal's name in the chosen language */
  const mealName = (m: Pick<Meal, 'name' | 'foodId'>) => {
    const food = foodById(m.foodId);
    return food && lang === 'hi' && food.name === m.name ? food.hi : m.name;
  };
  return { tr, f, lang, dow, weekday, date, longDay, range, slotName, aisleName, mealName };
}
