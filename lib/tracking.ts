'use client';
import { createStore, uid } from './store';
import { addDays, dateKey, parseKey, todayKey } from './dates';
import { HEALTH, autoHit, type Auto } from './health';
import { WATER } from './wellbeing';

/* Habits, the one-line journal and countdowns. All local to this device, like the notes. */

/* ---------- habits ---------- */

/** `auto`: the habit also counts as done when the logged data meets it (steps, sleep, water…), as the phone app sets */
export type Habit = { id: string; name: string; auto?: Auto };
/** `star`: the one habit marked with a star (it used to be the separate habit of the week) */
type HabitState = { list: Habit[]; ticks: Record<string, string[]>; star?: string };

export const HABITS = createStore<HabitState>('tackday.habits.v1', {
  list: [{ id: 'water', name: 'Water' }, { id: 'move', name: 'Move' }, { id: 'read', name: 'Read' }],
  ticks: {},
});
export const useHabits = HABITS.use;

export const addHabit = (name: string, auto?: Auto) => {
  const n = name.trim().slice(0, 40);
  if (n) HABITS.set(s => ({ ...s, list: [...s.list, { id: uid(), name: n, ...(auto ? { auto } : {}) }] }));
};
/** Link a habit to logged data (or unlink it with undefined), so it ticks itself when the data meets it. */
export const setHabitAuto = (id: string, auto?: Auto) =>
  HABITS.set(s => ({ ...s, list: s.list.map(h => (h.id !== id ? h : auto ? { ...h, auto } : { id: h.id, name: h.name })) }));
/** Put the star on one habit; starring it again takes the star off. */
export const setStar = (id: string) => HABITS.set(s => ({ ...s, star: s.star === id ? undefined : id }));
/** the data a habit is linked to, if it's one the habit can be ticked by */
export const habitAuto = (h: Habit): Auto | undefined => (h.auto && AUTOS.includes(h.auto) ? h.auto : undefined);
export const renameHabit = (id: string, name: string) =>
  HABITS.set(s => ({ ...s, list: s.list.map(h => (h.id === id ? { ...h, name: name.trim().slice(0, 40) || h.name } : h)) }));
export const removeHabit = (id: string) =>
  HABITS.set(s => ({
    ...s,
    star: s.star === id ? undefined : s.star,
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
const AUTOS: Auto[] = ['water', 'steps', 'pages', 'sleep', 'phone', 'move'];
const autoOf = (s: HabitState, id: string) => { const a = s.list.find(h => h.id === id)?.auto; return a && AUTOS.includes(a) ? a : undefined; };
/** done by the logged data alone (not ticked by hand) */
export const byData = (s: HabitState, day: string, id: string) => { const a = autoOf(s, id); return !!a && !ticked(s, day, id) && !!autoHit(a, day); };
/** done that day: ticked by hand, or met by the data it's linked to */
export const doneOn = (s: HabitState, day: string, id: string) => ticked(s, day, id) || byData(s, day, id);

/** Days in a row the habit was done, counting back from `upto` (today by default). An unticked today doesn't break it yet. */
export function streak(s: HabitState, id: string, upto = todayKey()) {
  let d = parseKey(upto);
  if (!doneOn(s, upto, id)) d = addDays(d, -1);
  let n = 0;
  while (doneOn(s, dateKey(d), id) && n < 3660) { n++; d = addDays(d, -1); }
  return n;
}

/** The longest run the habit ever had, so a stamp earned once stays earned. */
export function bestRun(s: HabitState, id: string, upto = todayKey()) {
  const days = Object.keys(s.ticks).filter(k => s.ticks[k].includes(id));
  if (autoOf(s, id)) days.push(...Object.keys(HEALTH.get().days), ...Object.keys(WATER.get().glasses));
  const first = days.filter(k => k <= upto).sort()[0];
  if (!first) return 0;
  let best = 0, run = 0;
  for (let d = parseKey(first), i = 0; dateKey(d) <= upto && i < 3660; d = addDays(d, 1), i++) {
    run = doneOn(s, dateKey(d), id) ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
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
