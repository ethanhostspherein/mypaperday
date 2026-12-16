'use client';
import { createStore } from './store';
import { occursOn, type Repeat } from './repeat';
import { addDays, dateKey } from './dates';
import { MEDS, upcomingMedReminders } from './meds';

/*
 * Accounts and sync, on the device side.
 *
 * Everything MyPaperDay keeps is in localStorage under tackday.* and mypaperday.* keys. When signed in,
 * each change to one of those keys is stamped with the time and sent to the server; changes from other
 * devices are pulled in when the page opens, comes back into view, and every minute while it's open.
 * The newest version of a key wins. The first time a device joins an account, the two are merged
 * (lists by id, day-by-day records by day) so nothing written before signing in is lost.
 */

export type Account = {
  /** null while the first check is running */
  user: { id: number; email: string; name: string; picture: string } | null | undefined;
  google: boolean;
  dev: boolean;
  status: 'idle' | 'syncing' | 'offline' | 'error';
  lastSync: number;
  push: boolean;
};
export const ACCOUNT = createStore<Account>('mypaperday.sync.account', { user: undefined, google: false, dev: false, status: 'idle', lastSync: 0, push: false });
export const useAccount = ACCOUNT.use;

const META = 'mypaperday.sync.meta';
type Meta = { since: number; linked: number | null; t: Record<string, number> };

// caches and per-device state that should not travel
const SKIP = /^(tackday\.(weather|holidays|paper|fired|timer|prefs)|mypaperday\.sync)/;
export const synced = (k: string | null): k is string => !!k && /^(tackday|mypaperday)\./.test(k) && !SKIP.test(k);

let meta: Meta = { since: 0, linked: null, t: {} };
let started = false;
let applying = false;
let pushTimer = 0;
const dirty = new Set<string>();

const readMeta = () => { try { meta = { since: 0, linked: null, t: {}, ...JSON.parse(localStorage.getItem(META) || '{}') }; } catch {} };
const saveMeta = () => { try { origSet.call(localStorage, META, JSON.stringify(meta)); } catch {} };
let origSet: (k: string, v: string) => void = () => {};

/** Watch every write to localStorage, so the sync engine hears about changes from any part of the app. */
function watchWrites() {
  origSet = Storage.prototype.setItem;
  const origRemove = Storage.prototype.removeItem;
  Storage.prototype.setItem = function (k: string, v: string) {
    origSet.call(this, k, v);
    if (this === localStorage && !applying && synced(k)) changed(k);
  };
  Storage.prototype.removeItem = function (k: string) {
    origRemove.call(this, k);
    if (this === localStorage && !applying && synced(k)) changed(k);
  };
}

function changed(k: string) {
  meta.t[k] = Date.now();
  saveMeta();
  if (k === 'tackday.notes.v1' || k === 'mypaperday.meds.v1') scheduleReminders();
  if (!ACCOUNT.get().user) return;
  dirty.add(k);
  clearTimeout(pushTimer);
  pushTimer = window.setTimeout(push, 1500);
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...init?.headers }, credentials: 'same-origin' });
  if (res.status === 401) { ACCOUNT.set(a => ({ ...a, user: null })); throw new Error('signed out'); }
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function push() {
  if (!dirty.size || !ACCOUNT.get().user) return;
  const keys = [...dirty];
  dirty.clear();
  const items = keys.map(k => ({ k, v: localStorage.getItem(k) ?? 'null', t: meta.t[k] ?? Date.now() }));
  ACCOUNT.set(a => ({ ...a, status: 'syncing' }));
  try {
    await api('/api/sync', { method: 'POST', body: JSON.stringify({ items }) });
    ACCOUNT.set(a => ({ ...a, status: 'idle', lastSync: Date.now() }));
  } catch {
    keys.forEach(k => dirty.add(k));
    ACCOUNT.set(a => ({ ...a, status: navigator.onLine ? 'error' : 'offline' }));
  }
}

/** Write a value that came from the server, and tell the open screens (they listen for storage events). */
function apply(k: string, v: string, t: number) {
  applying = true;
  try {
    if (v === 'null') localStorage.removeItem(k); else localStorage.setItem(k, v);
  } finally { applying = false; }
  meta.t[k] = t;
  dispatchEvent(new StorageEvent('storage', { key: k, newValue: v === 'null' ? null : v, storageArea: localStorage }));
}

/** Lists of things with ids are joined (the account's copy wins a tie); records keyed by day are joined day by day. */
export function mergeValues(local: unknown, remote: unknown): unknown {
  const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
  if (Array.isArray(local) && Array.isArray(remote)) {
    const withId = (a: unknown[]) => a.every(x => isObj(x) && typeof x.id === 'string');
    if (withId(local) && withId(remote)) {
      const map = new Map<string, unknown>();
      // samples on this device don't come along into an account that already has notes
      for (const x of local as Record<string, unknown>[]) if (!x.sample) map.set(x.id as string, x);
      for (const x of remote as Record<string, unknown>[]) map.set(x.id as string, x);
      return [...map.values()];
    }
    return remote.length ? remote : local;
  }
  if (isObj(local) && isObj(remote)) {
    const out: Record<string, unknown> = { ...local };
    for (const [k, v] of Object.entries(remote)) out[k] = k in local && isObj(local[k]) && isObj(v) ? { ...(local[k] as object), ...v } : Array.isArray(local[k]) && Array.isArray(v) ? mergeValues(local[k], v) : v;
    return out;
  }
  return remote ?? local;
}

async function pull() {
  const a = ACCOUNT.get();
  if (!a.user || document.visibilityState === 'hidden') return;
  try {
    const first = meta.linked !== a.user.id;
    const { items, now } = await api<{ items: { k: string; v: string; t: number }[]; now: number }>(`/api/sync?since=${first ? 0 : meta.since}`);
    if (first) {
      // joining this device to the account: merge both ways
      const remote = new Map(items.map(i => [i.k, i]));
      for (const i of items) {
        const cur = localStorage.getItem(i.k);
        if (cur == null) { apply(i.k, i.v, i.t); continue; }
        let merged: string;
        try { merged = JSON.stringify(mergeValues(JSON.parse(cur), JSON.parse(i.v))); } catch { merged = i.v; }
        apply(i.k, merged, Date.now());
        if (merged !== i.v) dirty.add(i.k);
      }
      for (let n = 0; n < localStorage.length; n++) {
        const k = localStorage.key(n);
        if (synced(k) && !remote.has(k)) { meta.t[k] ??= Date.now(); dirty.add(k); }
      }
      meta.linked = a.user.id;
    } else {
      for (const i of items) if (i.t > (meta.t[i.k] ?? 0) && !dirty.has(i.k)) apply(i.k, i.v, i.t);
    }
    meta.since = now;
    saveMeta();
    ACCOUNT.set(x => ({ ...x, status: 'idle', lastSync: Date.now() }));
    if (dirty.size) await push();
  } catch {
    ACCOUNT.set(x => ({ ...x, status: navigator.onLine ? 'error' : 'offline' }));
  }
}

export async function refreshAccount() {
  try {
    const me = await (await fetch('/api/auth/me', { cache: 'no-store' })).json();
    ACCOUNT.set(a => ({ ...a, user: me.user ?? null, google: !!me.google, dev: !!me.dev }));
  } catch {
    ACCOUNT.set(a => ({ ...a, user: a.user ?? null, status: 'offline' }));
  }
}

/** Called once by the app shell. */
export function startSync() {
  if (started || typeof window === 'undefined') return;
  started = true;
  readMeta();
  watchWrites();
  refreshAccount().then(() => { pull(); syncReminders(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(); else push(); });
  addEventListener('online', () => { push(); pull(); });
  setInterval(pull, 60_000);
}

export const signIn = () => { location.href = `/api/auth/google?next=${encodeURIComponent(location.pathname)}`; };

export async function signOut(erase = false) {
  await push().catch(() => {});
  // stop this browser's push messages, so whoever signs in next gets their own
  try {
    const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription();
    if (sub) { await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe(); }
  } catch {}
  await fetch(`/api/auth/logout${erase ? '?delete=1' : ''}`, { method: 'POST' }).catch(() => {});
  meta = { since: 0, linked: null, t: meta.t };
  saveMeta();
  ACCOUNT.set(a => ({ ...a, user: null, push: false, lastSync: 0 }));
}

/* ---------- reminders on the server, for push ---------- */

type NoteLite = { id: string; text: string; date: string; time: string; remind?: boolean; done?: boolean; repeat?: Repeat; doneOn?: string[] };
let remTimer = 0;
function scheduleReminders() { clearTimeout(remTimer); remTimer = window.setTimeout(syncReminders, 2000); }

/** The next two weeks of reminders, as exact times, so the server can push them. */
export function upcomingReminders(notes: NoteLite[], from = new Date()) {
  const out: { id: string; at: number; text: string }[] = [];
  for (let i = 0; i < 14; i++) {
    const k = dateKey(addDays(from, i));
    for (const n of notes) {
      if (!n.remind || !n.time || !n.date) continue;
      const on = n.repeat ? occursOn(n.date, n.repeat, k) : n.date === k;
      const done = n.repeat ? n.doneOn?.includes(k) : n.done;
      if (!on || done) continue;
      const at = new Date(`${k}T${n.time}:00`).getTime();
      if (at > from.getTime() - 60_000) out.push({ id: `${n.id}@${k}`, at, text: n.text.slice(0, 200) });
    }
  }
  return out;
}

export async function syncReminders() {
  const a = ACCOUNT.get();
  if (!a.user || !a.push) return;
  let notes: NoteLite[] = [];
  try { notes = JSON.parse(localStorage.getItem('tackday.notes.v1') || '[]'); } catch {}
  const list = [...upcomingReminders(notes), ...upcomingMedReminders(MEDS.get())].sort((a, b) => a.at - b.at).slice(0, 500);
  await api('/api/push/reminders', { method: 'POST', body: JSON.stringify({ list }) }).catch(() => {});
}

/** Subscribe this browser to push, so reminders arrive with the app closed. */
export async function enablePush(): Promise<boolean> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !ACCOUNT.get().user) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const { key } = await (await fetch('/api/push/key')).json();
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (key.length % 4)) % 4)), c => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    await api('/api/push/subscribe', { method: 'POST', body: JSON.stringify(sub.toJSON()) });
    ACCOUNT.set(x => ({ ...x, push: true }));
    await syncReminders();
    return true;
  } catch {
    return false;
  }
}

/** Email-and-password sign-in, sign-up and reset. On success sync starts at once; sign-up and reset return a new recovery code. */
export async function passwordAuth(kind: 'login' | 'signup' | 'reset', body: Record<string, string>): Promise<{ ok?: boolean; error?: string; recovery?: string }> {
  try {
    const r = await fetch(`/api/auth/${kind}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { error: d.error || 'Something went wrong. Please try again.' };
    await refreshAccount();
    pull().then(syncReminders);
    return d;
  } catch {
    return { error: 'You seem to be offline. Please try again when connected.' };
  }
}
