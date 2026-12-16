'use client';
/**
 * Personal money: what you spent, a monthly budget, bills to pay and savings goals.
 *
 * Saved under `mypaperday.money.v1`, so it syncs to your account like everything else.
 * The phone app reads and writes the same key with the same shape, so keep `Money` exactly as it is.
 * Every amount is a whole number of paise (₹1 = 100 paise): no floating-point sums, ever.
 */
import { createStore, uid } from './store';
import { offerCard } from './today';

export type Spend = {
  id: string; day: string; amt: number; cat: string; note?: string; at: number;
  /** the trip this was spent on (a trip id, for the trip planner); kept as it is through edits */
  trip?: string;
};
export type Bill = {
  id: string; name: string; amt: number;
  /** day of the month, 1-31; in a shorter month it falls on the last day */
  due: number;
  /** the months paid, as 'YYYY-MM' */
  paid: string[];
  every?: 'month' | 'year';
  /** 1-12, when yearly */
  month?: number;
  /** 'subscription' marks a bill shown on Tools › Subscriptions; kept as it is through edits */
  tag?: 'subscription';
};
export type GoalAdd = { day: string; amt: number };
export type Goal = { id: string; name: string; target: number; saved: number; adds: GoalAdd[] };
export type Money = { budget?: number; cats: string[]; spends: Spend[]; bills: Bill[]; goals: Goal[] };

export const DEFAULT_CATS = ['Food', 'Groceries', 'Travel', 'Bills', 'Shopping', 'Health', 'Home', 'Fun', 'Other'];
export const BUDGET_SUGGESTIONS = [1_000_000, 2_000_000, 3_000_000]; // ₹10,000 / ₹20,000 / ₹30,000 in paise
/** the largest amount we accept: ₹10 crore */
export const MAX_PAISE = 10_000_000_000;

/* ------------------------------------------------------------------ rupees and paise */

/** Groups digits the Indian way: 1234567 → "12,34,567". */
export function groupIN(n: number): string {
  const s = String(Math.trunc(Math.abs(n)));
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/** 125050 → "₹1,250.50"; 120000 → "₹1,200" (no paise when the amount is whole rupees). */
export function formatRupees(paise: number, opts: { sign?: boolean } = {}): string {
  const p = Math.round(Number.isFinite(paise) ? paise : 0);
  const neg = p < 0;
  const abs = Math.abs(p);
  const rupees = Math.floor(abs / 100), rest = abs % 100;
  const body = `₹${groupIN(rupees)}${rest ? '.' + String(rest).padStart(2, '0') : ''}`;
  return neg ? `−${body}` : opts.sign && p > 0 ? `+${body}` : body;
}

/** The number for an input box, without the ₹ or commas: 125050 → "1250.50", 120000 → "1200". */
export function paiseToInput(paise: number): string {
  const rupees = Math.floor(paise / 100), rest = paise % 100;
  return `${rupees}${rest ? '.' + String(rest).padStart(2, '0') : ''}`;
}

/**
 * Reads an amount as typed: "1,250.50" → 125050, "₹ 99" → 9900, "Rs. 1,00,000" → 10000000, "12.5" → 1250.
 * Gives null for anything that is not a positive amount: "", "-5", "0", "1.234", "abc", "1..2", "1,,0".
 */
export function parseRupees(input: string): number | null {
  let s = String(input ?? '').trim().replace(/^(₹|rs\.?|inr)\s*/i, '').replace(/\s+/g, '');
  if (!s) return null;
  // digits with optional single commas between them, then up to two decimals
  if (!/^\d+(,\d+)*(\.\d{0,2})?$/.test(s) && !/^\.\d{1,2}$/.test(s)) return null;
  s = s.replace(/,/g, '');
  const [whole, frac = ''] = s.split('.');
  const paise = Number(whole || '0') * 100 + Number(frac.padEnd(2, '0') || '0');
  if (!Number.isSafeInteger(paise) || paise <= 0 || paise > MAX_PAISE) return null;
  return paise;
}

/** a number that is zero or less, like "0", "₹0.00" or "-50": worth its own gentle message rather than "type an amount" */
export function zeroOrLess(input: string): boolean {
  const s = String(input ?? '').trim().replace(/^(₹|rs\.?|inr)\s*/i, '').replace(/[\s,]/g, '').replace(/^−/, '-');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return false;
  return Number(s) <= 0;
}

/* ------------------------------------------------------------------ dates */

const pad = (n: number) => String(n).padStart(2, '0');
/** 'YYYY-MM-DD' → 'YYYY-MM' */
export const monthOf = (day: string) => day.slice(0, 7);
export const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate(); // m is 1-12
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const splitDay = (day: string) => day.split('-').map(Number) as [number, number, number];
/** whole days from a to b ('YYYY-MM-DD'), negative when b is earlier */
export function daysBetween(a: string, b: string) {
  const [y1, m1, d1] = splitDay(a), [y2, m2, d2] = splitDay(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}
/** the month after (or before) 'YYYY-MM' */
export function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split('-').map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
}

/* ------------------------------------------------------------------ spending */

export const dayTotal = (spends: Spend[], day: string) => spends.reduce((t, s) => (s.day === day ? t + s.amt : t), 0);
/** everything spent in a month ('YYYY-MM') */
export const monthTotal = (spends: Spend[], ym: string) => spends.reduce((t, s) => (monthOf(s.day) === ym ? t + s.amt : t), 0);
export const spendsIn = (spends: Spend[], ym: string) => spends.filter(s => monthOf(s.day) === ym);

/** a month's spending by category, biggest first */
export function byCategory(spends: Spend[], ym: string): { cat: string; amt: number; share: number }[] {
  const totals = new Map<string, number>();
  for (const s of spends) if (monthOf(s.day) === ym) totals.set(s.cat, (totals.get(s.cat) ?? 0) + s.amt);
  const all = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals].map(([cat, amt]) => ({ cat, amt, share: all ? amt / all : 0 })).sort((a, b) => b.amt - a.amt || a.cat.localeCompare(b.cat));
}

/** a month's spends grouped by day, newest day first, newest entry first within a day */
export function byDay(spends: Spend[], ym: string): { day: string; total: number; items: Spend[] }[] {
  const days = new Map<string, Spend[]>();
  for (const s of spendsIn(spends, ym)) days.set(s.day, [...(days.get(s.day) ?? []), s]);
  return [...days].sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, items]) => ({ day, total: items.reduce((t, s) => t + s.amt, 0), items: items.sort((a, b) => b.at - a.at) }));
}

/**
 * A month against the one before it: the totals, and each category's change, biggest change first.
 * `diff` is now − before, so below zero means less was spent.
 */
export function compareMonths(spends: Spend[], ym: string) {
  const prevYm = shiftMonth(ym, -1);
  const now = new Map(byCategory(spends, ym).map(c => [c.cat, c.amt]));
  const before = new Map(byCategory(spends, prevYm).map(c => [c.cat, c.amt]));
  const cats = [...new Set([...now.keys(), ...before.keys()])]
    .map(cat => ({ cat, now: now.get(cat) ?? 0, before: before.get(cat) ?? 0, diff: (now.get(cat) ?? 0) - (before.get(cat) ?? 0) }))
    .filter(c => c.diff !== 0)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff) || a.cat.localeCompare(b.cat));
  const t = monthTotal(spends, ym), p = monthTotal(spends, prevYm);
  return { prevYm, total: { now: t, before: p, diff: t - p }, cats };
}

export type BudgetState = 'none' | 'ok' | 'near' | 'over';
/**
 * Where the month stands on `today`: spent, left, the share used, and the days still to go
 * (today counts). Amber from 80% used, red when over.
 */
export function leftThisMonth(m: Pick<Money, 'budget' | 'spends'>, today: string) {
  const ym = monthOf(today);
  const spent = monthTotal(m.spends, ym);
  const budget = m.budget && m.budget > 0 ? m.budget : 0;
  const [y, mo, d] = splitDay(today);
  const daysLeft = daysInMonth(y, mo) - d + 1;
  const used = budget ? spent / budget : 0;
  const state: BudgetState = !budget ? 'none' : spent > budget ? 'over' : used >= 0.8 ? 'near' : 'ok';
  return { ym, budget, spent, left: budget - spent, used, daysLeft, state };
}

/* ------------------------------------------------------------------ bills */

const isYearly = (b: Bill) => b.every === 'year' && !!b.month;
/** the date a bill falls due in a month ('YYYY-MM'), or null if a yearly bill is not due that month */
export function dueDateIn(b: Bill, ym: string): string | null {
  const [y, m] = ym.split('-').map(Number);
  if (isYearly(b) && b.month !== m) return null;
  const day = Math.min(Math.max(1, Math.round(b.due) || 1), daysInMonth(y, m));
  return ymd(y, m, day);
}

/**
 * The next time a bill needs paying, seen from `today`: this period's date if it is still unpaid
 * (even if that date has passed this month: then `days` is negative and it is late),
 * otherwise the following one. Months before this one are not chased.
 */
export function nextDue(b: Bill, today: string): { date: string; month: string; days: number } {
  let ym = monthOf(today);
  for (let i = 0; i < 12 * 3; i++, ym = shiftMonth(ym, 1)) {
    const date = dueDateIn(b, ym);
    if (!date || b.paid.includes(ym)) continue;
    return { date, month: ym, days: daysBetween(today, date) };
  }
  // paid far ahead: show the date after that
  const date = dueDateIn(b, ym) ?? ymd(+ym.slice(0, 4), b.month ?? 1, 1);
  return { date, month: monthOf(date), days: daysBetween(today, date) };
}

/** the next `n` unpaid bills, soonest (or latest overdue) first */
export function billsDue(bills: Bill[], today: string, n = 3) {
  return bills.map(bill => ({ bill, ...nextDue(bill, today) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.bill.name.localeCompare(b.bill.name))
    .slice(0, n);
}

/* ------------------------------------------------------------------ goals */

export function goalProgress(g: Goal) {
  const target = Math.max(0, g.target);
  const saved = Math.max(0, g.saved);
  return { saved, target, left: Math.max(0, target - saved), frac: target ? Math.min(1, saved / target) : 0, done: target > 0 && saved >= target };
}

/* ------------------------------------------------------------------ cleaning what was saved */

const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
/** whatever comes back from storage or another device, made safe to read */
export function clean(raw: Partial<Money> | null | undefined): Money {
  const r = raw ?? {};
  const cats = Array.isArray(r.cats) && r.cats.length ? r.cats.filter(c => typeof c === 'string' && c.trim()) : DEFAULT_CATS;
  return {
    ...(typeof r.budget === 'number' && r.budget > 0 ? { budget: int(r.budget) } : {}),
    cats: cats.length ? cats : DEFAULT_CATS,
    spends: (Array.isArray(r.spends) ? r.spends : []).filter(s => s && /^\d{4}-\d{2}-\d{2}$/.test(str(s.day)) && int(s.amt) > 0)
      .map(s => ({ ...s, id: str(s.id) || uid(), amt: int(s.amt), cat: str(s.cat) || 'Other', at: int(s.at) })),
    bills: (Array.isArray(r.bills) ? r.bills : []).filter(b => b && str(b.name))
      .map(b => ({ ...b, id: str(b.id) || uid(), amt: Math.max(0, int(b.amt)), due: Math.min(31, Math.max(1, int(b.due) || 1)), paid: Array.isArray(b.paid) ? b.paid.filter(p => typeof p === 'string') : [] })),
    goals: (Array.isArray(r.goals) ? r.goals : []).filter(g => g && str(g.name))
      .map(g => ({ ...g, id: str(g.id) || uid(), target: Math.max(0, int(g.target)), saved: Math.max(0, int(g.saved)), adds: Array.isArray(g.adds) ? g.adds : [] })),
  };
}

/* ------------------------------------------------------------------ the store */

export const MONEY = createStore<Money>('mypaperday.money.v1', { cats: DEFAULT_CATS, spends: [], bills: [], goals: [] });
/** the money record, cleaned for reading */
export function useMoney(): Money {
  const raw = MONEY.use();
  // clean() is cheap, but keep the same object while the stored one has not changed
  return cleanCached(raw);
}
let lastRaw: Money | null = null, lastClean: Money | null = null;
function cleanCached(raw: Money) {
  if (raw !== lastRaw) { lastRaw = raw; lastClean = clean(raw); }
  return lastClean!;
}
const edit = (f: (m: Money) => Money) => MONEY.set(m => f(clean(m)));

/** this device's own note that the first-use step was passed (not synced, not part of the shared record) */
export const MONEY_INTRO_DONE = createStore<boolean>('mpd-local.money-intro-done', false);

export function addSpend(day: string, amt: number, cat: string, note?: string): Spend {
  offerCard('money');
  const s: Spend = { id: uid(), day, amt, cat, at: Date.now(), ...(note?.trim() ? { note: note.trim() } : {}) };
  edit(m => ({ ...m, spends: [...m.spends, s] }));
  return s;
}
export function updateSpend(id: string, patch: Partial<Omit<Spend, 'id'>>) {
  edit(m => ({ ...m, spends: m.spends.map(s => {
    if (s.id !== id) return s;
    const next = { ...s, ...patch };
    if (!next.note?.trim()) delete next.note;
    return next;
  }) }));
}
/** removes a spend and hands back a function that puts it back where it was */
export function deleteSpend(id: string): (() => void) | null {
  const m = clean(MONEY.get());
  const i = m.spends.findIndex(s => s.id === id);
  if (i < 0) return null;
  const gone = m.spends[i];
  edit(x => ({ ...x, spends: x.spends.filter(s => s.id !== id) }));
  return () => edit(x => (x.spends.some(s => s.id === gone.id) ? x : { ...x, spends: [...x.spends.slice(0, i), gone, ...x.spends.slice(i)] }));
}

export function setBudget(paise: number | undefined) {
  edit(m => {
    const { budget: _old, ...rest } = m; // eslint-disable-line @typescript-eslint/no-unused-vars
    return paise && paise > 0 ? { ...rest, budget: Math.round(paise) } : rest;
  });
}

export function addCat(name: string): boolean {
  const n = name.trim();
  if (!n) return false;
  const m = clean(MONEY.get());
  if (m.cats.some(c => c.toLowerCase() === n.toLowerCase())) return false;
  edit(x => ({ ...x, cats: [...x.cats, n] }));
  return true;
}
/** renames a category, and the spends filed under it */
export function renameCat(from: string, to: string): boolean {
  const n = to.trim();
  if (!n || n === from) return false;
  const m = clean(MONEY.get());
  if (m.cats.some(c => c !== from && c.toLowerCase() === n.toLowerCase())) return false;
  edit(x => ({ ...x, cats: x.cats.map(c => (c === from ? n : c)), spends: x.spends.map(s => (s.cat === from ? { ...s, cat: n } : s)) }));
  return true;
}
/** removes a category from the chips; spends already filed under it keep their label */
export function removeCat(name: string): (() => void) | null {
  const m = clean(MONEY.get());
  const i = m.cats.indexOf(name);
  if (i < 0 || m.cats.length <= 1) return null;
  edit(x => ({ ...x, cats: x.cats.filter(c => c !== name) }));
  return () => edit(x => (x.cats.includes(name) ? x : { ...x, cats: [...x.cats.slice(0, i), name, ...x.cats.slice(i)] }));
}

export function saveBill(b: Omit<Bill, 'id' | 'paid'> & { id?: string; paid?: string[] }): Bill {
  const bill: Bill = {
    id: b.id ?? uid(), name: b.name.trim(), amt: Math.max(0, Math.round(b.amt)), due: Math.min(31, Math.max(1, Math.round(b.due))), paid: b.paid ?? [],
    ...(b.every === 'year' ? { every: 'year' as const, month: Math.min(12, Math.max(1, b.month ?? 1)) } : { every: 'month' as const }),
  };
  edit(m => ({ ...m, bills: m.bills.some(x => x.id === bill.id) ? m.bills.map(x => (x.id === bill.id ? mergeBill(x, bill, b.paid) : x)) : [...m.bills, { ...bill, ...(b.tag ? { tag: b.tag } : {}) }] }));
  return bill;
}
/** an edited bill over the saved one: what the form doesn't know (its tag, the phone's own fields) is kept */
export function mergeBill(saved: Bill, edited: Bill, paid?: string[]): Bill {
  const next: Bill = { ...saved, ...edited, paid: paid ?? saved.paid };
  if (edited.every !== 'year') delete next.month;
  return next;
}
/** marks a bill as a subscription (Tools › Subscriptions), or takes the mark off; the rest of the bill is kept */
export function setBillTag(id: string, on: boolean) {
  edit(m => ({ ...m, bills: m.bills.map(b => (b.id !== id ? b : tagBill(b, on))) }));
}
export function tagBill(b: Bill, on: boolean): Bill {
  if (on) return { ...b, tag: 'subscription' };
  const next = { ...b };
  delete next.tag;
  return next;
}
export function deleteBill(id: string): (() => void) | null {
  const m = clean(MONEY.get());
  const i = m.bills.findIndex(b => b.id === id);
  if (i < 0) return null;
  const gone = m.bills[i];
  edit(x => ({ ...x, bills: x.bills.filter(b => b.id !== id) }));
  return () => edit(x => (x.bills.some(b => b.id === gone.id) ? x : { ...x, bills: [...x.bills.slice(0, i), gone, ...x.bills.slice(i)] }));
}
/** marks a bill paid (or not) for a month 'YYYY-MM' */
export function setBillPaid(id: string, ym: string, paid = true) {
  edit(m => ({ ...m, bills: m.bills.map(b => (b.id !== id ? b : { ...b, paid: paid ? [...new Set([...b.paid, ym])].sort() : b.paid.filter(p => p !== ym) })) }));
}

export function addGoal(name: string, target: number): Goal {
  offerCard('savings');
  const g: Goal = { id: uid(), name: name.trim(), target: Math.round(target), saved: 0, adds: [] };
  edit(m => ({ ...m, goals: [...m.goals, g] }));
  return g;
}
export function updateGoal(id: string, patch: Partial<Pick<Goal, 'name' | 'target'>>) {
  edit(m => ({ ...m, goals: m.goals.map(g => (g.id === id ? { ...g, ...patch } : g)) }));
}
export function deleteGoal(id: string): (() => void) | null {
  const m = clean(MONEY.get());
  const i = m.goals.findIndex(g => g.id === id);
  if (i < 0) return null;
  const gone = m.goals[i];
  edit(x => ({ ...x, goals: x.goals.filter(g => g.id !== id) }));
  return () => edit(x => (x.goals.some(g => g.id === gone.id) ? x : { ...x, goals: [...x.goals.slice(0, i), gone, ...x.goals.slice(i)] }));
}
/** puts money in a goal's jar; hands back an undo, and whether this add reached the goal */
export function addToGoal(id: string, day: string, amt: number): { undo: () => void; reached: boolean } {
  const before = clean(MONEY.get()).goals.find(g => g.id === id);
  const wasDone = before ? goalProgress(before).done : false;
  edit(m => ({ ...m, goals: m.goals.map(g => (g.id === id ? { ...g, saved: g.saved + amt, adds: [...g.adds, { day, amt }] } : g)) }));
  const after = clean(MONEY.get()).goals.find(g => g.id === id);
  return {
    reached: !wasDone && !!after && goalProgress(after).done,
    undo: () => edit(m => ({ ...m, goals: m.goals.map(g => {
      if (g.id !== id) return g;
      const i = g.adds.map(a => a.day === day && a.amt === amt).lastIndexOf(true);
      return { ...g, saved: Math.max(0, g.saved - amt), adds: i < 0 ? g.adds : [...g.adds.slice(0, i), ...g.adds.slice(i + 1)] };
    }) })),
  };
}
