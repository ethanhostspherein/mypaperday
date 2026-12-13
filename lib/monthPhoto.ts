'use client';
import { THEMES, photoSrcSet, photoUrl, preloadPhoto, type MonthPhoto } from './photos';
import { usePrefs } from './prefs';
import { useCustomPhotos } from './customPhotos';

export type ShownPhoto = { key: string; src: string; srcSet?: string; pos: string; tone: 'light' | 'dark'; by?: string; custom: boolean };

const wrap = (m: number) => ((m % 12) + 12) % 12;

/** The photo a month shows: the user's own if they set one, else the chosen set's. */
export function useMonthPhotos() {
  const { theme } = usePrefs();
  const custom = useCustomPhotos();
  const set = THEMES[theme]?.photos ?? THEMES.alps.photos;
  const get = (month: number): ShownPhoto => {
    const m = wrap(month);
    const c = custom[m];
    if (c) return { key: c.url, src: c.url, pos: c.pos, tone: c.tone, custom: true };
    const ph: MonthPhoto = set[m];
    return { key: ph.id, src: photoUrl(ph, 1600), srcSet: photoSrcSet(ph), pos: ph.pos, tone: ph.tone, by: ph.by, custom: false };
  };
  const preload = (month: number) => { if (!custom[wrap(month)]) preloadPhoto(set[wrap(month)]); };
  return { get, preload };
}
