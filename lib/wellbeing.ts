'use client';
import { createStore, uid } from './store';

/*
 * The Today page's trackers: the morning check-in, routines, water and supplements.
 * Kept on this device, like the notes, keyed by day (YYYY-MM-DD).
 */

/* ---------- morning check-in ---------- */

export type Energy = 'low' | 'ok' | 'great';
export type CheckIn = { sleep?: number; energy?: Energy; mood?: 1 | 2 | 3 | 4 | 5 };
export const CHECKINS = createStore<Record<string, CheckIn>>('mypaperday.checkin.v1', {});
export const useCheckins = CHECKINS.use;
export const setCheckin = (day: string, patch: Partial<CheckIn>) =>
  CHECKINS.set(all => ({ ...all, [day]: { ...all[day], ...patch } }));

export const MOODS = [
  { v: 1, label: 'Rough', face: '😣' },
  { v: 2, label: 'Low', face: '🙁' },
  { v: 3, label: 'Okay', face: '😐' },
  { v: 4, label: 'Good', face: '🙂' },
  { v: 5, label: 'Great', face: '😄' },
] as const;

/** One kind sentence for the day, from how you slept and how you feel, and how full the day is. */
export function dayAdvice(c: CheckIn | undefined, open: number): { text: string; lighten: number } {
  if (!c || (c.energy == null && c.sleep == null)) return { text: 'Check in to get a suggestion for the day.', lighten: 0 };
  const tired = c.energy === 'low' || (c.sleep != null && c.sleep < 6);
  if (tired && open > 3) return { text: `Go easy today. ${open} things is a lot on little energy: move ${Math.min(2, open - 2)} to tomorrow?`, lighten: Math.min(2, open - 2) };
  if (tired) return { text: 'A slower day. Do the one that matters most, then rest without guilt.', lighten: 0 };
  if (c.energy === 'great' && open < 3) return { text: 'Lots of energy and a light day: a good time for the thing you keep putting off.', lighten: 0 };
  if (c.energy === 'great') return { text: 'Good energy. Start with the hardest note while it lasts.', lighten: 0 };
  return { text: 'A steady day. Take a break every hour or so.', lighten: 0 };
}

/* ---------- routines ---------- */

export type RoutineKind = 'morning' | 'evening';
export type RoutineItem = { id: string; text: string };
type Routines = { morning: RoutineItem[]; evening: RoutineItem[]; done: Record<string, string[]> };

export const ROUTINES = createStore<Routines>('mypaperday.routines.v1', {
  morning: [
    { id: 'm1', text: 'Glass of water' },
    { id: 'm2', text: 'Stretch 5 minutes' },
    { id: 'm3', text: 'Look at today’s plan' },
  ],
  evening: [
    { id: 'e1', text: 'Tidy the desk' },
    { id: 'e2', text: 'Plan tomorrow' },
    { id: 'e3', text: 'Phone away by 10:30' },
  ],
  done: {},
});
export const useRoutines = ROUTINES.use;
export const addRoutineItem = (kind: RoutineKind, text: string) => {
  const t = text.trim().slice(0, 60);
  if (t) ROUTINES.set(s => ({ ...s, [kind]: [...s[kind], { id: uid(), text: t }] }));
};
export const removeRoutineItem = (kind: RoutineKind, id: string) => ROUTINES.set(s => ({ ...s, [kind]: s[kind].filter(i => i.id !== id) }));
export const toggleRoutine = (day: string, id: string) =>
  ROUTINES.set(s => {
    const cur = s.done[day] ?? [];
    return { ...s, done: { ...s.done, [day]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] } };
  });

/* ---------- water ---------- */

type Water = { goal: number; glasses: Record<string, number> };
export const WATER = createStore<Water>('mypaperday.water.v1', { goal: 8, glasses: {} });
export const useWater = WATER.use;
export const addWater = (day: string, by: number) =>
  WATER.set(w => ({ ...w, glasses: { ...w.glasses, [day]: Math.max(0, Math.min(20, (w.glasses[day] ?? 0) + by)) } }));
export const setWaterGoal = (goal: number) => WATER.set(w => ({ ...w, goal: Math.max(1, Math.min(16, Math.round(goal))) }));

/* ---------- supplements and medicines ---------- */

export type Supplement = { id: string; name: string; when: 'morning' | 'noon' | 'night' };
type Supps = { list: Supplement[]; taken: Record<string, string[]> };
export const SUPPS = createStore<Supps>('mypaperday.supplements.v1', { list: [], taken: {} });
export const useSupps = SUPPS.use;
export const addSupp = (name: string, when: Supplement['when']) => {
  const n = name.trim().slice(0, 40);
  if (n) SUPPS.set(s => ({ ...s, list: [...s.list, { id: uid(), name: n, when }] }));
};
export const removeSupp = (id: string) => SUPPS.set(s => ({ ...s, list: s.list.filter(x => x.id !== id) }));
export const toggleSupp = (day: string, id: string) =>
  SUPPS.set(s => {
    const cur = s.taken[day] ?? [];
    return { ...s, taken: { ...s.taken, [day]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] } };
  });

/** Days in a row (back from `upto`) on which `hit(day)` held; today not yet hit doesn't break it. */
export function runOf(hit: (day: string) => boolean, upto: string, back: (day: string, n: number) => string) {
  let d = hit(upto) ? upto : back(upto, 1);
  let n = 0;
  while (hit(d) && n < 3660) { n++; d = back(d, 1); }
  return n;
}
