'use client';
import { createStore, uid } from './store';
import { addDays, dateKey, parseKey } from './dates';
import { CHECKINS, WATER } from './wellbeing';

/*
 * Body trackers: sleep, steps, workouts and reading, one record per day (YYYY-MM-DD).
 * Every value says where it came from: typed in here ('you') or read from the phone's health
 * data ('health': Apple Health or Health Connect, written by the phone app). A value you typed
 * is never overwritten by the phone; the phone only fills gaps and updates its own values.
 * Synced with the account like everything else (key mypaperday.health.v1).
 */

export type Src = 'you' | 'health';
export type Sleep = { bed: string; wake: string; min: number; src: Src; quality?: 1 | 2 | 3 | 4 };
export type Workout = { id: string; kind: WorkoutKind; min: number; src: Src };
export type HealthDay = {
  sleep?: Sleep;
  steps?: { n: number; src: Src };
  workouts?: Workout[];
  pages?: number;
  phoneAway?: boolean;
};
export type Goals = { sleepH: number; steps: number; workoutsWk: number; pages: number; book: string };

export const WORKOUTS = ['Walk', 'Run', 'Gym', 'Yoga', 'Cycle', 'Swim', 'Sport', 'Stretch'] as const;
export type WorkoutKind = (typeof WORKOUTS)[number];

type State = { goals: Goals; days: Record<string, HealthDay> };
export const HEALTH = createStore<State>('mypaperday.health.v1', {
  goals: { sleepH: 8, steps: 7500, workoutsWk: 3, pages: 20, book: '' },
  days: {},
});
export const useHealth = HEALTH.use;

const patchDay = (day: string, f: (d: HealthDay) => HealthDay) =>
  HEALTH.set(s => ({ ...s, days: { ...s.days, [day]: f(s.days[day] ?? {}) } }));

export const setGoals = (g: Partial<Goals>) => HEALTH.set(s => ({ ...s, goals: { ...s.goals, ...g } }));

/* ---------- sleep ---------- */

const toMin = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
/** minutes between going to bed and waking, across midnight */
export const sleepMinutes = (bed: string, wake: string) => ((toMin(wake) - toMin(bed)) % 1440 + 1440) % 1440;
export const hoursLabel = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}`;

/** The night that ended on the morning of `day`. Also feeds the check-in's sleep hours. */
export function setSleep(day: string, bed: string, wake: string, quality?: Sleep['quality']) {
  const min = sleepMinutes(bed, wake);
  patchDay(day, d => ({ ...d, sleep: { bed, wake, min, src: 'you', quality: quality ?? d.sleep?.quality } }));
  CHECKINS.set(all => ({ ...all, [day]: { ...all[day], sleep: Math.round(min / 30) / 2 } }));
}
export const setSleepQuality = (day: string, quality: Sleep['quality']) =>
  patchDay(day, d => (d.sleep ? { ...d, sleep: { ...d.sleep, quality } } : d));
export const togglePhoneAway = (day: string) => patchDay(day, d => ({ ...d, phoneAway: !d.phoneAway }));

/** 0–1 on the meter: 4 hours is the bottom, the goal plus an hour the top */
export const sleepScore = (min: number, goalH: number) => Math.max(0, Math.min(1, (min / 60 - 4) / (goalH + 1 - 4)));
export const sleepWord = (min: number, goalH: number) => {
  const h = min / 60;
  return h < goalH - 2 ? 'Poor' : h < goalH - 1 ? 'Fair' : h < goalH - 0.25 ? 'Good' : 'Great';
};

/* ---------- steps and workouts ---------- */

export const setSteps = (day: string, n: number) =>
  patchDay(day, d => ({ ...d, steps: { n: Math.max(0, Math.min(200_000, Math.round(n))), src: 'you' } }));
export const addWorkout = (day: string, kind: WorkoutKind, min: number) =>
  patchDay(day, d => ({ ...d, workouts: [...(d.workouts ?? []), { id: uid(), kind, min: Math.max(1, Math.min(600, Math.round(min))), src: 'you' }] }));
export const removeWorkout = (day: string, id: string) =>
  patchDay(day, d => ({ ...d, workouts: (d.workouts ?? []).filter(w => w.id !== id) }));

/** Monday-to-Sunday keys of the week holding `day` */
export function weekOf(day: string) {
  const d = parseKey(day);
  const mon = addDays(d, -((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => dateKey(addDays(mon, i)));
}
export const workoutsInWeek = (s: State, day: string) => weekOf(day).flatMap(k => s.days[k]?.workouts ?? []);

/* ---------- reading ---------- */

export const addPages = (day: string, by: number) =>
  patchDay(day, d => ({ ...d, pages: Math.max(0, Math.min(2000, (d.pages ?? 0) + by)) }));

/* ---------- from the phone ---------- */

/**
 * What the phone app sends after reading Apple Health / Health Connect. Fills each day without
 * touching anything you typed yourself.
 */
export type HealthImport = Record<string, { sleep?: Omit<Sleep, 'src'>; steps?: number; workouts?: { kind: WorkoutKind; min: number; id: string }[] }>;
export function importHealth(data: HealthImport) {
  HEALTH.set(s => {
    const days = { ...s.days };
    for (const [day, v] of Object.entries(data)) {
      const d = { ...(days[day] ?? {}) };
      if (v.sleep && d.sleep?.src !== 'you') d.sleep = { ...v.sleep, src: 'health' };
      if (v.steps != null && d.steps?.src !== 'you') d.steps = { n: v.steps, src: 'health' };
      if (v.workouts) {
        const mine = (d.workouts ?? []).filter(w => w.src === 'you');
        d.workouts = [...mine, ...v.workouts.map(w => ({ ...w, id: 'h-' + w.id, src: 'health' as const }))];
      }
      days[day] = d;
    }
    return { ...s, days };
  });
}

/* ---------- 30-day challenges ---------- */

/** challenges that tick themselves from what you log */
export type Auto = 'water' | 'steps' | 'pages' | 'sleep' | 'phone' | 'move';
export type Challenge = { id: string; title: string; start: string; length: number; ticks: string[]; auto?: Auto; sticker: Sticker; /** the day it was stopped: kept, so what it earned stays */ ended?: string };
export type Sticker = 'star' | 'heart' | 'plant' | 'sun' | 'flower' | 'moon' | 'rainbow';

export const CHALLENGE_IDEAS: { title: string; auto?: Auto; sticker: Sticker }[] = [
  { title: 'Drink all my water', auto: 'water', sticker: 'flower' },
  { title: 'Hit my step goal', auto: 'steps', sticker: 'sun' },
  { title: 'Read every day', auto: 'pages', sticker: 'star' },
  { title: 'Sleep my full hours', auto: 'sleep', sticker: 'moon' },
  { title: 'Phone away before bed', auto: 'phone', sticker: 'moon' },
  { title: 'Move every day', auto: 'move', sticker: 'plant' },
  { title: 'No sugar', sticker: 'heart' },
  { title: 'No spending', sticker: 'rainbow' },
  { title: '10 minutes of quiet', sticker: 'plant' },
];

export const CHALLENGES = createStore<{ list: Challenge[] }>('mypaperday.challenges.v1', { list: [] });
export const useChallenges = CHALLENGES.use;

export function startChallenge(title: string, today: string, auto?: Auto, sticker: Sticker = 'star', length = 30) {
  const t = title.trim().slice(0, 50);
  if (!t) return;
  CHALLENGES.set(s => ({ list: [...s.list, { id: uid(), title: t, start: today, length, ticks: [], auto, sticker }] }));
}
export const endChallenge = (id: string, day: string) => CHALLENGES.set(s => ({ list: s.list.map(c => (c.id === id ? { ...c, ended: day } : c)) }));
export const toggleTick = (id: string, day: string) =>
  CHALLENGES.set(s => ({ list: s.list.map(c => (c.id !== id ? c : { ...c, ticks: c.ticks.includes(day) ? c.ticks.filter(x => x !== day) : [...c.ticks, day] })) }));

/** did the logged data meet this challenge on `day`? */
export function autoHit(auto: Auto, day: string, h: State = HEALTH.get()) {
  const d = h.days[day];
  switch (auto) {
    case 'water': { const w = WATER.get(); return (w.glasses[day] ?? 0) >= w.goal; }
    case 'steps': return (d?.steps?.n ?? 0) >= h.goals.steps;
    case 'pages': return (d?.pages ?? 0) > 0;
    case 'sleep': return (d?.sleep?.min ?? 0) >= h.goals.sleepH * 60 - 15;
    case 'phone': return !!d?.phoneAway;
    case 'move': return (d?.workouts?.length ?? 0) > 0 || (d?.steps?.n ?? 0) >= h.goals.steps;
  }
}
export const challengeDays = (c: Challenge) => Array.from({ length: c.length }, (_, i) => dateKey(addDays(parseKey(c.start), i)));
export const isDone = (c: Challenge, day: string, h?: State) => c.ticks.includes(day) || (!!c.auto && autoHit(c.auto, day, h));

/* ---------- the wheel of life ---------- */

export type Area = { id: string; name: string; color: string; score: number; goal: string };
type Wheel = { areas: Area[]; past: Record<string, Record<string, number>> };

export const WHEEL = createStore<Wheel>('mypaperday.wheel.v1', {
  areas: [
    { id: 'work', name: 'Work', color: '#e8a33d', score: 0, goal: '' },
    { id: 'money', name: 'Money', color: '#7fae5b', score: 0, goal: '' },
    { id: 'body', name: 'Health', color: '#e0705a', score: 0, goal: '' },
    { id: 'mind', name: 'Mind', color: '#8a7cc4', score: 0, goal: '' },
    { id: 'love', name: 'Love', color: '#df7fa0', score: 0, goal: '' },
    { id: 'people', name: 'Family & friends', color: '#5aa6b8', score: 0, goal: '' },
    { id: 'fun', name: 'Fun', color: '#f0c447', score: 0, goal: '' },
    { id: 'home', name: 'Home', color: '#a0846a', score: 0, goal: '' },
  ],
  past: {},
});
export const useWheel = WHEEL.use;

/** Score an area 0–10. The month's scores are kept so next month can show how it moved. */
export function scoreArea(id: string, score: number, month: string) {
  WHEEL.set(w => {
    const areas = w.areas.map(a => (a.id === id ? { ...a, score: Math.max(0, Math.min(10, Math.round(score))) } : a));
    return { areas, past: { ...w.past, [month]: Object.fromEntries(areas.map(a => [a.id, a.score])) } };
  });
}
export const setAreaGoal = (id: string, goal: string) =>
  WHEEL.set(w => ({ ...w, areas: w.areas.map(a => (a.id === id ? { ...a, goal: goal.slice(0, 120) } : a)) }));
export const renameArea = (id: string, name: string) =>
  WHEEL.set(w => ({ ...w, areas: w.areas.map(a => (a.id === id ? { ...a, name: name.trim().slice(0, 24) || a.name } : a)) }));
