'use client';
/**
 * Tools: the Inbox, Lists, Projects, People, Wishlist, Subscriptions, Rewards, Memories and Draw.
 *
 * The phone app writes these keys (all synced, as every `mypaperday.*` key is) and the website reads and
 * writes the very same shapes. The rules every key follows:
 *   - fields this file does not know are kept, on items and on the store itself;
 *   - items are matched by `id`;
 *   - dates are 'YYYY-MM-DD', `createdAt` / `updatedAt` milliseconds;
 *   - totals and progress are worked out when shown, never stored;
 *   - an item that doesn't look right is skipped when reading but never deleted: every change below
 *     works on the raw stored value and passes such items through untouched;
 *   - photos never sync: an item says `hasPhoto: true` and the picture stays on the phone that took it.
 *
 *   mypaperday.inbox.v1     [{id, text ≤500, createdAt, hasPhoto?}]                      oldest first
 *   mypaperday.lists.v1     [{id, name ≤60, createdAt, items:[{id, text ≤120, done}]}]
 *   mypaperday.projects.v1  [{id, name ≤40, color: gold|green|coral|teal|purple, createdAt, archived?}]
 *   mypaperday.people.v1    [{id, name ≤60, createdAt, dates:[{id, kind, date, label?, time?}]}]
 *   mypaperday.wishlist.v1  [{id, name, createdAt, amt? (whole rupees), cat?, jar?, got?}]
 *   mypaperday.money.v1     bills[].tag = 'subscription'                                  (lib/money.ts)
 *   mypaperday.rewards.v1   {show?: firstseed|bookworm|earlybird|storyteller|firstbloom}
 *   mypaperday.memories.v1  {list:[{id, text ≤300, date, hasPhoto?, createdAt}], show?: id}
 *   mypaperday.drawings.v1  {list:[{id, title, w, h, strokes:[{c, s, p:[x,y,…]}], note?, createdAt, updatedAt}]}
 *
 * The Vault (Papers) is phone-only by design and has nothing here.
 * The top of the file is pure (tested in lib/tools.test.ts); the stores are at the foot.
 */
import { createStore } from './store';
import { nextYearly } from './tracking';
import { parseRupees, type Bill, type Money } from './money';

/* ================================================================== shared readers */

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const asObj = (v: unknown): Raw => (isObj(v) ? v : {});
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown, or = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);
const hasText = (v: unknown) => typeof v === 'string' && v.trim() !== '';
export const isDayKey = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** a note-style id: time, then a little randomness */
export const toolId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const pad = (n: number) => String(n).padStart(2, '0');
/** the local day of a moment, 'YYYY-MM-DD' */
export const dayOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const utc = (k: string) => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
/** whole days from a to b */
export const daysFrom = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 864e5);
const addDay = (k: string, n: number) => dayOf(new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10) + n).getTime());

/** a map over one item in a raw list, matched by id; everything else (invalid items too) passes through */
const patchIn = (list: unknown, id: string, f: (x: Raw) => Raw | null): unknown[] =>
  asList(list).flatMap(x => (isObj(x) && x.id === id ? (f({ ...x }) ?? []) : [x]));
const without = (list: unknown, id: string) => asList(list).filter(x => !(isObj(x) && x.id === id));

/** the notes the planner keeps (tackday.notes.v1), as much as Tools needs of them */
export type NoteLike = {
  id: string; text: string; date: string; time?: string; done: boolean; color?: string;
  project?: string; sample?: boolean; occ?: string; repeat?: unknown; doneOn?: string[]; drawing?: string;
  [k: string]: unknown;
};

/* ================================================================== Inbox */

export const INBOX_MAX = 500;
export type InboxItem = { id: string; text: string; createdAt: number; hasPhoto: boolean; raw: Raw };

/** the items that look right (a string id, and words or a photo), oldest first as stored */
export function inboxItems(saved: unknown): InboxItem[] {
  return asList(saved).filter((x): x is Raw => isObj(x) && typeof x.id === 'string' && (hasText(x.text) || x.hasPhoto === true))
    .map(x => ({ id: x.id as string, text: str(x.text), createdAt: Math.round(num(x.createdAt)), hasPhoto: x.hasPhoto === true, raw: x }));
}
/** drops something in; nothing is added for blank words */
export function addInboxItem(saved: unknown, text: string, now: number, id = toolId()): unknown[] {
  const t = cut(text.trim(), INBOX_MAX);
  if (!t) return asList(saved);
  return [...asList(saved), { id, text: t, createdAt: now }];
}
export function updateInboxText(saved: unknown, id: string, text: string): unknown[] {
  const t = cut(text.trim(), INBOX_MAX);
  return patchIn(saved, id, x => (t || x.hasPhoto === true ? { ...x, text: t } : x));
}
export const removeInboxItem = (saved: unknown, id: string) => without(saved, id);
/** puts an item back where it was (for Undo) */
export function restoreAt(saved: unknown, item: unknown, i: number): unknown[] {
  const l = asList(saved);
  if (isObj(item) && l.some(x => isObj(x) && x.id === item.id)) return l;
  return [...l.slice(0, i), item, ...l.slice(i)];
}

const AMOUNT_RE = /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(?:₹|rs\.?|rupees?|inr)\b|(?<![\d:.,])(\d[\d,]*(?:\.\d{1,2})?)(?![\d:])\b/gi;
/** the amount in paise "₹450 for lunch" or "lunch 450 rs" mentions: a marked amount first, else the largest bare number */
export function guessPaise(text: string): number | null {
  let bare: number | null = null;
  for (const m of text.matchAll(AMOUNT_RE)) {
    const marked = m[1] ?? m[2];
    if (marked != null) { const v = parseRupees(marked); if (v != null) return v; }
    else if (m[3] != null) { const v = parseRupees(m[3]); if (v != null && (bare == null || v > bare)) bare = v; }
  }
  return bare;
}
const CAT_WORDS: [string, string[]][] = [
  ['Food', ['lunch', 'dinner', 'breakfast', 'coffee', 'tea', 'chai', 'snack', 'food', 'restaurant', 'cafe', 'pizza', 'zomato', 'swiggy', 'meal']],
  ['Groceries', ['grocer', 'vegetable', 'veggies', 'milk', 'fruit', 'blinkit', 'zepto', 'bigbasket', 'kirana']],
  ['Travel', ['cab', 'uber', 'ola', 'taxi', 'auto', 'metro', 'train', 'bus', 'flight', 'petrol', 'fuel', 'parking', 'toll']],
  ['Bills', ['bill', 'recharge', 'electricity', 'rent', 'wifi', 'internet', 'phone']],
  ['Shopping', ['shirt', 'shoes', 'clothes', 'amazon', 'flipkart', 'myntra', 'gift', 'shopping']],
  ['Health', ['medicine', 'doctor', 'pharmacy', 'chemist', 'gym', 'clinic']],
  ['Home', ['plumber', 'repair', 'furniture', 'cleaning', 'maid', 'home']],
  ['Fun', ['movie', 'cinema', 'game', 'concert', 'netflix', 'party']],
];
/** the category the words point to, among the person's own categories, or null */
export function guessCat(text: string, cats: string[]): string | null {
  const low = text.toLowerCase();
  for (const [cat, ws] of CAT_WORDS) {
    if (!ws.some(w => low.includes(w))) continue;
    const c = cats.find(x => x.toLowerCase() === cat.toLowerCase());
    if (c) return c;
  }
  return null;
}
export type MealSlotName = 'breakfast' | 'lunch' | 'dinner' | 'snack';
/** the meal the words name, else the one around the time it was dropped in */
export function guessMeal(text: string, at: number): MealSlotName {
  const low = text.toLowerCase();
  if (low.includes('breakfast')) return 'breakfast';
  if (low.includes('lunch')) return 'lunch';
  if (low.includes('dinner') || low.includes('supper')) return 'dinner';
  if (low.includes('snack')) return 'snack';
  const h = new Date(at).getHours();
  return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h >= 18 ? 'dinner' : 'snack';
}
/** the words without the amount ("₹450 for lunch" → "for lunch"), for a spend's note or a meal's name */
export const withoutAmount = (text: string) => text
  .replace(/(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?/gi, '')
  .replace(/[\d,]+(?:\.\d{1,2})?\s*(?:₹|rs\.?|rupees?|inr)\b/gi, '')
  .replace(/\s+/g, ' ').trim();

/** what "Sort" should pick first: an expense when there's an amount (or only a photo), else a note */
export const defaultSort = (i: Pick<InboxItem, 'text'>): 'expense' | 'note' => (!i.text.trim() || guessPaise(i.text) != null ? 'expense' : 'note');

/** the meal-log entry an inbox item becomes (mypaperday.meals.v1): nothing guessed, so every nutrient is 0 */
export function inboxMealEntry(item: Pick<InboxItem, 'text' | 'createdAt'>, now: number, id = toolId()) {
  const words = withoutAmount(item.text);
  const food = cut(words || item.text.trim(), 80);
  return { id, food, portion: 1, kcal: 0, protein: 0, carbs: 0, fat: 0, meal: guessMeal(item.text, item.createdAt || now), at: now };
}
/** a meal log with one entry added to a day (other days, fields and entries kept) */
export function addMealEntry(log: unknown, day: string, entry: Raw): Raw {
  const l = asObj(log);
  const days = { ...asObj(l.days) };
  days[day] = [...asList(days[day]), entry];
  return { ...l, days };
}
export function removeMealEntry(log: unknown, day: string, id: string): Raw {
  const l = asObj(log);
  const days = { ...asObj(l.days) };
  const rest = without(days[day], id);
  if (rest.length) days[day] = rest; else delete days[day];
  return { ...l, days };
}

/* ================================================================== Lists */

export const LIST_NAME_MAX = 60;
export const LIST_ITEM_MAX = 120;
export type ListItem = { id: string; text: string; done: boolean };
export type Checklist = { id: string; name: string; createdAt: number; items: ListItem[] };

export function checklists(saved: unknown): Checklist[] {
  return asList(saved).filter((x): x is Raw => isObj(x) && typeof x.id === 'string' && hasText(x.name)).map(x => ({
    id: x.id as string, name: x.name as string, createdAt: num(x.createdAt),
    items: asList(x.items).filter((i): i is Raw => isObj(i) && typeof i.id === 'string' && hasText(i.text))
      .map(i => ({ id: i.id as string, text: i.text as string, done: i.done === true })),
  }));
}
export function addList(saved: unknown, name: string, now: number, id = toolId()): unknown[] {
  const n = cut(name.trim(), LIST_NAME_MAX);
  if (!n) return asList(saved);
  return [...asList(saved), { id, name: n, createdAt: now, items: [] }];
}
export function renameList(saved: unknown, id: string, name: string): unknown[] {
  const n = cut(name.trim(), LIST_NAME_MAX);
  return n ? patchIn(saved, id, l => ({ ...l, name: n })) : asList(saved);
}
export const removeList = (saved: unknown, id: string) => without(saved, id);
const patchItems = (saved: unknown, listId: string, f: (items: unknown[]) => unknown[]) => patchIn(saved, listId, l => ({ ...l, items: f(asList(l.items)) }));
export function addListItem(saved: unknown, listId: string, text: string, id = toolId()): unknown[] {
  const t = cut(text.trim(), LIST_ITEM_MAX);
  return t ? patchItems(saved, listId, items => [...items, { id, text: t, done: false }]) : asList(saved);
}
export const toggleListItem = (saved: unknown, listId: string, itemId: string) =>
  patchItems(saved, listId, items => patchIn(items, itemId, i => ({ ...i, done: i.done !== true })));
export function renameListItem(saved: unknown, listId: string, itemId: string, text: string): unknown[] {
  const t = cut(text.trim(), LIST_ITEM_MAX);
  return t ? patchItems(saved, listId, items => patchIn(items, itemId, i => ({ ...i, text: t }))) : asList(saved);
}
export const removeListItem = (saved: unknown, listId: string, itemId: string) => patchItems(saved, listId, items => without(items, itemId));
/** takes the ticked items off a list */
export const clearDone = (saved: unknown, listId: string) => patchItems(saved, listId, items => items.filter(i => !(isObj(i) && i.done === true)));
/** moves an item one place up (-1) or down (+1) among the items that show; anything hidden keeps its spot */
export function moveListItem(saved: unknown, listId: string, itemId: string, by: -1 | 1): unknown[] {
  return patchItems(saved, listId, items => {
    const shown = items.map((x, i) => (isObj(x) && typeof x.id === 'string' && hasText(x.text) ? i : -1)).filter(i => i >= 0);
    const k = shown.findIndex(i => (items[i] as Raw).id === itemId);
    const j = k + by;
    if (k < 0 || j < 0 || j >= shown.length) return items;
    const next = [...items];
    [next[shown[k]], next[shown[j]]] = [next[shown[j]], next[shown[k]]];
    return next;
  });
}

/* ================================================================== Projects */

export const PROJECT_NAME_MAX = 40;
export const PROJECT_COLORS = ['gold', 'green', 'coral', 'teal', 'purple'] as const;
export type ProjectColor = (typeof PROJECT_COLORS)[number];
export type ProjectMeta = { id: string; name: string; color: ProjectColor; archived: boolean; createdAt: number };
export type Project = { key: string; name: string; meta: ProjectMeta | null; color: ProjectColor; archived: boolean; notes: NoteLike[]; done: number; total: number; frac: number };

/** a note's `project` against a project's name: outer spaces and case don't count */
export const projectKey = (name: string) => name.trim().toLowerCase();
export function projectMetas(saved: unknown): ProjectMeta[] {
  return asList(saved).filter((x): x is Raw => isObj(x) && typeof x.id === 'string' && hasText(x.name)).map(x => ({
    id: x.id as string, name: (x.name as string).trim(), createdAt: num(x.createdAt), archived: x.archived === true,
    color: (PROJECT_COLORS as readonly string[]).includes(str(x.color)) ? (x.color as ProjectColor) : 'gold',
  }));
}
/** a project's milestones count: not blank, not a sample, not a copy handed out for one day of a series */
export const isMilestone = (n: NoteLike) => !!n.text?.trim() && !n.sample && n.occ == null;

/**
 * Every project: the stored ones in their order, then names found only on notes (alphabetically, in gold).
 * Progress is done ÷ total of its milestone notes.
 */
export function projectsFrom(saved: unknown, notes: NoteLike[]): Project[] {
  const byKey = new Map<string, NoteLike[]>();
  const names = new Map<string, string>();
  for (const n of notes) {
    const p = (n.project ?? '').trim();
    if (!p || !isMilestone(n)) continue;
    const k = projectKey(p);
    byKey.set(k, [...(byKey.get(k) ?? []), n]);
    if (!names.has(k)) names.set(k, p);
  }
  const make = (key: string, name: string, meta: ProjectMeta | null): Project => {
    const ns = sortMilestones(byKey.get(key) ?? []);
    const done = ns.filter(n => n.done).length;
    return { key, name, meta, color: meta?.color ?? 'gold', archived: meta?.archived ?? false, notes: ns, done, total: ns.length, frac: ns.length ? done / ns.length : 0 };
  };
  const out: Project[] = [];
  const seen = new Set<string>();
  for (const m of projectMetas(saved)) {
    const k = projectKey(m.name);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(make(k, m.name, m));
  }
  for (const k of [...names.keys()].filter(k => !seen.has(k)).sort()) out.push(make(k, names.get(k)!, null));
  return out;
}
/** dated notes by date and time, then undated ones, otherwise as they were */
function sortMilestones(l: NoteLike[]) {
  const k = (n: NoteLike) => (n.date ? `${n.date} ${n.time || '99'}` : '9999-99-99');
  return l.map((n, i) => ({ n, i })).sort((a, b) => k(a.n).localeCompare(k(b.n)) || a.i - b.i).map(x => x.n);
}
export function addProject(saved: unknown, name: string, color: ProjectColor, now: number, id = toolId()): unknown[] {
  const n = cut(name.trim(), PROJECT_NAME_MAX);
  if (!n || projectMetas(saved).some(m => projectKey(m.name) === projectKey(n))) return asList(saved);
  return [...asList(saved), { id, name: n, color: PROJECT_COLORS.includes(color) ? color : 'gold', createdAt: now }];
}
/** sets a project's colour or archived flag; a project known only from notes gets an entry first */
export function setProject(saved: unknown, name: string, patch: { color?: ProjectColor; archived?: boolean }, now: number): unknown[] {
  let l = asList(saved);
  if (!projectMetas(l).some(m => projectKey(m.name) === projectKey(name))) l = addProject(l, name, 'gold', now);
  return l.map(x => {
    if (!(isObj(x) && typeof x.name === 'string' && projectKey(x.name) === projectKey(name))) return x;
    const m = { ...x };
    if (patch.color && PROJECT_COLORS.includes(patch.color)) m.color = patch.color;
    if (patch.archived === true) m.archived = true;
    if (patch.archived === false) delete m.archived;
    return m;
  });
}
/** why a new name can't be used: blank, or another project already has it */
export function projectNameProblem(saved: unknown, notes: NoteLike[], name: string, from?: string): 'blank' | 'taken' | null {
  const n = name.trim();
  if (!n) return 'blank';
  const k = projectKey(n);
  if (from != null && projectKey(from) === k) return null;
  return projectsFrom(saved, notes).some(p => p.key === k) ? 'taken' : null;
}
/** renames a project's entry (its notes are renamed with renameProjectNotes) */
export function renameProject(saved: unknown, from: string, to: string): unknown[] {
  const n = cut(to.trim(), PROJECT_NAME_MAX);
  if (!n) return asList(saved);
  return asList(saved).map(x => (isObj(x) && typeof x.name === 'string' && projectKey(x.name) === projectKey(from) ? { ...x, name: n } : x));
}
/** the notes to rewrite when a project is renamed: every note whose `project` matches, samples included */
export function renameProjectNotes(notes: NoteLike[], from: string, to: string): { id: string; project: string }[] {
  const n = cut(to.trim(), PROJECT_NAME_MAX);
  if (!n) return [];
  return notes.filter(x => typeof x.project === 'string' && projectKey(x.project) === projectKey(from)).map(x => ({ id: x.id, project: n }));
}

/* ================================================================== People */

export const PERSON_NAME_MAX = 60;
export const DATE_KINDS = ['birthday', 'anniversary', 'yearly', 'plan'] as const;
export type DateKind = (typeof DATE_KINDS)[number];
export type PersonDate = { id: string; kind: DateKind; date: string; label: string; time: string; yearly: boolean };
export type Person = { id: string; name: string; createdAt: number; dates: PersonDate[] };
export type Upcoming = { person: Person; date: PersonDate; day: string; days: number };

const TIME_RE = /^\d{2}:\d{2}$/;
export function peopleList(saved: unknown): Person[] {
  return asList(saved).filter((x): x is Raw => isObj(x) && typeof x.id === 'string' && hasText(x.name)).map(x => ({
    id: x.id as string, name: x.name as string, createdAt: num(x.createdAt),
    dates: asList(x.dates).filter((d): d is Raw => isObj(d) && typeof d.id === 'string' && isDayKey(d.date)).map(d => {
      const kind: DateKind = (DATE_KINDS as readonly string[]).includes(str(d.kind)) ? (d.kind as DateKind) : 'plan';
      return { id: d.id as string, kind, date: d.date as string, label: str(d.label).trim(), time: TIME_RE.test(str(d.time)) ? (d.time as string) : '', yearly: kind !== 'plan' };
    }),
  }));
}
/** the day a date next falls on from `today` (a yearly one comes round; 29 Feb is 28 Feb in other years), or null for a plan that has passed */
export function nextDay(d: Pick<PersonDate, 'date' | 'yearly'>, today: string): string | null {
  const day = d.yearly ? nextYearly(d.date, today) : d.date;
  return day >= today ? day : null;
}
/** every date from today on, soonest first (then by time, then by name) */
export function upcomingDates(saved: unknown, today: string): Upcoming[] {
  const out: Upcoming[] = [];
  for (const person of peopleList(saved)) for (const date of person.dates) {
    const day = nextDay(date, today);
    if (day) out.push({ person, date, day, days: daysFrom(today, day) });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || (a.date.time || '99').localeCompare(b.date.time || '99') || a.person.name.localeCompare(b.person.name));
}
export function addPerson(saved: unknown, name: string, now: number, id = toolId()): unknown[] {
  const n = cut(name.trim(), PERSON_NAME_MAX);
  return n ? [...asList(saved), { id, name: n, createdAt: now, dates: [] }] : asList(saved);
}
export function renamePerson(saved: unknown, id: string, name: string): unknown[] {
  const n = cut(name.trim(), PERSON_NAME_MAX);
  return n ? patchIn(saved, id, p => ({ ...p, name: n })) : asList(saved);
}
export const removePerson = (saved: unknown, id: string) => without(saved, id);
export function addPersonDate(saved: unknown, personId: string, d: { kind: DateKind; date: string; label?: string; time?: string }, id = toolId()): unknown[] {
  if (!isDayKey(d.date) || !DATE_KINDS.includes(d.kind)) return asList(saved);
  const label = cut((d.label ?? '').trim(), 60);
  return patchIn(saved, personId, p => ({
    ...p,
    dates: [...asList(p.dates), { id, kind: d.kind, date: d.date, ...(label ? { label } : {}), ...(d.time && TIME_RE.test(d.time) ? { time: d.time } : {}) }],
  }));
}
export const removePersonDate = (saved: unknown, personId: string, dateId: string) => patchIn(saved, personId, p => ({ ...p, dates: without(p.dates, dateId) }));

/* ================================================================== Wishlist */

export const WISH_NAME_MAX = 80;
export const WISH_CATS = ['Books', 'Home', 'Travel', 'Clothes', 'Gifts', 'Fun', 'Other'];
export type Wish = { id: string; name: string; createdAt: number; amt: number | null; cat: string; jar: string | null; got: boolean };
export function wishes(saved: unknown): Wish[] {
  return asList(saved).filter((x): x is Raw => isObj(x) && typeof x.id === 'string' && hasText(x.name)).map(x => ({
    id: x.id as string, name: x.name as string, createdAt: num(x.createdAt),
    amt: num(x.amt) > 0 ? Math.round(num(x.amt)) : null, cat: str(x.cat).trim(),
    jar: typeof x.jar === 'string' && x.jar ? x.jar : null, got: x.got === true,
  }));
}
/**
 * A linked jar's progress, in paise: the goal's `saved` against the wish's price (whole rupees × 100),
 * or against the goal's target when the wish has no price. Null with no jar, or a jar that is gone.
 */
export function wishProgress(w: Pick<Wish, 'jar' | 'amt'>, money: Pick<Money, 'goals'>): { saved: number; of: number; frac: number; jarName: string } | null {
  if (!w.jar) return null;
  const g = money.goals.find(x => x.id === w.jar);
  if (!g) return null;
  const of = w.amt != null ? w.amt * 100 : g.target;
  if (of <= 0) return null;
  const saved = Math.max(0, g.saved);
  return { saved, of, frac: Math.min(1, saved / of), jarName: g.name };
}
export function addWish(saved: unknown, w: { name: string; amt?: number | null; cat?: string; jar?: string | null }, now: number, id = toolId()): unknown[] {
  const n = cut(w.name.trim(), WISH_NAME_MAX);
  if (!n) return asList(saved);
  const c = (w.cat ?? '').trim();
  return [...asList(saved), { id, name: n, createdAt: now, ...(w.amt && w.amt > 0 ? { amt: Math.round(w.amt) } : {}), ...(c ? { cat: c } : {}), ...(w.jar ? { jar: w.jar } : {}) }];
}
/** changes a wish: an `amt` of 0 removes the price, '' removes a cat or jar; undefined leaves a field alone */
export function updateWish(saved: unknown, id: string, p: { name?: string; amt?: number; cat?: string; jar?: string; got?: boolean }): unknown[] {
  return patchIn(saved, id, x => {
    const w = { ...x };
    const put = (k: string, v: unknown) => { if (v == null) delete w[k]; else w[k] = v; };
    if (p.name != null && p.name.trim()) w.name = cut(p.name.trim(), WISH_NAME_MAX);
    if (p.amt != null) put('amt', p.amt > 0 ? Math.round(p.amt) : null);
    if (p.cat != null) put('cat', p.cat.trim() || null);
    if (p.jar != null) put('jar', p.jar || null);
    if (p.got != null) put('got', p.got ? true : null);
    return w;
  });
}
export const removeWish = (saved: unknown, id: string) => without(saved, id);

/* ================================================================== Subscriptions (bills tagged in Money) */

export const SUBSCRIPTION = 'subscription';
export const isSubscription = (b: Pick<Bill, 'tag'>) => b.tag === SUBSCRIPTION;
/** paise a month: monthly amounts plus a twelfth of yearly ones, rounded to the paisa; worked out, never stored */
export function monthlyTotal(bills: Pick<Bill, 'amt' | 'every'>[]): number {
  let t = 0;
  for (const b of bills) { const a = num(b.amt); t += b.every === 'year' ? a / 12 : a; }
  return Math.round(t);
}

/* ================================================================== Rewards */

export const KEEPSAKES = ['firstseed', 'bookworm', 'earlybird', 'storyteller', 'firstbloom'] as const;
export type KeepsakeId = (typeof KEEPSAKES)[number];
export type Keepsake = { id: KeepsakeId; have: number; target: number; earned: boolean };
/** days of desk-plant care for its flower */
export const BLOOM_DAYS = 12;

/**
 * Days the planner was cared for in the 60 days up to today: a note ticked, a habit kept by hand or a
 * journal line written (the phone's desk plant, today_desk.dart careDays). Sample notes don't count.
 */
export function careDays(today: string, d: { journal?: unknown; notes?: NoteLike[]; habits?: unknown }): number {
  const from = addDay(today, -59);
  const inRange = (k: string) => k >= from && k <= today;
  const days = new Set<string>();
  for (const k of Object.keys(asObj(d.journal))) if (isDayKey(k) && inRange(k)) days.add(k);
  for (const n of d.notes ?? []) {
    if (n.sample) continue;
    const ks = [...(Array.isArray(n.doneOn) ? n.doneOn : []), ...(n.done && n.repeat == null && n.date ? [n.date] : [])];
    for (const k of ks) if (typeof k === 'string' && inRange(k)) days.add(k);
  }
  const h = asObj(d.habits);
  const ids = asList(h.list).map(x => str(asObj(x).id)).filter(Boolean);
  const ticks = asObj(h.ticks);
  for (const [k, v] of Object.entries(ticks)) {
    if (!isDayKey(k) || !inRange(k)) continue;
    if (asList(v).some(id => typeof id === 'string' && ids.includes(id))) days.add(k);
  }
  return days.size;
}

/** the keepsakes, worked out from the data each time (never stored) */
export function keepsakes(d: { notes?: NoteLike[]; health?: unknown; routines?: unknown; journal?: unknown; pages?: unknown; careDays?: number }): Keepsake[] {
  const cap = (n: number, t: number) => Math.min(n, t);
  // First seed: a dated note that isn't a sample
  const planned = (d.notes ?? []).some(n => isObj(n) && n.sample !== true && !!str(n.date) && hasText(n.text));
  // Bookworm: days with pages read
  const read = Object.values(asObj(asObj(d.health).days)).filter(x => num(asObj(x).pages) > 0).length;
  // Early bird: a day with every morning step ticked
  const r = asObj(d.routines);
  const morning = asList(r.morning).map(i => asObj(i).id).filter((x): x is string => typeof x === 'string');
  const early = morning.length > 0 && Object.values(asObj(r.done)).some(ids => { const l = asList(ids); return morning.every(m => l.includes(m)); });
  // Storyteller: days written in the journal, a line or a page
  const written = new Set<string>();
  for (const src of [d.journal, d.pages]) for (const [k, v] of Object.entries(asObj(src))) if (hasText(v)) written.add(k);
  const care = Math.max(0, d.careDays ?? 0);
  const k = (id: KeepsakeId, have: number, target: number): Keepsake => ({ id, have, target, earned: have >= target });
  return [
    k('firstseed', planned ? 1 : 0, 1),
    k('bookworm', cap(read, 5), 5),
    k('earlybird', early ? 1 : 0, 1),
    k('storyteller', cap(written.size, 10), 10),
    k('firstbloom', cap(care, BLOOM_DAYS), BLOOM_DAYS),
  ];
}
/** the keepsake on show: the chosen one while it is earned, else the latest earned; null when none is */
export function shownKeepsake(saved: unknown, all: Keepsake[]): Keepsake | null {
  const earned = all.filter(k => k.earned);
  if (!earned.length) return null;
  return earned.find(k => k.id === asObj(saved).show) ?? earned[earned.length - 1];
}
export const showKeepsake = (saved: unknown, id: KeepsakeId): Raw => ({ ...asObj(saved), show: id });

/* ================================================================== Memories */

export const MEMORY_MAX = 300;
export type Memory = { id: string; text: string; date: string; hasPhoto: boolean; createdAt: number };
export type OnThisDay = { kind: 'line' | 'page' | 'memory'; date: string; text: string; id?: string };

const memStore = (saved: unknown): Raw => ({ list: [], ...asObj(saved) });
/** the memories that look right (an id and a day), newest day first */
export function memoryList(saved: unknown): Memory[] {
  return asList(memStore(saved).list).filter((m): m is Raw => isObj(m) && typeof m.id === 'string' && isDayKey(m.date))
    .map(m => ({ id: m.id as string, text: str(m.text), date: m.date as string, hasPhoto: m.hasPhoto === true, createdAt: num(m.createdAt) }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}
export function addMemory(saved: unknown, text: string, date: string, now: number, id = toolId()): Raw {
  const s = memStore(saved);
  const t = cut(text.trim(), MEMORY_MAX);
  if (!t || !isDayKey(date)) return s;
  return { ...s, list: [...asList(s.list), { id, text: t, date, createdAt: now }] };
}
export function updateMemory(saved: unknown, id: string, p: { text?: string; date?: string }): Raw {
  const s = memStore(saved);
  return { ...s, list: patchIn(s.list, id, m => ({ ...m, ...(p.text?.trim() ? { text: cut(p.text.trim(), MEMORY_MAX) } : {}), ...(isDayKey(p.date) ? { date: p.date } : {}) })) };
}
export function removeMemory(saved: unknown, id: string): Raw {
  const s = memStore(saved);
  const next: Raw = { ...s, list: without(s.list, id) };
  if (next.show === id) delete next.show;
  return next;
}
export const showMemory = (saved: unknown, id: string): Raw => ({ ...memStore(saved), show: id });
/** the memory to feature: the chosen one, else the newest with a photo, else the newest */
export function featuredMemory(saved: unknown): Memory | null {
  const l = memoryList(saved);
  if (!l.length) return null;
  const id = memStore(saved).show;
  return l.find(m => m.id === id) ?? l.find(m => m.hasPhoto) ?? l[0];
}
/** what happened on today's day and month in earlier years: journal lines, journal pages and memories, newest first */
export function onThisDay(today: string, d: { journal?: unknown; pages?: unknown; memories?: unknown }): OnThisDay[] {
  const md = today.slice(4);
  const earlier = (k: string) => isDayKey(k) && k.slice(4) === md && k < today;
  const out: OnThisDay[] = [];
  for (const [k, v] of Object.entries(asObj(d.journal))) if (earlier(k) && hasText(v)) out.push({ kind: 'line', date: k, text: (v as string).trim() });
  for (const [k, v] of Object.entries(asObj(d.pages))) if (earlier(k) && hasText(v)) out.push({ kind: 'page', date: k, text: (v as string).trim() });
  for (const m of memoryList(d.memories)) if (earlier(m.date)) out.push({ kind: 'memory', date: m.date, text: m.text, id: m.id });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/* ================================================================== Drawings */

export const INKS = { pen: '#1F2B4D', teal: '#1F5A63', coral: '#D3744B', honey: '#E9A23B' } as const;
export type Ink = keyof typeof INKS;
export const INK_NAMES = Object.keys(INKS) as Ink[];
export const MAX_DRAWING_CHARS = 120_000;
export const MAX_STORE_CHARS = 1_500_000;
export const SIMPLIFY = 0.8;
/** the drawing space a new drawing on the website uses (the phone's portrait pad) */
export const PAD_W = 360, PAD_H = 440;

export type Stroke = { c: Ink; s: number; p: number[] };
export type Drawing = { id: string; title: string; w: number; h: number; strokes: Stroke[]; note: string | null; createdAt: number; updatedAt: number };

type Pt = [number, number];
const segDist = (p: Pt, a: Pt, b: Pt) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (!len2) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
};
/** Ramer–Douglas–Peucker: the fewest points that stay within eps of the line drawn */
export function simplify(pts: Pt[], eps = SIMPLIFY): Pt[] {
  if (pts.length < 3) return [...pts];
  const keep = pts.map((_, i) => i === 0 || i === pts.length - 1);
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let far = -1, at = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist(pts[i], pts[a], pts[b]); if (d > far) { far = d; at = i; } }
    if (at > 0 && far > eps) { keep[at] = true; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
/** points simplified, rounded to whole numbers, repeats dropped, as a flat [x, y, x, y, …] */
export function packPoints(pts: Pt[]): number[] {
  const out: number[] = [];
  for (const [fx, fy] of simplify(pts)) {
    const x = Math.round(fx), y = Math.round(fy);
    if (out.length >= 2 && out[out.length - 2] === x && out[out.length - 1] === y) continue;
    out.push(x, y);
  }
  return out;
}
function strokeOf(raw: unknown): Stroke | null {
  const m = asObj(raw);
  const p = asList(m.p);
  const pts: number[] = [];
  for (let i = 0; i + 1 < p.length; i += 2) if (typeof p[i] === 'number' && typeof p[i + 1] === 'number') pts.push(p[i] as number, p[i + 1] as number);
  if (!pts.length) return null;
  return { c: INK_NAMES.includes(m.c as Ink) ? (m.c as Ink) : 'pen', s: typeof m.s === 'number' ? Math.min(24, Math.max(1, m.s)) : 3, p: pts };
}
const drawStore = (saved: unknown): Raw => ({ list: [], ...asObj(saved) });
/** the drawings that look right (an id), newest first */
export function drawingList(saved: unknown): Drawing[] {
  return asList(drawStore(saved).list).filter((d): d is Raw => isObj(d) && typeof d.id === 'string').map(d => ({
    id: d.id as string, title: str(d.title), w: num(d.w, PAD_W) || PAD_W, h: num(d.h, PAD_H) || PAD_H,
    strokes: asList(d.strokes).map(strokeOf).filter((s): s is Stroke => !!s),
    note: typeof d.note === 'string' ? d.note : null, createdAt: num(d.createdAt), updatedAt: num(d.updatedAt, num(d.createdAt)),
  })).sort((a, b) => b.updatedAt - a.updatedAt);
}
/** an SVG path for a stroke: straight segments (the caps and joins are round where it is drawn) */
export const strokePath = (p: number[]) => {
  if (p.length < 2) return '';
  let d = `M${p[0]} ${p[1]}`;
  if (p.length === 2) return `${d}l0 0`; // a dot
  for (let i = 2; i + 1 < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`;
  return d;
};
export type PutResult = { value: Raw; tooBig: null } | { value: null; tooBig: 'drawing' | 'store' };
/** adds or replaces (by id) a drawing, keeping fields this file doesn't know; refuses one that would be too big */
export function putDrawing(saved: unknown, d: { id: string; title: string; w: number; h: number; strokes: Stroke[]; note?: string | null }, now: number): PutResult {
  const s = drawStore(saved);
  const list = asList(s.list);
  const i = list.findIndex(x => isObj(x) && x.id === d.id);
  const old = i >= 0 ? asObj(list[i]) : {};
  const note = d.note ?? (typeof old.note === 'string' ? old.note : undefined);
  const item: Raw = {
    ...old, id: d.id, title: cut(d.title.trim(), 80), w: Math.round(d.w), h: Math.round(d.h),
    strokes: d.strokes.filter(st => st.p.length >= 2).map(st => ({ c: st.c, s: st.s, p: st.p })),
    ...(note ? { note } : {}),
    createdAt: typeof old.createdAt === 'number' ? old.createdAt : now, updatedAt: now,
  };
  if (JSON.stringify(item).length > MAX_DRAWING_CHARS) return { value: null, tooBig: 'drawing' };
  const next = { ...s, list: i >= 0 ? [...list.slice(0, i), item, ...list.slice(i + 1)] : [...list, item] };
  if (JSON.stringify(next).length > MAX_STORE_CHARS) return { value: null, tooBig: 'store' };
  return { value: next, tooBig: null };
}
/** how full one drawing is, 0..1+, for a gentle warning before it is too big */
export const drawingFullness = (d: { id: string; title: string; w: number; h: number; strokes: Stroke[] }) =>
  JSON.stringify({ ...d, note: 'xxxxxxxxxxxx', createdAt: 0, updatedAt: 0 }).length / MAX_DRAWING_CHARS;
export function removeDrawing(saved: unknown, id: string): Raw {
  const s = drawStore(saved);
  return { ...s, list: without(s.list, id) };
}
export function restoreDrawing(saved: unknown, item: unknown, i: number): Raw {
  const s = drawStore(saved);
  return { ...s, list: restoreAt(s.list, item, i) };
}
/** the words of the blue note that stands for a drawing on the Notes board */
export const drawingNoteText = (title: string, fallback = 'A drawing') => `✎ ${title.trim() ? cut(title.trim(), 120) : fallback}`;

/* ================================================================== the stores */

/** whatever JSON the phone or another tab saved: read only through the helpers above */
export type Saved = Record<string, unknown> | unknown[] | string | number | boolean | null;

export const INBOX = createStore<Saved>('mypaperday.inbox.v1', []);
export const LISTS = createStore<Saved>('mypaperday.lists.v1', []);
export const PROJECTS = createStore<Saved>('mypaperday.projects.v1', []);
export const PEOPLE = createStore<Saved>('mypaperday.people.v1', []);
export const WISHLIST = createStore<Saved>('mypaperday.wishlist.v1', []);
export const REWARDS = createStore<Saved>('mypaperday.rewards.v1', {});
export const MEMORIES = createStore<Saved>('mypaperday.memories.v1', { list: [] });
export const DRAWINGS = createStore<Saved>('mypaperday.drawings.v1', { list: [] });
