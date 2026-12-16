'use client';
/**
 * Trips: where you're going, when, the plan for each day, what to pack, the tickets, the money and notes.
 *
 * Saved under `mypaperday.trips.v1`, so it syncs to your account like everything else.
 * The phone app reads and writes the same key with the same shape, so keep `Trip` exactly as it is.
 * Days are 'YYYY-MM-DD'; the budget is a whole number of paise, like everything in lib/money.ts.
 * Money spent on a trip lives in lib/money.ts as ordinary spends with `trip` set to the trip's id.
 */
import { useSyncExternalStore } from 'react';
import { createStore, uid } from './store';
import { MONEY, daysBetween, type Spend } from './money';
import { offerCard } from './today';

export type BookingKind = 'train' | 'flight' | 'bus' | 'hotel' | 'cab' | 'other';
export type PlanItem = { id: string; time?: string; text: string; done?: boolean };
export type PackItem = { id: string; text: string; done: boolean };
export type Booking = { id: string; kind: BookingKind; title: string; ref?: string; when?: string; note?: string };
export type Trip = {
  id: string; name: string; place: string; start: string; end: string;
  /** the plan for each day of the trip, keyed by 'YYYY-MM-DD', in the order they are done */
  plan: Record<string, PlanItem[]>;
  packing: PackItem[];
  bookings: Booking[];
  /** paise */
  budget?: number;
  notes?: string;
};
export type Trips = { trips: Trip[] };
export type TripStatus = 'upcoming' | 'now' | 'past';

export const BOOKING_KINDS: BookingKind[] = ['train', 'flight', 'bus', 'hotel', 'cab', 'other'];
/** the longest trip we lay out day by day */
export const MAX_TRIP_DAYS = 60;

/* ------------------------------------------------------------------ days */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(2, '0');
export const isDay = (s: unknown): s is string => typeof s === 'string' && DAY.test(s) && !Number.isNaN(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));
/** the day `n` days after 'YYYY-MM-DD' */
export function addDay(day: string, n: number): string {
  const d = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10) + n));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** every day of the trip, first to last (at most MAX_TRIP_DAYS) */
export function tripDays(t: Pick<Trip, 'start' | 'end'>): string[] {
  const n = Math.min(MAX_TRIP_DAYS, Math.max(0, daysBetween(t.start, t.end) + 1));
  return Array.from({ length: n }, (_, i) => addDay(t.start, i));
}
export const tripLength = (t: Pick<Trip, 'start' | 'end'>) => Math.max(1, daysBetween(t.start, t.end) + 1);

/** before it starts, while it's on (start and end days included), or over */
export function tripStatus(t: Pick<Trip, 'start' | 'end'>, today: string): TripStatus {
  return today < t.start ? 'upcoming' : today > t.end ? 'past' : 'now';
}
/** whole days from today to the first day (0 on the day you leave, negative once it has started) */
export const daysUntil = (t: Pick<Trip, 'start'>, today: string) => daysBetween(today, t.start);
/** which day of the trip today is, 1 on the first day; null when today is not on the trip */
export function dayOfTrip(t: Pick<Trip, 'start' | 'end'>, today: string): number | null {
  return tripStatus(t, today) === 'now' ? daysBetween(t.start, today) + 1 : null;
}

/** trips on now and coming up (soonest first), and the ones that are over (latest first) */
export function splitTrips(trips: Trip[], today: string) {
  const ahead = trips.filter(t => t.end >= today).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  const past = trips.filter(t => t.end < today).sort((a, b) => b.end.localeCompare(a.end) || b.start.localeCompare(a.start));
  return { ahead, past };
}
/** the trip you're on, or else the next one; null when there is none */
export function nextTrip(trips: Trip[], today: string): Trip | null {
  return splitTrips(trips, today).ahead[0] ?? null;
}
/** the trips that include a day */
export const tripsOn = (trips: Trip[], day: string) => trips.filter(t => t.start <= day && day <= t.end);

/**
 * Where trips cross one row of a calendar (a week): for each trip touching the row, the first and last
 * column it covers, whether it starts or ends there, and a lane (0, 1, …) so trips that overlap stack.
 * `row` holds the row's days in column order; blanks (days of another month) are null.
 */
export function bandSegments(trips: Trip[], row: (string | null)[]) {
  const segs: { trip: Trip; from: number; to: number; first: boolean; last: boolean; lane: number }[] = [];
  const sorted = [...trips].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
  for (const trip of sorted) {
    let from = -1, to = -1;
    row.forEach((d, c) => { if (d && trip.start <= d && d <= trip.end) { if (from < 0) from = c; to = c; } });
    if (from < 0) continue;
    let lane = 0;
    while (segs.some(s => s.lane === lane && s.from <= to && from <= s.to)) lane++;
    segs.push({ trip, from, to, first: row[from] === trip.start, last: row[to] === trip.end, lane });
  }
  return segs;
}

/* ------------------------------------------------------------------ plan, packing, money */

/** the day's plan items, and how many are ticked */
export function planOn(t: Trip, day: string) {
  const items = t.plan[day] ?? [];
  return { items, done: items.filter(i => i.done).length };
}

export function packingProgress(t: Pick<Trip, 'packing'>) {
  const total = t.packing.length, done = t.packing.filter(p => p.done).length;
  return { done, total, frac: total ? done / total : 0, all: total > 0 && done === total };
}

/** the same item written a little differently: "Phone  charger" and "phone charger" are one thing */
export const packKey = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
/**
 * Adds a template's items to a packing list: anything already on the list (or repeated in the template)
 * is left out, so a template can be added twice, or two templates together, without doubles.
 * Items already there keep their ticks and their order; new ones go at the end, unticked.
 */
export function mergeTemplate(packing: PackItem[], items: string[], makeId: () => string = uid): PackItem[] {
  const have = new Set(packing.map(p => packKey(p.text)));
  const out = [...packing];
  for (const raw of items) {
    const text = raw.trim().replace(/\s+/g, ' ');
    const k = packKey(text);
    if (!k || have.has(k)) continue;
    have.add(k);
    out.push({ id: makeId(), text, done: false });
  }
  return out;
}

/** spends tagged with this trip, newest day first */
export const tripSpends = (spends: Spend[], tripId: string) =>
  spends.filter(s => s.trip === tripId).sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at);
/** what's been spent on a trip, in paise */
export const tripSpent = (spends: Spend[], tripId: string) => spends.reduce((t, s) => (s.trip === tripId ? t + s.amt : t), 0);
/** the trip's money against its budget: amber from 80% used, red when over (like the monthly budget) */
export function tripMoney(t: Pick<Trip, 'id' | 'budget'>, spends: Spend[]) {
  const spent = tripSpent(spends, t.id);
  const budget = t.budget && t.budget > 0 ? t.budget : 0;
  const used = budget ? spent / budget : 0;
  const state: 'none' | 'ok' | 'near' | 'over' = !budget ? 'none' : spent > budget ? 'over' : used >= 0.8 ? 'near' : 'ok';
  return { spent, budget, left: budget - spent, used, state };
}

/** moves one item in a list from one place to another (out-of-range moves change nothing) */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const out = [...list];
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x);
  return out;
}

/** 'HH:MM' (24 hour) or nothing */
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
/**
 * Where a new plan item goes: a timed item goes before the first item with a later time,
 * so the day stays in time order however it was arranged; an untimed one goes at the end.
 */
export function insertByTime(items: PlanItem[], item: PlanItem): PlanItem[] {
  if (!item.time) return [...items, item];
  const i = items.findIndex(x => x.time && x.time > item.time!);
  return i < 0 ? [...items, item] : [...items.slice(0, i), item, ...items.slice(i)];
}

/** the plan moved with the trip: every day shifted by `n` days (a trip moved a week later keeps its days in order) */
export function shiftPlan(plan: Trip['plan'], n: number): Trip['plan'] {
  if (!n) return plan;
  return Object.fromEntries(Object.entries(plan).map(([d, items]) => [addDay(d, n), items]));
}

/** what's wrong with a new trip, if anything: no place, a date missing, the end before the start, too long */
export function checkTrip(place: string, start: string, end: string): 'place' | 'dates' | 'order' | 'long' | null {
  if (!place.trim()) return 'place';
  if (!isDay(start) || !isDay(end)) return 'dates';
  if (end < start) return 'order';
  if (daysBetween(start, end) + 1 > MAX_TRIP_DAYS) return 'long';
  return null;
}

/* ------------------------------------------------------------------ packing templates */

export type TemplateKey = 'hills' | 'beach' | 'pilgrimage' | 'work' | 'wedding' | 'kids';
export const TEMPLATE_KEYS: TemplateKey[] = ['hills', 'beach', 'pilgrimage', 'work', 'wedding', 'kids'];
export const TEMPLATE_NAMES: Record<TemplateKey, string> = {
  hills: 'Hills', beach: 'Beach', pilgrimage: 'Pilgrimage', work: 'Work trip', wedding: 'Wedding', kids: 'With kids',
};
/** what to take, written plainly; shared ones ("Phone charger") are merged when two templates are used */
export const TEMPLATES: Record<TemplateKey, string[]> = {
  hills: ['Warm jacket', 'Thermal innerwear', 'Woollen cap', 'Gloves', 'Woollen socks', 'Walking shoes', 'Raincoat', 'Cold cream', 'Lip balm', 'Sunscreen', 'Torch', 'Motion sickness tablets', 'Medicines', 'Phone charger', 'ID card'],
  beach: ['Swimwear', 'Sunscreen', 'Sunglasses', 'Cap or hat', 'Flip-flops', 'Beach towel', 'Light cotton clothes', 'Mosquito repellent', 'Waterproof phone pouch', 'Water bottle', 'Medicines', 'Phone charger', 'ID card'],
  pilgrimage: ['Slip-on footwear', 'Modest clothes', 'Shawl or dupatta', 'Small bag for offerings', 'Cash in small notes', 'Water bottle', 'Pain relief balm', 'Umbrella', 'Torch', 'Medicines', 'Phone charger', 'ID card'],
  work: ['Laptop and charger', 'Formal clothes', 'Formal shoes', 'Visiting cards', 'Notebook and pen', 'Power bank', 'Office ID card', 'Phone charger', 'ID card', 'Medicines'],
  wedding: ['Wedding outfits', 'Matching footwear', 'Jewellery', 'Gift or shagun envelope', 'Safety pins', 'Makeup kit', 'Perfume', 'Comfortable flats', 'Power bank', 'Phone charger', 'ID card', 'Medicines'],
  kids: ['Diapers and wipes', 'Kids’ medicines', 'Thermometer', 'Snacks', 'Sippy cup or bottle', 'Favourite toy', 'Colouring book and crayons', 'Extra clothes', 'Hand sanitiser', 'Water bottle', 'Medicines', 'Phone charger', 'ID card'],
};

/* ------------------------------------------------------------------ cleaning what was saved */

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const isKind = (v: unknown): v is BookingKind => typeof v === 'string' && (BOOKING_KINDS as string[]).includes(v);
/** whatever comes back from storage or another device, made safe to read (unknown fields are kept) */
export function cleanTrips(raw: Partial<Trips> | null | undefined): Trips {
  const list = Array.isArray(raw?.trips) ? raw.trips : [];
  return {
    ...(raw ?? {}),
    trips: list.filter(t => t && isDay(t.start) && isDay(t.end) && (str(t.place) || str(t.name))).map(t => {
      const plan: Record<string, PlanItem[]> = {};
      if (t.plan && typeof t.plan === 'object') {
        for (const [d, items] of Object.entries(t.plan)) {
          if (!isDay(d) || !Array.isArray(items)) continue;
          plan[d] = items.filter(i => i && str(i.text)).map(i => ({ ...i, id: str(i.id) || uid(), text: str(i.text) }));
        }
      }
      const start = t.end < t.start ? t.end : t.start, end = t.end < t.start ? t.start : t.end;
      return {
        ...t,
        id: str(t.id) || uid(), name: str(t.name) || str(t.place), place: str(t.place) || str(t.name), start, end, plan,
        packing: (Array.isArray(t.packing) ? t.packing : []).filter(p => p && str(p.text)).map(p => ({ ...p, id: str(p.id) || uid(), text: str(p.text), done: !!p.done })),
        bookings: (Array.isArray(t.bookings) ? t.bookings : []).filter(b => b && str(b.title)).map(b => ({ ...b, id: str(b.id) || uid(), kind: isKind(b.kind) ? b.kind : 'other', title: str(b.title) })),
      };
    }),
  };
}

/* ------------------------------------------------------------------ the store */

export const TRIPS = createStore<Trips>('mypaperday.trips.v1', { trips: [] });
let lastRaw: Trips | null = null, lastClean: Trips = { trips: [] };
const cached = (raw: Trips) => { if (raw !== lastRaw) { lastRaw = raw; lastClean = cleanTrips(raw); } return lastClean; };
const getClean = () => cached(TRIPS.get());
const empty: Trips = { trips: [] };
/** every trip, cleaned for reading */
export function useTrips(): Trip[] {
  return useSyncExternalStore(TRIPS.subscribe, () => getClean().trips, () => empty.trips);
}
export const getTrip = (id: string) => getClean().trips.find(t => t.id === id) ?? null;

const edit = (f: (t: Trips) => Trips) => TRIPS.set(raw => f(cleanTrips(raw)));
const editTrip = (id: string, f: (t: Trip) => Trip) => edit(x => ({ ...x, trips: x.trips.map(t => (t.id === id ? f(t) : t)) }));

export function addTrip(place: string, start: string, end: string, budget?: number | null): Trip {
  offerCard('trip');
  const p = place.trim().replace(/\s+/g, ' ');
  const t: Trip = { id: uid(), name: p, place: p, start, end, plan: {}, packing: [], bookings: [], ...(budget && budget > 0 ? { budget: Math.round(budget) } : {}) };
  edit(x => ({ ...x, trips: [...x.trips, t] }));
  return t;
}
/** changes a trip's name, place, dates or budget (a budget of 0 or null removes it) */
export function updateTrip(id: string, patch: Partial<Pick<Trip, 'name' | 'place' | 'start' | 'end' | 'notes'>> & { budget?: number | null }) {
  editTrip(id, t => {
    const next: Trip = { ...t, ...patch } as Trip;
    // moving the start moves the plan with it
    if (patch.start && patch.start !== t.start) next.plan = shiftPlan(t.plan, daysBetween(t.start, patch.start));
    if (patch.budget !== undefined) { if (patch.budget && patch.budget > 0) next.budget = Math.round(patch.budget); else delete next.budget; }
    if (patch.notes !== undefined && !patch.notes) delete next.notes;
    return next;
  });
}
/** the spends tagged with a trip lose the tag (they stay in Money as ordinary spends); hands back which ones */
export function unlinkTripSpends(spends: Spend[], tripId: string): { spends: Spend[]; ids: string[] } {
  const ids: string[] = [];
  const out = spends.map(s => {
    if (s.trip !== tripId) return s;
    ids.push(s.id);
    const { trip: _gone, ...rest } = s; // eslint-disable-line @typescript-eslint/no-unused-vars
    return rest as Spend;
  });
  return { spends: ids.length ? out : spends, ids };
}
/** puts the trip tag back on the spends `unlinkTripSpends` took it from (only those still untagged) */
export function relinkTripSpends(spends: Spend[], ids: string[], tripId: string): Spend[] {
  if (!ids.length) return spends;
  const want = new Set(ids);
  return spends.map(s => (want.has(s.id) && !s.trip ? { ...s, trip: tripId } : s));
}

/**
 * Removes a trip, and takes its tag off the spends that were tagged with it, in one go.
 * Hands back a function that puts both back: the trip where it was, and the tag on those spends.
 */
export function deleteTrip(id: string): (() => void) | null {
  const all = getClean().trips;
  const i = all.findIndex(t => t.id === id);
  if (i < 0) return null;
  const gone = all[i];
  edit(x => ({ ...x, trips: x.trips.filter(t => t.id !== id) }));
  let ids: string[] = [];
  MONEY.set(m => {
    const spends = Array.isArray(m?.spends) ? m.spends : [];
    const r = unlinkTripSpends(spends, id);
    ids = r.ids;
    return r.ids.length ? { ...m, spends: r.spends } : m;
  });
  return () => {
    edit(x => (x.trips.some(t => t.id === gone.id) ? x : { ...x, trips: [...x.trips.slice(0, i), gone, ...x.trips.slice(i)] }));
    if (ids.length) MONEY.set(m => ({ ...m, spends: relinkTripSpends(Array.isArray(m?.spends) ? m.spends : [], ids, gone.id) }));
  };
}

/* the day-by-day plan */
const editDay = (id: string, day: string, f: (items: PlanItem[]) => PlanItem[]) =>
  editTrip(id, t => {
    const items = f(t.plan[day] ?? []);
    const plan = { ...t.plan };
    if (items.length) plan[day] = items; else delete plan[day];
    return { ...t, plan };
  });
export function addPlanItem(id: string, day: string, text: string, time?: string): PlanItem | null {
  const tx = text.trim();
  if (!tx) return null;
  const item: PlanItem = { id: uid(), text: tx, ...(isTime(time) ? { time } : {}) };
  editDay(id, day, items => insertByTime(items, item));
  return item;
}
export function updatePlanItem(id: string, day: string, itemId: string, patch: Partial<Omit<PlanItem, 'id'>>) {
  editDay(id, day, items => items.map(i => {
    if (i.id !== itemId) return i;
    const next = { ...i, ...patch };
    if (!isTime(next.time)) delete next.time;
    if (!next.done) delete next.done;
    return next;
  }));
}
export function deletePlanItem(id: string, day: string, itemId: string): (() => void) | null {
  const t = getTrip(id);
  const items = t?.plan[day] ?? [];
  const i = items.findIndex(x => x.id === itemId);
  if (i < 0) return null;
  const gone = items[i];
  editDay(id, day, list => list.filter(x => x.id !== itemId));
  return () => editDay(id, day, list => (list.some(x => x.id === gone.id) ? list : [...list.slice(0, i), gone, ...list.slice(i)]));
}
export const movePlanItem = (id: string, day: string, from: number, to: number) => editDay(id, day, items => moveItem(items, from, to));
/** puts a day's items in the order given (by id), as after a drag */
export const setPlanOrder = (id: string, day: string, ids: string[]) =>
  editDay(id, day, items => [...items].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)));

/* packing */
export function addPackItem(id: string, text: string): boolean {
  const t = getTrip(id);
  if (!t) return false;
  const next = mergeTemplate(t.packing, [text]);
  if (next.length === t.packing.length) return false;
  editTrip(id, x => ({ ...x, packing: mergeTemplate(x.packing, [text]) }));
  return true;
}
/** adds a template's items; gives how many were new */
export function applyTemplate(id: string, items: string[]): number {
  const t = getTrip(id);
  if (!t) return 0;
  const n = mergeTemplate(t.packing, items).length - t.packing.length;
  if (n) editTrip(id, x => ({ ...x, packing: mergeTemplate(x.packing, items) }));
  return n;
}
export const togglePack = (id: string, itemId: string, done: boolean) =>
  editTrip(id, t => ({ ...t, packing: t.packing.map(p => (p.id === itemId ? { ...p, done } : p)) }));
export function deletePackItem(id: string, itemId: string): (() => void) | null {
  const t = getTrip(id);
  const i = t?.packing.findIndex(p => p.id === itemId) ?? -1;
  if (!t || i < 0) return null;
  const gone = t.packing[i];
  editTrip(id, x => ({ ...x, packing: x.packing.filter(p => p.id !== itemId) }));
  return () => editTrip(id, x => (x.packing.some(p => p.id === gone.id) ? x : { ...x, packing: [...x.packing.slice(0, i), gone, ...x.packing.slice(i)] }));
}
/** unticks everything, for the way home */
export const unpackAll = (id: string) => editTrip(id, t => ({ ...t, packing: t.packing.map(p => ({ ...p, done: false })) }));

/* bookings */
const tidyBooking = (b: Booking): Booking => {
  const out: Booking = { id: b.id, kind: isKind(b.kind) ? b.kind : 'other', title: b.title.trim() };
  if (b.ref?.trim()) out.ref = b.ref.trim();
  if (b.when?.trim()) out.when = b.when.trim();
  if (b.note?.trim()) out.note = b.note.trim();
  return out;
};
export function saveBooking(id: string, b: Omit<Booking, 'id'> & { id?: string }): Booking {
  const booking = tidyBooking({ ...b, id: b.id ?? uid() });
  editTrip(id, t => ({
    ...t,
    bookings: t.bookings.some(x => x.id === booking.id) ? t.bookings.map(x => (x.id === booking.id ? booking : x)) : [...t.bookings, booking],
  }));
  return booking;
}
export function deleteBooking(id: string, bookingId: string): (() => void) | null {
  const t = getTrip(id);
  const i = t?.bookings.findIndex(b => b.id === bookingId) ?? -1;
  if (!t || i < 0) return null;
  const gone = t.bookings[i];
  editTrip(id, x => ({ ...x, bookings: x.bookings.filter(b => b.id !== bookingId) }));
  return () => editTrip(id, x => (x.bookings.some(b => b.id === gone.id) ? x : { ...x, bookings: [...x.bookings.slice(0, i), gone, ...x.bookings.slice(i)] }));
}
/** bookings in time order; ones without a time go last, in the order they were added */
export const sortedBookings = (list: Booking[]) =>
  list.map((b, i) => ({ b, i })).sort((x, y) => (x.b.when && y.b.when ? x.b.when.localeCompare(y.b.when) : x.b.when ? -1 : y.b.when ? 1 : x.i - y.i)).map(x => x.b);

/* ------------------------------------------------------------------ finding the place for the weather */

/**
 * Places people travel to that are a state or a region rather than a town (the weather search only
 * knows towns): the town whose forecast stands in for them.
 */
const REGION_TOWNS: Record<string, string> = {
  goa: 'Panjim', 'north goa': 'Mapusa', 'south goa': 'Madgaon', kerala: 'Kochi', ladakh: 'Leh', kashmir: 'Srinagar', sikkim: 'Gangtok',
  andaman: 'Port Blair', 'andaman and nicobar': 'Port Blair', andamans: 'Port Blair', coorg: 'Madikeri', kodagu: 'Madikeri',
  himachal: 'Shimla', 'himachal pradesh': 'Shimla', uttarakhand: 'Dehradun', rajasthan: 'Jaipur', meghalaya: 'Shillong', spiti: 'Kaza',
  lakshadweep: 'Kavaratti', 'char dham': 'Badrinath', kutch: 'Bhuj', 'rann of kutch': 'Bhuj', wayanad: 'Kalpetta', munnar: 'Munnar',
};
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
/** what to search for to get a trip place's weather ("Goa" → "Panaji") */
export const weatherQuery = (place: string) => REGION_TOWNS[fold(place).replace(/\s+/g, ' ')] ?? place.trim();
/**
 * The best search result for a place, India first: the same name in India, then anywhere in India,
 * then the same name elsewhere, then the first result.
 */
export function pickPlace<P extends { name: string; country?: string }>(list: P[], query: string): P | undefined {
  const q = fold(query.split(',')[0]);
  const same = (p: P) => fold(p.name) === q;
  return list.find(p => p.country === 'IN' && same(p)) ?? list.find(p => p.country === 'IN') ?? list.find(same) ?? list[0];
}
