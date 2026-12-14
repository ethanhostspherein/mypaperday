'use client';
/**
 * Medicines and vitamins: what you take, how much, when, and a record of each dose.
 *
 * Saved under `mypaperday.meds.v1`, so it syncs to your account like everything else
 * (the list joins by id, the log joins day by day). Each dose is `${medId}@${HH:MM}` on a day.
 */
import { createStore, uid } from './store';
import { addDays, dateKey, parseKey } from './dates';

export type MedForm = 'tablet' | 'capsule' | 'liquid' | 'drops' | 'inhaler' | 'injection' | 'other';
export const FORMS: { id: MedForm; label: string; unit: string }[] = [
  { id: 'tablet', label: 'Tablet', unit: 'tablet' },
  { id: 'capsule', label: 'Capsule', unit: 'capsule' },
  { id: 'liquid', label: 'Syrup', unit: 'ml' },
  { id: 'drops', label: 'Drops', unit: 'drop' },
  { id: 'inhaler', label: 'Inhaler', unit: 'puff' },
  { id: 'injection', label: 'Injection', unit: 'dose' },
  { id: 'other', label: 'Other', unit: 'dose' },
];
/** pill colours that look like real tablets and capsules */
export const PILL_COLORS = ['#f4f1ea', '#f2c94c', '#e8774d', '#d9534f', '#e79bb5', '#7fb6e6', '#5aa575', '#a886d8', '#c8a27a', '#5b5f66'];

export type Med = {
  id: string;
  name: string;
  /** strength, e.g. "500 mg" */
  strength: string;
  form: MedForm;
  color: string;
  /** how many units each time (e.g. 1 tablet, 5 ml) */
  perDose: number;
  times: string[];
  /** days of the week it's taken (0 = Sunday); empty means every day */
  days: number[];
  /** every N days from `start` (overrides `days` when above 1) */
  every: number;
  start: string;
  end: string;
  /** units on hand when last counted, and when they were counted; null = not tracking */
  stock: number | null;
  stockAt: number;
  /** warn when this many days are left */
  lowDays: number;
  remind: boolean;
  /** "after food", "with water" … */
  note: string;
  paused?: boolean;
};

export type DoseLog = { s: 'taken' | 'skipped'; at: number };
type Meds = { list: Med[]; log: Record<string, Record<string, DoseLog>> };
export const MEDS = createStore<Meds>('mypaperday.meds.v1', { list: [], log: {} });
export const useMeds = MEDS.use;

export const DEFAULT_TIMES = { morning: '08:00', noon: '13:00', night: '21:00' } as const;

export function newMed(today: string, patch: Partial<Med> = {}): Med {
  return {
    id: uid(), name: '', strength: '', form: 'tablet', color: PILL_COLORS[0], perDose: 1, times: ['08:00'], days: [], every: 1,
    start: today, end: '', stock: null, stockAt: Date.now(), lowDays: 5, remind: true, note: '', ...patch,
  };
}

export const saveMed = (m: Med) => MEDS.set(s => ({
  ...s,
  list: s.list.some(x => x.id === m.id) ? s.list.map(x => (x.id === m.id ? m : x)) : [...s.list, m],
}));
export const deleteMed = (id: string) => MEDS.set(s => ({ ...s, list: s.list.filter(x => x.id !== id) }));

export function logDose(day: string, medId: string, time: string, s: DoseLog['s'] | null) {
  MEDS.set(v => {
    const dayLog = { ...(v.log[day] ?? {}) };
    if (s) dayLog[`${medId}@${time}`] = { s, at: Date.now() };
    else delete dayLog[`${medId}@${time}`];
    return { ...v, log: { ...v.log, [day]: dayLog } };
  });
}

const dayNum = (k: string) => Math.round(parseKey(k).getTime() / 86400000);

/** Is this medicine due on this day at all? */
export function dueOn(m: Med, day: string) {
  if (m.paused || !m.times.length) return false;
  if (day < m.start || (m.end && day > m.end)) return false;
  if (m.every > 1) return (dayNum(day) - dayNum(m.start)) % m.every === 0;
  return !m.days.length || m.days.includes(parseKey(day).getDay());
}

export type Dose = { med: Med; time: string; key: string; log?: DoseLog };
/** All doses on a day, in time order. */
export function dosesOn(s: Meds, day: string): Dose[] {
  const out: Dose[] = [];
  for (const med of s.list) if (dueOn(med, day)) for (const time of [...med.times].sort()) {
    const key = `${med.id}@${time}`;
    out.push({ med, time, key, log: s.log[day]?.[key] });
  }
  return out.sort((a, b) => a.time.localeCompare(b.time) || a.med.name.localeCompare(b.med.name));
}

/** How a day went: null when nothing was due. */
export function dayStatus(s: Meds, day: string, today: string): 'all' | 'some' | 'none' | 'open' | null {
  const d = dosesOn(s, day);
  if (!d.length) return null;
  const taken = d.filter(x => x.log?.s === 'taken').length;
  if (taken === d.length) return 'all';
  if (day >= today) return taken ? 'some' : 'open';
  return taken ? 'some' : 'none';
}

/** Units left now: the last count, less every dose marked taken since it was counted. */
export function stockLeft(s: Meds, m: Med) {
  if (m.stock == null) return null;
  let used = 0;
  for (const l of Object.values(s.log))
    for (const [k, v] of Object.entries(l)) if (v.s === 'taken' && v.at > (m.stockAt ?? 0) && k.startsWith(m.id + '@')) used += m.perDose;
  return Math.max(0, m.stock - used);
}

/** Days the stock will last at the current schedule (rough). */
export function daysLeft(s: Meds, m: Med) {
  const left = stockLeft(s, m);
  if (left == null) return null;
  const perWeek = m.times.length * m.perDose * (m.every > 1 ? 7 / m.every : m.days.length || 7);
  return perWeek ? Math.floor(left / (perWeek / 7)) : null;
}

export const unitOf = (m: Med, n = m.perDose) => {
  const u = FORMS.find(f => f.id === m.form)?.unit ?? 'dose';
  return `${n} ${u}${n === 1 || u === 'ml' ? '' : 's'}`;
};
export const doseLine = (m: Med) => [unitOf(m), m.strength].filter(Boolean).join(' · ');

/** Taken / due over a range of days, for the history view. */
export function adherence(s: Meds, from: string, to: string) {
  let due = 0, taken = 0;
  for (let d = from; d <= to; d = dateKey(addDays(parseKey(d), 1))) {
    const list = dosesOn(s, d);
    due += list.length;
    taken += list.filter(x => x.log?.s === 'taken').length;
  }
  return { due, taken, pct: due ? Math.round((taken / due) * 100) : null };
}

/** The next two weeks of medicine reminders, for the server to push. Ids start with `med:`. */
export function upcomingMedReminders(s: Meds, from = new Date()) {
  const out: { id: string; at: number; text: string }[] = [];
  for (let i = 0; i < 14; i++) {
    const day = dateKey(addDays(from, i));
    for (const d of dosesOn(s, day)) {
      if (!d.med.remind || d.log) continue;
      const at = new Date(`${day}T${d.time}:00`).getTime();
      if (at > Date.now() - 60_000) out.push({ id: `med:${d.med.id}@${day}@${d.time}`.slice(0, 64), at, text: `${d.med.name} · ${doseLine(d.med)}`.slice(0, 200) });
    }
  }
  return out;
}

/* ---------- moving over from the old tick list ---------- */

type OldSupps = { list: { id: string; name: string; when: 'morning' | 'noon' | 'night' }[]; taken: Record<string, string[]> };
if (typeof window !== 'undefined') {
  try {
    const old = JSON.parse(localStorage.getItem('mypaperday.supplements.v1') || 'null') as OldSupps | null;
    if (old?.list?.length && !MEDS.get().list.length) {
      const today = dateKey(new Date());
      const list = old.list.map(x => newMed(today, { id: x.id, name: x.name, times: [DEFAULT_TIMES[x.when] ?? '08:00'], start: dateKey(addDays(new Date(), -60)), remind: false }));
      const log: Meds['log'] = {};
      for (const [day, ids] of Object.entries(old.taken ?? {})) {
        for (const id of ids) {
          const m = list.find(x => x.id === id);
          if (m) (log[day] ??= {})[`${id}@${m.times[0]}`] = { s: 'taken', at: parseKey(day).getTime() + 9 * 3600_000 };
        }
      }
      MEDS.set({ list, log });
    }
  } catch {}
}
