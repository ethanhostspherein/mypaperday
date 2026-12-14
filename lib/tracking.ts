'use client';
import { createStore, uid } from './store';
import { addDays, dateKey, parseKey, todayKey } from './dates';

/* Habits, the one-line journal and countdowns. All local to this device, like the notes. */

/* ---------- habits ---------- */

export type Habit = { id: string; name: string };
type HabitState = { list: Habit[]; ticks: Record<string, string[]> };

export const HABITS = createStore<HabitState>('tackday.habits.v1', {
  list: [{ id: 'water', name: 'Water' }, { id: 'move', name: 'Move' }, { id: 'read', name: 'Read' }],
  ticks: {},
});
export const useHabits = HABITS.use;

export const addHabit = (name: string) => {
  const n = name.trim().slice(0, 40);
  if (n) HABITS.set(s => ({ ...s, list: [...s.list, { id: uid(), name: n }] }));
};
export const renameHabit = (id: string, name: string) =>
  HABITS.set(s => ({ ...s, list: s.list.map(h => (h.id === id ? { ...h, name: name.trim().slice(0, 40) || h.name } : h)) }));
export const removeHabit = (id: string) =>
  HABITS.set(s => ({
    list: s.list.filter(h => h.id !== id),
    ticks: Object.fromEntries(Object.entries(s.ticks).map(([k, ids]) => [k, ids.filter(x => x !== id)]).filter(([, ids]) => ids.length)),
  }));
export const toggleTick = (day: string, id: string) =>
  HABITS.set(s => {
    const cur = s.ticks[day] ?? [];
    const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
    const ticks = { ...s.ticks, [day]: next };
    if (!next.length) delete ticks[day];
    return { ...s, ticks };
  });
export const ticked = (s: HabitState, day: string, id: string) => !!s.ticks[day]?.includes(id);

/** Days in a row the habit was done, counting back from `upto` (today by default). An unticked today doesn't break it yet. */
export function streak(s: HabitState, id: string, upto = todayKey()) {
  let d = parseKey(upto);
  if (!ticked(s, upto, id)) d = addDays(d, -1);
  let n = 0;
  while (ticked(s, dateKey(d), id) && n < 3660) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- one line a day ---------- */

export const JOURNAL = createStore<Record<string, string>>('tackday.journal.v1', {});
export const useJournal = JOURNAL.use;
export const setJournal = (day: string, text: string) =>
  JOURNAL.set(j => {
    const next = { ...j };
    const t = text.slice(0, 200);
    if (t.trim()) next[day] = t; else delete next[day];
    return next;
  });

/* ---------- countdowns ---------- */

/** `yearly`: a birthday or anniversary. `date` is the first one (the year may be a guess, used for “turns N”). */
export type Countdown = { id: string; title: string; date: string; yearly?: boolean };
export const COUNTDOWNS = createStore<Countdown[]>('tackday.countdowns.v1', []);
export const useCountdowns = COUNTDOWNS.use;
export const addCountdown = (title: string, date: string, yearly = false) => {
  const t = title.trim().slice(0, 60);
  if (t && /^\d{4}-\d{2}-\d{2}$/.test(date)) COUNTDOWNS.set(l => [...l, { id: uid(), title: t, date, ...(yearly ? { yearly } : {}) }].sort((a, b) => a.date.localeCompare(b.date)));
};

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** A yearly date's day in year `y` (29 Feb falls on the 28th in other years). */
export const yearlyIn = (date: string, y: number) => {
  const md = date.slice(5);
  return `${y}-${md === '02-29' && !isLeap(y) ? '02-28' : md}`;
};
/** The next time a yearly date comes round, today included. */
export const nextYearly = (date: string, today: string) => {
  const y = Number(today.slice(0, 4));
  const k = yearlyIn(date, y);
  return k >= today ? k : yearlyIn(date, y + 1);
};
/** Birthdays and anniversaries that fall on a day. */
export const yearlyOn = (list: Countdown[], k: string) =>
  list.filter(c => c.yearly && c.date.slice(0, 4) <= k.slice(0, 4) && yearlyIn(c.date, Number(k.slice(0, 4))) === k);
export const removeCountdown = (id: string) => COUNTDOWNS.set(l => l.filter(c => c.id !== id));

/** Whole days from `from` to `to` (local dates, DST-safe). */
export const daysBetween = (from: string, to: string) => Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 864e5);
