'use client';
import { useCallback, useEffect } from 'react';
import { createStore } from './store';
import { usePrefs } from './prefs';
import { todayKey } from './dates';
import type { DayWeather, Edition, Forecast, Holiday } from './sources';

/*
 * The daily feeds (weather, holidays, the morning paper), read through MyPaperDay's own /api routes
 * and kept in localStorage, so the last copy shows offline and past papers stay as they were printed.
 */

const inflight = new Map<string, Promise<unknown>>();
async function once<T>(key: string, run: () => Promise<T>): Promise<T> {
  if (!inflight.has(key)) inflight.set(key, run().finally(() => inflight.delete(key)));
  return inflight.get(key) as Promise<T>;
}
async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/* ---------- weather ---------- */

const WEATHER = createStore<{ key: string; data: Forecast } | null>('tackday.weather.v3', null);
const WEATHER_TTL = 30 * 60e3;

/** The forecast for the saved place (16 days), or null when no place is set or it hasn't loaded. */
export function useForecast() {
  const { place, units } = usePrefs();
  const saved = WEATHER.use();
  const key = place ? `${place.lat.toFixed(2)},${place.lon.toFixed(2)},${units}` : '';
  const data = saved && saved.key === key ? saved.data : null;

  useEffect(() => {
    if (!place) return;
    const fresh = data && Date.now() - data.fetched < WEATHER_TTL;
    if (fresh || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    once('w' + key, () => getJSON<Forecast>(`/api/weather?lat=${place.lat}&lon=${place.lon}&u=${units}`))
      .then(f => WEATHER.set({ key, data: f }))
      .catch(() => {});
  }, [key, place, units, data]);

  const on = useCallback((k: string): DayWeather | undefined => data?.days.find(d => d.day === k), [data]);
  return { forecast: data, place, units, on };
}

/* ---------- holidays ---------- */

const HOLIDAYS = createStore<Record<string, { fetched: number; list: Holiday[] }>>('tackday.holidays.v1', {});
const HOLIDAY_TTL = 7 * 86400e3;

/** Holidays for the saved country, for the given years. `on(k)` lists a day's, public ones first. */
export function useHolidays(years: number[]) {
  const { country, observances } = usePrefs();
  const all = HOLIDAYS.use();
  // a screen may ask before its date is parsed; ignore anything that isn't a real year
  const want = country ? [...new Set(years)].filter(y => Number.isInteger(y) && y > 1999 && y < 2101).map(y => `${country}-${y}`) : [];
  const sig = want.join('|');

  useEffect(() => {
    for (const id of sig ? sig.split('|') : []) {
      const hit = HOLIDAYS.get()[id];
      if (hit && Date.now() - hit.fetched < HOLIDAY_TTL) continue;
      const [c, y] = id.split('-');
      once('h' + id, () => getJSON<Holiday[]>(`/api/holidays?c=${c}&y=${y}`))
        .then(list => HOLIDAYS.set(cur => ({ ...cur, [id]: { fetched: Date.now(), list } })))
        .catch(() => {});
    }
  }, [sig]);

  const on = useCallback((k: string): Holiday[] => {
    if (!country) return [];
    const list = all[`${country}-${k.slice(0, 4)}`]?.list ?? [];
    return list.filter(h => h.day === k && (h.public || observances));
  }, [all, country, observances]);
  return { on, country };
}

/* ---------- the morning paper ---------- */

const PAPER = createStore<Record<string, Edition & { sections: string }>>('tackday.paper.v2', {});
const PAPER_TTL = 3 * 3600e3;
const KEEP_DAYS = 45;

/**
 * The paper for a day. Today's is fetched (and refreshed every few hours while the app is open);
 * a past day shows the copy saved that day, if there is one. Future days have no paper yet.
 */
export function useEdition(day: string) {
  const { news } = usePrefs();
  const papers = PAPER.use();
  const today = todayKey();
  const sections = news.join(',');
  const edition = papers[day] ?? null;
  const isToday = day === today;

  const refresh = useCallback((force = false) => {
    if (!sections) return Promise.resolve();
    const cur = PAPER.get()[today];
    if (!force && cur && cur.sections === sections && Date.now() - cur.fetched < PAPER_TTL) return Promise.resolve();
    return once('p' + today + sections, () => getJSON<Pick<Edition, 'headlines' | 'onThisDay'>>(`/api/paper?s=${sections}&md=${today.slice(5)}`))
      .then(p => PAPER.set(all => {
        const next = { ...all, [today]: { day: today, fetched: Date.now(), sections, ...p } };
        // keep the last few weeks of papers
        for (const k of Object.keys(next).sort().slice(0, -KEEP_DAYS)) delete next[k];
        return next;
      }));
  }, [sections, today]);

  useEffect(() => { if (isToday) refresh().catch(() => {}); }, [isToday, refresh]);

  return { edition, isToday, isFuture: day > today, refresh, sections: news };
}
