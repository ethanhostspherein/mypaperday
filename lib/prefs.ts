'use client';
import { useSyncExternalStore } from 'react';
import type { ThemeId } from './photos';
import type { Lang } from './i18n';
import { isCountry, type Country, type NewsSection, type Place } from './sources';

/** Look-and-feel and daily-feed settings, kept on this device. */
/** night: the Night glass look, frosted glass on deep plum (always dark) */
export type Appearance = 'system' | 'light' | 'dark' | 'night';
export type Prefs = {
  theme: ThemeId;
  appearance: Appearance;
  /** where the weather is for; none until the person sets one */
  place: Place | null;
  units: 'c' | 'f';
  /** which sections the morning paper prints, in order */
  news: NewsSection[];
  /** whose public holidays show on the calendar; null hides them */
  country: Country | null;
  /** also show observances (festivals, awareness days), not only public holidays */
  observances: boolean;
  /** animate today's weather over the calendar photo */
  sky: boolean;
  /** the words on screen: English or Hindi */
  lang: Lang;
  /** bigger words everywhere (the class text-lg-ui on <html>) */
  largeText: boolean;
  /** single-key shortcuts: 1–6 switch views, N new note, T today, / search */
  shortcuts: boolean;
};

const KEY = 'tackday.prefs.v1';

/** A first guess at the country, from the browser's language or time zone. */
function guessCountry(): Country {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region ?? '';
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return 'IN';
    if (isCountry(region)) return region;
  } catch {}
  return 'IN';
}

const BASE: Prefs = { theme: 'coast', appearance: 'system', place: null, units: 'c', news: ['world', 'india'], country: 'IN', observances: false, sky: true, lang: 'en', largeText: false, shortcuts: true };
let current: Prefs = BASE;
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  let saved: Partial<Prefs> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  const country = guessCountry();
  // in India the festivals (Diwali, Holi, Raksha Bandhan…) are most of what people want to see
  current = { ...BASE, country, observances: country === 'IN', ...saved };
}

export function applyAppearance(a: Appearance) {
  // the CSS build turns light-dark() into variables keyed off the system setting;
  // data-scheme (see styles/base.css) points them at the saved choice instead
  const el = document.documentElement;
  el.style.colorScheme = a === 'system' ? '' : a === 'night' ? 'dark' : a;
  if (a === 'system') delete el.dataset.scheme; else el.dataset.scheme = a;
  // the phone's status bar takes the page's colour
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', a === 'night' ? '#1b1236' : '#1f5a63');
}

/** Larger text: a class on <html> that the stylesheet scales the type from. */
export function applyLargeText(on: boolean) {
  document.documentElement.classList.toggle('text-lg-ui', on);
}

export function setPrefs(patch: Partial<Prefs>) {
  load();
  current = { ...current, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch {}
  if (patch.appearance) applyAppearance(current.appearance);
  if (patch.largeText !== undefined) applyLargeText(current.largeText);
  if (patch.lang) document.documentElement.lang = current.lang === 'hi' ? 'hi' : 'en';
  subs.forEach(f => f());
}

export function getPrefs(): Prefs { load(); return current; }

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    f => { subs.add(f); return () => subs.delete(f); },
    () => { load(); return current; },
    () => BASE,
  );
}

/** Runs before first paint (inlined in <head>) so a dark page never flashes light and large text never jumps. */
export const PREFS_BOOT = `try{var p=JSON.parse(localStorage.getItem('${KEY}')||'{}');if(p.appearance==='light'||p.appearance==='dark'||p.appearance==='night'){document.documentElement.style.colorScheme=p.appearance==='night'?'dark':p.appearance;document.documentElement.dataset.scheme=p.appearance}if(p.lang==='hi')document.documentElement.lang='hi';if(p.largeText)document.documentElement.classList.add('text-lg-ui')}catch(e){}`;
