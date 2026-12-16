'use client';
import { createStore } from './store';

/*
 * Which cards Today shows, and in what order. Synced with the account (the key starts with
 * mypaperday.), and the phone app reads and writes the same record: `{ cards, onboarded }`.
 * Missing or empty `cards` means the calm default set. Ids are kept stable: the phone knows
 * plan, habits, water, sleep, meds, reading, steps, money, savings, meals, trip and news.
 */

export type CardId =
  | 'plan' | 'habits' | 'water' | 'sleep' | 'meds' | 'reading' | 'steps' | 'news'
  | 'money' | 'savings' | 'meals' | 'trip' | 'routines' | 'checkin' | 'focus' | 'countdowns' | 'coach';

/** Every card Today can show, in the fixed order the Arrange sheet lists them. */
export const CARD_IDS: CardId[] = [
  'plan', 'habits', 'water', 'meds', 'checkin', 'sleep', 'steps', 'reading',
  'money', 'savings', 'meals', 'trip', 'routines', 'focus', 'countdowns', 'coach', 'news',
];

/** The plain name for each card, as the Arrange sheet and the card menu say it. */
export const CARD_NAMES: Record<CardId, string> = {
  plan: 'Plan my day', habits: 'My habits', water: 'Water', meds: 'Medicines', checkin: 'How’s today?',
  sleep: 'Sleep', steps: 'Steps', reading: 'Reading', money: 'Money', savings: 'Savings',
  meals: 'Meals', trip: 'Next trip',
  routines: 'Routines', focus: 'Focus timer', countdowns: 'Coming up', coach: 'Your coach', news: 'Morning Paper',
};

/** A new person's Today, until they choose. */
export const DEFAULT_CARDS: CardId[] = ['plan', 'habits', 'water', 'meds', 'checkin'];

/** What Today looked like before it could be arranged: given to people who already use the site. */
export const LEGACY_CARDS: CardId[] = [
  'plan', 'routines', 'meds', 'checkin', 'water', 'sleep', 'steps', 'reading', 'habits', 'countdowns', 'focus', 'coach', 'news',
];

/** Older names that mean the same card ('move' is the steps-and-workouts card). */
const ALIAS: Record<string, CardId> = { move: 'steps', habit: 'habits', paper: 'news', 'check-in': 'checkin' };

/** offered: cards already put on Today once by themselves (the first trip, meal, spend…), so hiding one sticks. */
export type TodayState = { cards: string[]; onboarded: boolean; offered?: string[] };
export const TODAY = createStore<TodayState>('mypaperday.today.v1', { cards: [], onboarded: false });
export const useToday = TODAY.use;

const isCard = (s: string): s is CardId => (CARD_IDS as string[]).includes(s);

/** The cards to show, in order: known ids only, no repeats; the default set when nothing is chosen. */
export function chosenCards(s: TodayState): CardId[] {
  const raw = Array.isArray(s.cards) ? s.cards : [];
  const out: CardId[] = [];
  for (const x of raw) {
    if (typeof x !== 'string') continue;
    const id = ALIAS[x] ?? x;
    if (isCard(id) && !out.includes(id)) out.push(id);
  }
  return out.length ? out : [...DEFAULT_CARDS];
}

export const setCards = (cards: CardId[]) => TODAY.set(s => ({ ...s, cards: [...cards] }));

/** The first-run setup is finished (or skipped). Keeps any other fields the phone wrote. */
export const finishWelcome = (cards?: CardId[]) =>
  TODAY.set(s => ({ ...s, onboarded: true, ...(cards && cards.length ? { cards: [...cards] } : {}) }));

export function hideCard(id: CardId) {
  const cur = chosenCards(TODAY.get());
  if (cur.length <= 1) return;
  setCards(cur.filter(x => x !== id));
}

export function showCard(id: CardId, at?: number) {
  const cur = chosenCards(TODAY.get()).filter(x => x !== id);
  cur.splice(at == null ? cur.length : Math.max(0, Math.min(at, cur.length)), 0, id);
  setCards(cur);
}

/**
 * The first time someone starts using a feature (plans a trip, a meal, logs a spend, starts a savings jar),
 * its card appears on Today by itself, once. If they hide it later it stays hidden.
 */
export function offerCard(id: CardId) {
  const s = TODAY.get();
  const offered = Array.isArray(s.offered) ? s.offered : [];
  if (offered.includes(id)) return;
  const cur = chosenCards(s);
  if (!cur.includes(id)) {
    const at = id === 'trip' ? Math.min(1, cur.length) : cur.length; // a coming trip sits right under the plan
    cur.splice(at, 0, id);
  }
  TODAY.set(x => ({ ...x, cards: cur, offered: [...offered, id] }));
}

/** Move a shown card one place earlier (-1) or later (+1). */
export function moveCard(id: CardId, by: -1 | 1) {
  const cur = chosenCards(TODAY.get());
  const i = cur.indexOf(id), j = i + by;
  if (i < 0 || j < 0 || j >= cur.length) return;
  [cur[i], cur[j]] = [cur[j], cur[i]];
  setCards(cur);
}

/* ---------- "left from yesterday", put aside for the day ---------- */

/** the day the carry-over strip was waved away; it comes back the next day if anything is left */
export const CARRY_ASIDE = createStore<string>('tackday.carryaside.v1', '');
