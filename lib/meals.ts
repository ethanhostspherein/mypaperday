/*
 * Meal planning: what's on the menu each day, your own dishes, and the shopping list.
 *
 * Kept in mypaperday.mealplan.v1 (synced with the account; the phone app reads and writes the same record):
 *   { days: { 'YYYY-MM-DD': { breakfast?: Meal[], lunch?: Meal[], dinner?: Meal[], snack?: Meal[] } },
 *     dishes: { id, name, ingredients: string[], tags?: string[] }[],
 *     groceries: { id, name, qty?, cat?, done, from? }[] }
 *   Meal = { id, name, dishId?, foodId?, note? }
 * A fasting day is a Meal named 'Fasting' with note 'fast' (put in breakfast). foodId points into
 * lib/indianFoods.ts. Fields this file doesn't know are kept as they are.
 *
 * "Ate this" writes to the meal log, mypaperday.meals.v1, which the phone keeps:
 *   { days: { day: [{ id, food, foodId?, serving?, portion, kcal, protein, carbs, fat, meal, at }] }, goal?: { kcal } }
 * Nutrients we don't know are 0; nothing is guessed.
 *
 * The top half is pure (tested in lib/meals.test.ts); the store and its actions are below.
 */

import { createStore, uid } from './store';
import { offerCard } from './today';
import { AISLES, AISLE_HINTS, AISLE_OF, foodById, SLOTS, type Aisle, type MealSlot } from './indianFoods';

export { SLOTS, type MealSlot } from './indianFoods';

export type Meal = { id: string; name: string; dishId?: string; foodId?: string; note?: string };
export type DayPlan = Partial<Record<MealSlot, Meal[]>>;
export type Dish = { id: string; name: string; ingredients: string[]; tags?: string[] };
export type Grocery = { id: string; name: string; qty?: string; cat?: string; done: boolean; from?: string };
export type MealPlan = { days: Record<string, DayPlan>; dishes: Dish[]; groceries: Grocery[] };

export type LogEntry = {
  id: string; food: string; foodId?: string; serving?: string; portion: number;
  kcal: number; protein: number; carbs: number; fat: number; meal: string; at: number;
};
export type MealLog = { days: Record<string, LogEntry[]>; goal?: { kcal: number } };

export const FAST_NOTE = 'fast';
export const FAST_NAME = 'Fasting';

/* ------------------------------------------------------------------ dates */

const pad = (n: number) => String(n).padStart(2, '0');
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k: string) => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));

export const shiftDay = (day: string, n: number) => { const d = fromKey(day); return toKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
/** the Monday of the week `day` is in */
export const weekStart = (day: string) => shiftDay(day, -((fromKey(day).getDay() + 6) % 7));
/** Monday to Sunday of the week `day` is in */
export const weekDays = (day: string) => { const mon = weekStart(day); return Array.from({ length: 7 }, (_, i) => shiftDay(mon, i)); };

/* ------------------------------------------------------------------ reading a plan */

export const isFast = (m: Meal) => m.note === FAST_NOTE;
export const isFastingDay = (p: DayPlan | undefined) => !!p && SLOTS.some(s => p[s]?.some(isFast));
/** the meals in a slot that are food (the fasting marker isn't) */
export const slotMeals = (p: DayPlan | undefined, s: MealSlot) => (p?.[s] ?? []).filter(m => !isFast(m));
export const dayIsEmpty = (p: DayPlan | undefined) => !p || SLOTS.every(s => !(p[s]?.length));

/** a meal as a new copy, with a new id */
const copyMeal = (m: Meal, newId: () => string): Meal => ({ ...m, id: newId() });

/** drops empty slots, and the day itself when nothing is left */
export function tidyDays(days: Record<string, DayPlan>, day: string, p: DayPlan): Record<string, DayPlan> {
  const out: DayPlan = {};
  for (const [k, v] of Object.entries(p)) if (Array.isArray(v) ? v.length : v != null) (out as Record<string, unknown>)[k] = v;
  const next = { ...days };
  if (Object.keys(out).length) next[day] = out; else delete next[day];
  return next;
}

/**
 * Copies the week starting `fromMonday` onto the week starting `toMonday`. A day with something
 * planned replaces the same weekday in the target; an empty day leaves the target day alone.
 * Every copied meal gets a new id. Returns the new days and how many days were copied.
 */
export function copyWeek(days: Record<string, DayPlan>, fromMonday: string, toMonday: string, newId: () => string = uid) {
  const next = { ...days };
  let copied = 0;
  for (let i = 0; i < 7; i++) {
    const src = days[shiftDay(fromMonday, i)];
    if (dayIsEmpty(src)) continue;
    const dst: DayPlan = {};
    for (const s of SLOTS) if (src![s]?.length) dst[s] = src![s]!.map(m => copyMeal(m, newId));
    next[shiftDay(toMonday, i)] = dst;
    copied++;
  }
  return { days: next, copied };
}

/** the names planned most lately, newest first, no repeats (case ignored): for "Recent" in the picker */
export function recentMeals(days: Record<string, DayPlan>, limit = 12): Meal[] {
  const out: Meal[] = [];
  const seen = new Set<string>();
  for (const day of Object.keys(days).sort().reverse()) {
    for (const s of SLOTS) for (const m of days[day][s] ?? []) {
      const k = m.name.trim().toLowerCase();
      if (isFast(m) || !k || seen.has(k)) continue;
      seen.add(k);
      out.push(m);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ groceries */

/** how two ingredient names are compared: case, spaces and plurals ignored ("Tomatoes" = "tomato") */
export function itemKey(name: string) {
  let k = name.trim().toLowerCase().replace(/\s+/g, ' ');
  if (k.length > 4 && k.endsWith('oes')) k = k.slice(0, -2);
  else if (k.length > 3 && k.endsWith('s') && !k.endsWith('ss') && !k.endsWith('leaves') && !k.endsWith('seeds') && !k.endsWith('vegetables') && !k.endsWith('greens')) k = k.slice(0, -1);
  return k;
}

/** which shop aisle an ingredient is in: the known list first, then words in it, then Other */
export function aisleOf(name: string): Aisle {
  const n = name.trim().toLowerCase();
  const known = AISLE_OF[n] ?? AISLE_OF[itemKey(n)];
  if (known) return known;
  for (const [re, a] of AISLE_HINTS) if (re.test(n)) return a;
  return 'other';
}

/** the ingredients of one planned meal: your dish's, or the built-in food's */
export function mealIngredients(m: Meal, dishes: Dish[]): string[] {
  if (isFast(m)) return [];
  const dish = m.dishId ? dishes.find(d => d.id === m.dishId) : undefined;
  if (dish) return dish.ingredients;
  return foodById(m.foodId)?.ingredients ?? [];
}

export type NeededItem = { name: string; cat: Aisle; from: string };

/** everything the planned meals on these days need, once each, in the order first met; `from` is the first dish that needs it */
export function neededFor(plan: Pick<MealPlan, 'days' | 'dishes'>, days: string[]): NeededItem[] {
  const out: NeededItem[] = [];
  const seen = new Set<string>();
  for (const day of days) for (const s of SLOTS) for (const m of plan.days[day]?.[s] ?? []) {
    for (const raw of mealIngredients(m, plan.dishes)) {
      const name = raw.trim();
      const k = itemKey(name);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push({ name, cat: aisleOf(name), from: m.name });
    }
  }
  return out;
}

/**
 * Puts what's needed onto the list (with a capital letter, as people write a list). Something already on it and not ticked is left as it is;
 * something ticked off earlier (bought last time) is un-ticked, since it's needed again.
 * Returns the new list, and how many were added and put back.
 */
export function mergeGroceries(list: Grocery[], needed: NeededItem[], newId: () => string = uid) {
  const next = list.map(g => ({ ...g }));
  const at = new Map(next.map((g, i) => [itemKey(g.name), i]));
  let added = 0, again = 0;
  for (const n of needed) {
    const i = at.get(itemKey(n.name));
    if (i == null) {
      next.push({ id: newId(), name: n.name.charAt(0).toUpperCase() + n.name.slice(1), cat: n.cat, done: false, from: n.from });
      at.set(itemKey(n.name), next.length - 1);
      added++;
    } else if (next[i].done) {
      next[i] = { ...next[i], done: false };
      again++;
    }
  }
  return { list: next, added, again };
}

/** the list in aisle order (vegetables, dal and grains, dairy, spices, other); within an aisle, as added */
export function groupGroceries(list: Grocery[]): { aisle: Aisle; items: Grocery[] }[] {
  const by = new Map<Aisle, Grocery[]>(AISLES.map(a => [a, []]));
  for (const g of list) {
    const a = (AISLES as string[]).includes(g.cat ?? '') ? (g.cat as Aisle) : aisleOf(g.name);
    by.get(a)!.push(g);
  }
  return AISLES.map(aisle => ({ aisle, items: by.get(aisle)! })).filter(x => x.items.length);
}

/** the list as plain text to share or copy: still-to-buy only, by aisle; `name` translates an aisle's name */
export function groceryText(list: Grocery[], title: string, name: (a: Aisle) => string = a => a) {
  const left = list.filter(g => !g.done);
  const lines = [title];
  for (const g of groupGroceries(left)) {
    lines.push('', name(g.aisle));
    for (const it of g.items) lines.push(`- ${it.name}${it.qty ? ` (${it.qty})` : ''}`);
  }
  return lines.join('\n');
}

/* ------------------------------------------------------------------ search */

/** search the built-in foods: English, Hindi (Devanagari) and other spellings, by start of a word first */
export function searchFoods<T extends { name: string; hi: string; alt?: string[] }>(foods: T[], q: string): T[] {
  const s = q.trim().toLowerCase();
  if (!s) return foods;
  const score = (f: T) => {
    const words = [f.name, f.hi, ...(f.alt ?? [])].map(w => w.toLowerCase());
    if (words.some(w => w === s)) return 3;
    if (words.some(w => w.startsWith(s) || w.split(/[\s,-]+/).some(p => p.startsWith(s)))) return 2;
    if (words.some(w => w.includes(s))) return 1;
    return 0;
  };
  return foods.map(f => [f, score(f)] as const).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

/* ------------------------------------------------------------------ the meal log ("Ate this") */

/** the log entry that says a planned meal was eaten that day, if there is one */
export function eatenEntry(log: MealLog, day: string, slot: MealSlot, m: Meal): LogEntry | undefined {
  const name = m.name.trim().toLowerCase();
  return (log.days?.[day] ?? []).find(e => e.meal === slot && (m.foodId ? e.foodId === m.foodId : e.food.trim().toLowerCase() === name));
}

export function logEntryFor(m: Meal, slot: MealSlot, at: number, id: string): LogEntry {
  return { id, food: m.name, ...(m.foodId ? { foodId: m.foodId } : {}), portion: 1, kcal: 0, protein: 0, carbs: 0, fat: 0, meal: slot, at };
}

/* ================================================================== the store */

export const MEALPLAN = createStore<MealPlan>('mypaperday.mealplan.v1', { days: {}, dishes: [], groceries: [] });
export const useMealPlan = MEALPLAN.use;
export const MEAL_LOG = createStore<MealLog>('mypaperday.meals.v1', { days: {} });
export const useMealLog = MEAL_LOG.use;

/** a store value with lists that are always lists, whatever was saved */
const safe = (p: MealPlan): MealPlan => ({
  ...p, days: p.days && typeof p.days === 'object' ? p.days : {},
  dishes: Array.isArray(p.dishes) ? p.dishes : [], groceries: Array.isArray(p.groceries) ? p.groceries : [],
});
export const readPlan = () => safe(MEALPLAN.get());
const setPlan = (f: (p: MealPlan) => MealPlan) => MEALPLAN.set(p => f(safe(p)));

/** Undo for anything below: puts the whole plan back as it was (only the parts this action changed) */
type Undo = () => void;
const snapshotDays = (keys: string[]): Undo => {
  const before = Object.fromEntries(keys.map(k => [k, readPlan().days[k]]));
  return () => setPlan(p => {
    const days = { ...p.days };
    for (const k of keys) { if (before[k]) days[k] = before[k]!; else delete days[k]; }
    return { ...p, days };
  });
};

export function addMeal(day: string, slot: MealSlot, m: Omit<Meal, 'id'>): Meal {
  offerCard('meals');
  const meal: Meal = { id: uid(), ...m, name: m.name.trim() };
  setPlan(p => ({ ...p, days: tidyDays(p.days, day, { ...p.days[day], [slot]: [...(p.days[day]?.[slot] ?? []), meal] }) }));
  return meal;
}

export function removeMeal(day: string, slot: MealSlot, id: string): Undo {
  const undo = snapshotDays([day]);
  setPlan(p => ({ ...p, days: tidyDays(p.days, day, { ...p.days[day], [slot]: (p.days[day]?.[slot] ?? []).filter(m => m.id !== id) }) }));
  return undo;
}

export function clearDay(day: string): Undo {
  const undo = snapshotDays([day]);
  setPlan(p => { const days = { ...p.days }; delete days[day]; return { ...p, days }; });
  return undo;
}

/** marks or unmarks a fasting day; other meals planned that day stay (fasting food is still food) */
export function setFasting(day: string, on: boolean): Undo {
  const undo = snapshotDays([day]);
  setPlan(p => {
    const cur = p.days[day] ?? {};
    const out: DayPlan = {};
    for (const s of SLOTS) if (cur[s]) out[s] = cur[s]!.filter(m => !isFast(m));
    if (on) out.breakfast = [{ id: uid(), name: FAST_NAME, note: FAST_NOTE }, ...(out.breakfast ?? [])];
    return { ...p, days: tidyDays(p.days, day, { ...cur, ...out }) };
  });
  return undo;
}

/** copies last week's menu onto the week starting `monday` */
export function copyLastWeek(monday: string): { copied: number; undo: Undo } {
  const undo = snapshotDays(weekDays(monday));
  const r = copyWeek(readPlan().days, shiftDay(monday, -7), monday);
  if (r.copied) setPlan(p => ({ ...p, days: r.days }));
  return { copied: r.copied, undo };
}

/* ---- your dishes */

const cleanList = (xs: string[]) => {
  const seen = new Set<string>();
  return xs.map(x => x.trim()).filter(x => { const k = itemKey(x); if (!k || seen.has(k)) return false; seen.add(k); return true; });
};

export function saveDish(d: { id?: string; name: string; ingredients: string[]; tags?: string[] }): Dish {
  const dish: Dish = { id: d.id ?? uid(), name: d.name.trim(), ingredients: cleanList(d.ingredients), ...(d.tags?.length ? { tags: cleanList(d.tags) } : {}) };
  setPlan(p => {
    const i = p.dishes.findIndex(x => x.id === dish.id);
    if (i < 0) return { ...p, dishes: [...p.dishes, dish] };
    const dishes = [...p.dishes];
    dishes[i] = { ...dishes[i], ...dish };
    if (!d.tags?.length) delete dishes[i].tags;
    return { ...p, dishes };
  });
  return dish;
}

/** removes a dish; meals already planned with it keep their name */
export function deleteDish(id: string): Undo | null {
  const p0 = readPlan();
  const i = p0.dishes.findIndex(d => d.id === id);
  if (i < 0) return null;
  const gone = p0.dishes[i];
  setPlan(p => ({ ...p, dishes: p.dishes.filter(d => d.id !== id) }));
  return () => setPlan(p => (p.dishes.some(d => d.id === id) ? p : { ...p, dishes: [...p.dishes.slice(0, i), gone, ...p.dishes.slice(i)] }));
}

/* ---- the shopping list */

const snapshotGroceries = (): Undo => { const before = readPlan().groceries; return () => setPlan(p => ({ ...p, groceries: before })); };

export function addGrocery(name: string, qty?: string): Grocery | null {
  const n = name.trim();
  if (!n) return null;
  const existing = readPlan().groceries.find(g => itemKey(g.name) === itemKey(n));
  if (existing) {
    if (existing.done || (qty && qty !== existing.qty)) setPlan(p => ({ ...p, groceries: p.groceries.map(g => (g.id === existing.id ? { ...g, done: false, ...(qty ? { qty } : {}) } : g)) }));
    return existing;
  }
  const g: Grocery = { id: uid(), name: n, cat: aisleOf(n), done: false, ...(qty?.trim() ? { qty: qty.trim() } : {}) };
  setPlan(p => ({ ...p, groceries: [...p.groceries, g] }));
  return g;
}

export const toggleGrocery = (id: string) => setPlan(p => ({ ...p, groceries: p.groceries.map(g => (g.id === id ? { ...g, done: !g.done } : g)) }));

export function removeGrocery(id: string): Undo {
  const undo = snapshotGroceries();
  setPlan(p => ({ ...p, groceries: p.groceries.filter(g => g.id !== id) }));
  return undo;
}

export function clearTicked(): { n: number; undo: Undo } {
  const undo = snapshotGroceries();
  const n = readPlan().groceries.filter(g => g.done).length;
  if (n) setPlan(p => ({ ...p, groceries: p.groceries.filter(g => !g.done) }));
  return { n, undo };
}

/** "Make grocery list for this week": what the week's meals need, merged into the list */
export function makeGroceryList(monday: string): { added: number; again: number; needed: number; undo: Undo } {
  const undo = snapshotGroceries();
  const p = readPlan();
  const needed = neededFor(p, weekDays(monday));
  const r = mergeGroceries(p.groceries, needed);
  if (r.added || r.again) setPlan(q => ({ ...q, groceries: r.list }));
  return { added: r.added, again: r.again, needed: needed.length, undo };
}

/* ---- "Ate this" */

/** ticks a planned meal as eaten (adds it to the meal log), or unticks it (takes that entry out) */
export function setAte(day: string, slot: MealSlot, m: Meal, ate: boolean) {
  MEAL_LOG.set(log => {
    const days = { ...(log.days && typeof log.days === 'object' ? log.days : {}) };
    const list = Array.isArray(days[day]) ? days[day] : [];
    const had = eatenEntry({ days }, day, slot, m);
    if (ate === !!had) return log;
    days[day] = ate ? [...list, logEntryFor(m, slot, Date.now(), uid())] : list.filter(e => e !== had);
    if (!days[day].length) delete days[day];
    return { ...log, days };
  });
}
