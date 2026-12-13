'use client';
import { useSyncExternalStore } from 'react';

/**
 * The user's own month photos, kept in IndexedDB on this device.
 * Pictures are shrunk to at most 2400px wide and saved as JPEG, so a phone photo stays small.
 */
type Stored = { m: number; blob: Blob; tone: 'light' | 'dark'; pos: string };
export type CustomPhoto = { url: string; tone: 'light' | 'dark'; pos: string };

const DB = 'tackday', STORE = 'photos';
let cache: Record<number, CustomPhoto> = {};
let started = false;
const subs = new Set<() => void>();
const emit = () => { cache = { ...cache }; subs.forEach(f => f()); };

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'm' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const q = fn(db.transaction(STORE, mode).objectStore(STORE));
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}

function start() {
  if (started || typeof indexedDB === 'undefined') return;
  started = true;
  tx<Stored[]>('readonly', s => s.getAll() as IDBRequest<Stored[]>).then(rows => {
    for (const r of rows) cache[r.m] = { url: URL.createObjectURL(r.blob), tone: r.tone, pos: r.pos };
    emit();
  }).catch(() => {});
}

/** Shrinks the picture and reads how bright its top third is (where the month title sits). */
async function prepare(file: File): Promise<{ blob: Blob; tone: 'light' | 'dark' }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d')!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const px = g.getImageData(0, 0, c.width, Math.max(1, Math.round(c.height / 3))).data;
  let sum = 0, n = 0;
  for (let i = 0; i < px.length; i += 4 * 97) { sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; n++; }
  const blob = await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.86));
  return { blob, tone: sum / n > 150 ? 'light' : 'dark' };
}

export async function saveCustomPhoto(m: number, file: File) {
  const { blob, tone } = await prepare(file);
  const row: Stored = { m, blob, tone, pos: '50% 50%' };
  await tx('readwrite', s => s.put(row));
  if (cache[m]) URL.revokeObjectURL(cache[m].url);
  cache[m] = { url: URL.createObjectURL(blob), tone, pos: row.pos };
  emit();
}

export async function removeCustomPhoto(m: number) {
  await tx('readwrite', s => s.delete(m));
  if (cache[m]) URL.revokeObjectURL(cache[m].url);
  delete cache[m];
  emit();
}

export function useCustomPhotos(): Record<number, CustomPhoto> {
  return useSyncExternalStore(
    f => { start(); subs.add(f); return () => subs.delete(f); },
    () => cache,
    () => cache,
  );
}
