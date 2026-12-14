'use client';
import { createStore, uid } from './store';
import { addDays, dateKey, parseKey } from './dates';

/*
 * The journal: a full page a day, the stickers stuck on it, and the cycle tracker.
 * All on this device, like the notes.
 */

/* ---------- the page ---------- */

export const PAGES = createStore<Record<string, string>>('mypaperday.journalpage.v1', {});
export const usePages = PAGES.use;
export const setPage = (day: string, text: string) =>
  PAGES.set(p => {
    const next = { ...p };
    const t = text.slice(0, 6000);
    if (t.trim()) next[day] = t; else delete next[day];
    return next;
  });

/* ---------- stickers ---------- */

export type StickerId = 'sun' | 'heart' | 'star' | 'chai' | 'plant' | 'rainbow' | 'welldone' | 'flower' | 'moon' | 'mango';
/** x and y are 0..1 of the page; r is the tilt in degrees */
export type Placed = { id: string; s: StickerId; x: number; y: number; r: number };
export const STICKERS = createStore<Record<string, Placed[]>>('mypaperday.stickers.v1', {});
export const useStickers = STICKERS.use;
export const MAX_STICKERS = 12;
export const addSticker = (day: string, s: StickerId) =>
  STICKERS.set(all => {
    const cur = all[day] ?? [];
    if (cur.length >= MAX_STICKERS) return all;
    const p: Placed = { id: uid(), s, x: 0.62 + Math.random() * 0.28, y: 0.12 + Math.random() * 0.7, r: Math.round(Math.random() * 24 - 12) };
    return { ...all, [day]: [...cur, p] };
  });
export const moveSticker = (day: string, id: string, x: number, y: number) =>
  STICKERS.set(all => ({ ...all, [day]: (all[day] ?? []).map(p => (p.id === id ? { ...p, x: clamp01(x), y: clamp01(y) } : p)) }));
export const removeSticker = (day: string, id: string) =>
  STICKERS.set(all => {
    const left = (all[day] ?? []).filter(p => p.id !== id);
    const next = { ...all, [day]: left };
    if (!left.length) delete next[day];
    return next;
  });
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/* ---------- cycle ---------- */

type Cycle = { on: boolean; starts: string[]; length: number; period: number };
export const CYCLE = createStore<Cycle>('mypaperday.cycle.v1', { on: false, starts: [], length: 28, period: 5 });
export const useCycle = CYCLE.use;
export const setCycle = (patch: Partial<Cycle>) => CYCLE.set(c => ({ ...c, ...patch }));
export const logPeriod = (day: string) =>
  CYCLE.set(c => (c.starts.includes(day) ? c : { ...c, starts: [...c.starts, day].sort() }));
export const unlogPeriod = (day: string) => CYCLE.set(c => ({ ...c, starts: c.starts.filter(s => s !== day) }));

const gap = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 864e5);

/** The usual cycle length: the average of the logged gaps that look like real cycles, else the setting. */
export function cycleLength(c: Cycle) {
  const gaps = c.starts.slice(1).map((s, i) => gap(c.starts[i], s)).filter(g => g >= 18 && g <= 45).slice(-6);
  return gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : c.length;
}

export type CycleDay = { day: number; len: number; nextStart: string; inPeriod: boolean; fertile: boolean; ovulation: number };

/** Where `today` falls in the cycle, from the last logged start. Null before the first one. */
export function cycleOn(c: Cycle, today: string): CycleDay | null {
  const last = [...c.starts].reverse().find(s => s <= today);
  if (!last) return null;
  const len = cycleLength(c);
  const since = gap(last, today);
  const day = (since % len) + 1;
  const nextStart = dateKey(addDays(parseKey(last), (Math.floor(since / len) + 1) * len));
  // ovulation about 14 days before the next period; fertile from five days before it to the day after
  const ovulation = len - 14;
  return { day, len, nextStart, inPeriod: day <= c.period, fertile: day >= ovulation - 5 && day <= ovulation + 1, ovulation };
}
