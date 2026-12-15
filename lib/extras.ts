'use client';
import { createStore } from './store';
import { addDays, dateKey, parseKey, seeded, startOfWeek } from './dates';

/*
 * Three small things for Today: "days without" counters (sugar-free, no smoking…),
 * one habit for the week, and a star-sign line for fun. All synced with the account
 * (the keys start with mypaperday.).
 */

const uid = () => Math.random().toString(36).slice(2, 10);
const days = (from: string, to: string) => Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 864e5);

/* ---------- days without ---------- */

export type Streak = { id: string; label: string; start: string; best: number; slips: string[] };
export const STREAK_IDEAS = ['Sugar-free', 'No smoking', 'No alcohol', 'No junk food', 'No doom-scrolling', 'No caffeine after 2'] as const;
export const STREAKS = createStore<{ list: Streak[] }>('mypaperday.streaks.v1', { list: [] });
export const useStreaks = () => STREAKS.use();

export function startStreak(label: string, today: string) {
  const l = label.trim().slice(0, 40);
  if (!l) return;
  STREAKS.set(s => ({ list: [...s.list, { id: uid(), label: l, start: today, best: 0, slips: [] }] }));
}
export function removeStreak(id: string) { STREAKS.set(s => ({ list: s.list.filter(x => x.id !== id) })); }
/** How many whole days so far; the first day counts once it's over, so day one shows 0 → 1 tomorrow. */
export const streakDays = (s: Streak, today: string) => Math.max(0, days(s.start, today));
/** A slip: start again from today, keeping the best run. */
export function slip(id: string, today: string) {
  STREAKS.set(s => ({
    list: s.list.map(x => x.id === id ? { ...x, best: Math.max(x.best, streakDays(x, today)), start: today, slips: [...x.slips, today].slice(-60) } : x),
  }));
}

/* ---------- habit of the week ---------- */

export type WeekHabit = { text: string; done: string[] };
export const HABIT_IDEAS = ['Deep work 25 min', 'Walk after lunch', 'Read before bed', 'No phone in bed', 'Stretch 10 min', '8 glasses of water', 'Write one line'] as const;
export const WEEK_HABIT = createStore<{ weeks: Record<string, WeekHabit> }>('mypaperday.weekhabit.v1', { weeks: {} });
export const useWeekHabit = () => WEEK_HABIT.use();
export const weekKey = (day: string) => dateKey(startOfWeek(parseKey(day)));

export function setWeekHabit(day: string, text: string) {
  const k = weekKey(day), t = text.trim().slice(0, 60);
  WEEK_HABIT.set(s => {
    const weeks = { ...s.weeks };
    if (!t) delete weeks[k]; else weeks[k] = { text: t, done: weeks[k]?.done ?? [] };
    return { weeks };
  });
}
export function toggleHabitDay(day: string) {
  const k = weekKey(day);
  WEEK_HABIT.set(s => {
    const h = s.weeks[k];
    if (!h) return s;
    const done = h.done.includes(day) ? h.done.filter(d => d !== day) : [...h.done, day];
    return { weeks: { ...s.weeks, [k]: { ...h, done } } };
  });
}
/** last week's habit, to offer again */
export const lastWeekHabit = (weeks: Record<string, WeekHabit>, day: string) => weeks[weekKey(dateKey(addDays(parseKey(day), -7)))];

/* ---------- star sign, for fun ---------- */

export const SIGNS = [
  { id: 'capricorn', name: 'Capricorn', glyph: '♑', from: [12, 22] },
  { id: 'aquarius', name: 'Aquarius', glyph: '♒', from: [1, 20] },
  { id: 'pisces', name: 'Pisces', glyph: '♓', from: [2, 19] },
  { id: 'aries', name: 'Aries', glyph: '♈', from: [3, 21] },
  { id: 'taurus', name: 'Taurus', glyph: '♉', from: [4, 20] },
  { id: 'gemini', name: 'Gemini', glyph: '♊', from: [5, 21] },
  { id: 'cancer', name: 'Cancer', glyph: '♋', from: [6, 21] },
  { id: 'leo', name: 'Leo', glyph: '♌', from: [7, 23] },
  { id: 'virgo', name: 'Virgo', glyph: '♍', from: [8, 23] },
  { id: 'libra', name: 'Libra', glyph: '♎', from: [9, 23] },
  { id: 'scorpio', name: 'Scorpio', glyph: '♏', from: [10, 23] },
  { id: 'sagittarius', name: 'Sagittarius', glyph: '♐', from: [11, 22] },
] as const;
export type Sign = (typeof SIGNS)[number];

/** birthday as MM-DD (no year: it isn't needed) */
export const STAR = createStore<{ birthday: string }>('mypaperday.star.v1', { birthday: '' });
export const useStar = () => STAR.use();
export const setBirthday = (mmdd: string) => STAR.set({ birthday: /^\d{2}-\d{2}$/.test(mmdd) ? mmdd : '' });

export function signFor(mmdd: string): Sign | null {
  const m = /^(\d{2})-(\d{2})$/.exec(mmdd);
  if (!m) return null;
  const v = Number(m[1]) * 100 + Number(m[2]);
  // walk the year backwards: the last sign whose start is on or before the birthday
  let found: Sign = SIGNS[0];
  for (const s of SIGNS) if (s.from[0] * 100 + s.from[1] <= v && s.id !== 'capricorn') found = s;
  return v >= 1222 || v < 120 ? SIGNS[0] : found;
}

const BODIES = ['The Moon', 'Venus', 'Mars', 'Mercury', 'Jupiter', 'Saturn', 'The Sun'];
const NUDGES = [
  'gives you energy in the afternoon. Use it for your workout.',
  'favours slow starts. Do the small task first and the big one will follow.',
  'asks for a tidy desk before deep work.',
  'says the message you keep putting off will take two minutes.',
  'likes a walk without your phone today.',
  'is kind to early nights. Aim for bed thirty minutes sooner.',
  'rewards one thing finished over three things started.',
  'is in a chatty mood. Call someone you miss.',
  'smiles on second drafts. Fix it, don’t restart it.',
  'wants you to drink a glass of water before your next coffee.',
  'favours lists. Write tomorrow’s three things tonight.',
  'is generous with patience. Give some to yourself.',
  'lights up anything you make with your hands.',
  'says the answer is in the notes you already wrote.',
];
const MOMENTS = ['golden hour', 'your first sip of tea', 'just after lunch', 'the walk home', 'a quiet ten minutes before bed', 'mid-morning', 'the moment you close the laptop', 'sunrise'];
const THOUGHTS = [
  'One glass, one page, one walk. It adds up.',
  'Small and every day beats big and someday.',
  'Rest is part of the plan, not a break from it.',
  'Finish the day, not the list.',
  'Kind to yourself is still on track.',
  'Start where you are. Use what you have.',
  'A good day is mostly a few good minutes.',
  'Slow is smooth. Smooth is fast.',
  'Make it easy to do the right thing.',
  'Today counts even if it’s quiet.',
];

/** The same lines all day for the same sign; new ones tomorrow. */
export function starDay(sign: Sign, day: string) {
  const seed = [...(sign.id + day)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const r = seeded(seed);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  return { today: `${pick(BODIES)} ${pick(NUDGES)}`, moment: pick(MOMENTS), thought: pick(THOUGHTS) };
}
