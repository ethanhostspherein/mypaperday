'use client';
import { useSyncExternalStore } from 'react';

/**
 * A tiny localStorage-backed store: one value per key, shared by every component that reads it,
 * and kept in step across tabs. Server render always sees the default.
 */
export function createStore<T>(key: string, initial: T) {
  let value = initial;
  let loaded = false;
  const subs = new Set<() => void>();
  const load = () => {
    if (loaded || typeof window === 'undefined') return;
    loaded = true;
    try { const raw = localStorage.getItem(key); if (raw) value = merge(initial, JSON.parse(raw)); } catch {}
    addEventListener('storage', e => {
      if (e.key !== key) return;
      try { value = e.newValue ? merge(initial, JSON.parse(e.newValue)) : initial; } catch { value = initial; }
      subs.forEach(f => f());
    });
  };
  const get = () => { load(); return value; };
  const set = (next: T | ((v: T) => T)) => {
    load();
    value = typeof next === 'function' ? (next as (v: T) => T)(value) : next;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    subs.forEach(f => f());
  };
  const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
  const use = () => useSyncExternalStore(subscribe, get, () => initial);
  return { get, set, use, subscribe };
}

/** plain objects pick up keys added since the value was saved; everything else is taken as saved */
function merge<T>(initial: T, saved: unknown): T {
  if (initial && typeof initial === 'object' && !Array.isArray(initial) && saved && typeof saved === 'object' && !Array.isArray(saved))
    return { ...initial, ...(saved as object) } as T;
  return saved as T;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
