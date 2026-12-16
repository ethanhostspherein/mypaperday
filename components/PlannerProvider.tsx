'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { addDays, dateKey, fmtTimer } from '@/lib/dates';
import { occursOn, type Repeat } from '@/lib/repeat';
import { SAMPLE_NOTES } from '@/lib/config';
import { ShellToast } from './ShellToast';
import { ringChime, unlockAudio } from '@/lib/ambient';
export type { Repeat } from '@/lib/repeat';

export const COLORS = ['yellow', 'pink', 'blue', 'green', 'orange'] as const;
export type Color = (typeof COLORS)[number];

export type Note = {
  id: string;
  text: string;
  /** YYYY-MM-DD, or '' for an undated pinboard note */
  date: string;
  /** HH:MM or '' */
  time: string;
  color: Color;
  done: boolean;
  /** rotation in degrees, so each note sits a little crooked */
  r: number;
  /** pinboard position, 0..1 of the free space */
  x?: number;
  y?: number;
  sample?: boolean;
  /** a series: `date` is its first day */
  repeat?: Repeat;
  /** for a series, the days it was ticked off */
  doneOn?: string[];
  /** alert at `time` on the day */
  remind?: boolean;
  /** set on the copies notesOn() hands out for a series: the day this copy stands for */
  occ?: string;
  /** free-text notes shown under the title */
  details?: string;
  /** a short checklist inside the note */
  subtasks?: { id: string; text: string; done: boolean }[];
  /** a free-form group, e.g. “Launch”; searchable */
  project?: string;
  /** the day's priority: pinned to the front of the day card. One per day. */
  priority?: boolean;
};

export type Session = { task: string; minutes: number; at: number };

type Timer = { len: number; left: number; running: boolean; taskId: string };

type Ctx = {
  ready: boolean;
  today: string;
  notes: Note[];
  /** every note on a day, series included, sorted by time */
  notesOn: (k: string) => Note[];
  /** notes pinned a moment ago, for the pin-in motion */
  fresh: ReadonlySet<string>;
  selected: string;
  select: (k: string) => void;
  addNote: (n: Partial<Note> & { text: string }) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  placeNotes: (spots: { id: string; x: number; y: number }[], label: string) => void;
  /** for a series, ticks off only the given day (default today) */
  toggleNote: (id: string, day?: string) => void;
  /** asks for permission to show reminders; resolves true if allowed */
  enableReminders: () => Promise<boolean>;
  /** Pins a note as its day's priority. The previous priority stays on the agenda, unpinned. */
  setPriority: (id: string, on?: boolean) => void;
  /** the pinned priority on a day, if any */
  priorityOn: (k: string) => Note | undefined;
  removeNote: (id: string) => void;
  clearSamples: () => void;
  showToast: (text: string, action?: { label: string; run: () => void }) => void;
  editing: { id: string; fresh: boolean } | null;
  openEditor: (id: string, fresh?: boolean) => void;
  closeEditor: () => void;
  newNote: (date?: string) => void;
  /**
   * Kept for older callers. Reading it subscribes that component to the ticking timer;
   * new code should use usePlannerTimer() instead.
   */
  timer: Timer;
  setTimerLength: (seconds: number) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  setTimerTask: (id: string) => void;
  sessions: Session[];
};

/**
 * The focus timer ticks four times a second, so it lives in its own small store instead of
 * the planner context: only the components that show the countdown re-render with it.
 */
type TimerStore = { get: () => Timer; set: (t: Timer) => void; subscribe: (fn: () => void) => () => void };
function createTimerStore(initial: Timer): TimerStore {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: t => { if (t === value) return; value = t; subs.forEach(fn => fn()); },
    subscribe: fn => { subs.add(fn); return () => { subs.delete(fn); }; },
  };
}

const PlannerContext = createContext<Omit<Ctx, 'timer'> | null>(null);
const TimerContext = createContext<TimerStore | null>(null);

/** The live focus timer. Re-renders the caller on every tick while it runs. */
export function usePlannerTimer(): Timer {
  const store = useContext(TimerContext);
  if (!store) throw new Error('usePlannerTimer must be used inside PlannerProvider');
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/**
 * The planner. `timer` is still on the result for older callers, but it is read lazily:
 * only a component that actually reads `timer` re-renders as it ticks.
 */
export const usePlanner = (): Ctx => {
  const c = useContext(PlannerContext);
  const store = useContext(TimerContext);
  if (!c || !store) throw new Error('usePlanner must be used inside PlannerProvider');
  const readsTimer = useRef(false);
  const [tick, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => store.subscribe(() => { if (readsTimer.current) bump(); }), [store]);
  return useMemo(() => {
    const out = { ...c } as Ctx;
    Object.defineProperty(out, 'timer', {
      enumerable: true,
      get: () => { readsTimer.current = true; return store.get(); },
    });
    return out;
  }, [c, store, tick]); // eslint-disable-line react-hooks/exhaustive-deps
};

const NOTES_KEY = 'tackday.notes.v1';
const SESSIONS_KEY = 'tackday.sessions.v1';
const TIMER_KEY = 'tackday.timer.v1';
const FIRED_KEY = 'tackday.fired.v1';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function sampleNotes(): Note[] {
  const now = new Date();
  const at = (n: number | null) => (n === null ? '' : dateKey(addDays(now, n)));
  return SAMPLE_NOTES.map(([text, off, color, time, done, project, priority], i) => ({
    id: 's' + i,
    text,
    date: at(off),
    time,
    color,
    done: !!done,
    r: ((i * 37) % 9) - 4,
    project,
    priority: priority || undefined,
    sample: true,
  }));
}

function read<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const v = JSON.parse(raw);
      if (Array.isArray(v)) return v as T;
    }
  } catch {}
  return fallback();
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}


type Toast = { id: number; text: string; action?: { label: string; run: () => void } };

export function PlannerProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selected, setSelected] = useState('');
  const [editing, setEditing] = useState<Ctx['editing']>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [timer, setTimer] = useState<Timer>({ len: 1500, left: 1500, running: false, taskId: '' });
  // the ticking timer is handed out through this store, not the planner context
  const [timerStore] = useState(() => createTimerStore(timer));
  useLayoutEffect(() => { timerStore.set(timer); }, [timerStore, timer]);
  const [announce, setAnnounce] = useState('');
  const endRef = useRef(0);
  const notesRef = useRef(notes);
  notesRef.current = notes;

  const showToast = useCallback((text: string, action?: Toast['action']) => setToast({ id: Date.now(), text, action }), []);

  // Load on the client only: dates and storage both belong to the viewer's browser.
  useEffect(() => {
    const t = dateKey(new Date());
    setToday(t);
    setSelected(t);
    // a blank draft left behind by a closed tab is never a real note
    setNotes(read(NOTES_KEY, sampleNotes).filter(n => n.text.trim() !== ''));
    setSessions(read(SESSIONS_KEY, () => []));
    try {
      const saved = JSON.parse(localStorage.getItem(TIMER_KEY) || 'null') as (Timer & { endAt: number }) | null;
      if (saved && saved.len > 0) {
        if (saved.running && saved.endAt > Date.now()) {
          endRef.current = saved.endAt;
          setTimer({ len: saved.len, left: (saved.endAt - Date.now()) / 1000, running: true, taskId: saved.taskId });
        } else setTimer({ len: saved.len, left: saved.running ? saved.len : saved.left, running: false, taskId: saved.taskId });
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => { if (ready) write(NOTES_KEY, notes); }, [notes, ready]);
  useEffect(() => { if (ready) write(SESSIONS_KEY, sessions); }, [sessions, ready]);
  // The running timer survives a reload or the installed app being closed.
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(TIMER_KEY, JSON.stringify({ len: timer.len, left: timer.running ? timer.len : timer.left, running: timer.running, taskId: timer.taskId, endAt: endRef.current })); } catch {}
  }, [ready, timer.len, timer.running, timer.taskId, timer.running ? 0 : timer.left]); // eslint-disable-line react-hooks/exhaustive-deps

  // Another tab or the installed app changed the notes: take its version instead of overwriting it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      try {
        if (e.key === NOTES_KEY && e.newValue) setNotes(JSON.parse(e.newValue));
        if (e.key === SESSIONS_KEY && e.newValue) setSessions(JSON.parse(e.newValue));
      } catch {}
    };
    addEventListener('storage', onStorage);
    return () => removeEventListener('storage', onStorage);
  }, []);

  // Left open past midnight, "today" moves on (and the selection with it, if it was on today).
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      const t = dateKey(new Date());
      setToday(prev => {
        if (prev && prev !== t) setSelected(s => (s === prev ? t : s));
        return t;
      });
    };
    const iv = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', check); };
  }, [ready]);

  // Notes being drafted (no text yet) stay out of every view until saved.
  // One-off notes are grouped by day; a series is checked against each day as it's asked for.
  const notesOn = useMemo(() => {
    const single: Record<string, Note[]> = {};
    const series: Note[] = [];
    for (const n of notes) {
      if (!n.date || !n.text) continue;
      if (n.repeat) series.push(n);
      else (single[n.date] ||= []).push(n);
    }
    const cache = new Map<string, Note[]>();
    return (k: string) => {
      let hit = cache.get(k);
      if (hit) return hit;
      hit = [
        ...(single[k] || []),
        ...series.filter(n => occursOn(n.date, n.repeat!, k)).map(n => ({ ...n, date: k, occ: k, done: !!n.doneOn?.includes(k) })),
      ].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
      cache.set(k, hit);
      return hit;
    };
  }, [notes]);
  const priorityOn = useCallback((k: string) => notesOn(k).find(n => n.priority && !n.repeat), [notesOn]);

  // Ids of notes pinned in the last moment, so every view can play the pin-in motion once.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const markFresh = useCallback((id: string) => {
    setFresh(s => new Set(s).add(id));
    setTimeout(() => setFresh(s => { const n = new Set(s); n.delete(id); return n; }), 900);
  }, []);

  const addNote: Ctx['addNote'] = useCallback(partial => {
    const n: Note = { id: uid(), date: '', time: '', color: 'yellow', done: false, r: Math.round(Math.random() * 8 - 4), ...partial };
    setNotes(list => [...list, n]);
    if (n.text) markFresh(n.id);
    return n;
  }, [markFresh]);

  const updateNote = useCallback((id: string, patch: Partial<Note>) => {
    setNotes(list => list.map(n => (n.id === id ? { ...n, ...patch, sample: patch.sample ?? undefined } : n)));
    // a note that lands on a new day, or a new note getting its first words, pins itself in
    const prev = notesRef.current.find(n => n.id === id);
    if ((patch.date !== undefined && patch.date !== prev?.date) || (prev && !prev.text && patch.text)) markFresh(id);
  }, [markFresh]);

  /** Move many notes at once (Tidy up) with one Undo that puts every note back where it was. */
  const placeNotes = useCallback((spots: { id: string; x: number; y: number }[], label: string) => {
    const before = new Map(notesRef.current.map(n => [n.id, { x: n.x, y: n.y }]));
    const to = new Map(spots.map(s => [s.id, s]));
    setNotes(list => list.map(n => (to.has(n.id) ? { ...n, x: to.get(n.id)!.x, y: to.get(n.id)!.y } : n)));
    showToast(label, { label: 'Undo', run: () => setNotes(list => list.map(n => (before.has(n.id) ? { ...n, ...before.get(n.id) } : n))) });
  }, [showToast]);

  // Ticking a sample note doesn't adopt it; only editing its words does.
  const setPriority = useCallback((id: string, on = true) => {
    setNotes(list => {
      const day = list.find(n => n.id === id)?.date;
      return list.map(n => (n.id === id ? { ...n, priority: on || undefined } : on && n.date === day && n.priority ? { ...n, priority: undefined } : n));
    });
  }, []);

  const toggleNote = useCallback((id: string, day?: string) => {
    setNotes(list => list.map(n => {
      if (n.id !== id) return n;
      if (!n.repeat) return { ...n, done: !n.done };
      const k = day || dateKey(new Date());
      const on = new Set(n.doneOn);
      if (on.has(k)) on.delete(k); else on.add(k);
      return { ...n, doneOn: [...on] };
    }));
  }, []);

  const removeNote = useCallback((id: string) => {
    const list = notesRef.current;
    const i = list.findIndex(n => n.id === id);
    if (i < 0) return;
    const gone = list[i];
    setNotes(cur => cur.filter(n => n.id !== id));
    showToast(`Deleted “${gone.text}”`, { label: 'Undo', run: () => setNotes(cur => [...cur.slice(0, i), gone, ...cur.slice(i)]) });
  }, [showToast]);

  const clearSamples = useCallback(() => {
    const before = notesRef.current;
    setNotes(list => list.filter(n => !n.sample));
    showToast('Sample notes cleared', { label: 'Undo', run: () => setNotes(before) });
  }, [showToast]);

  const openEditor = useCallback((id: string, fresh = false) => setEditing({ id, fresh }), []);
  const closeEditor = useCallback(() => {
    setEditing(e => {
      // A brand-new note closed while still blank is thrown away.
      if (e?.fresh) setNotes(list => list.filter(n => n.id !== e.id || n.text.trim() !== ''));
      return null;
    });
  }, []);
  const newNote = useCallback(
    (date?: string) => {
      const n = addNote({ text: '', date: date ?? selected, x: 0.4 + Math.random() * 0.2, y: 0.3 + Math.random() * 0.2 });
      setEditing({ id: n.id, fresh: true });
    },
    [addNote, selected],
  );

  // ---- focus timer ----
  // the end-of-session sound the person picked on the Focus page (desk bell by default)
  const chime = () => ringChime();

  const toggleTimer = useCallback(() => {
    unlockAudio();
    setTimer(t => {
      if (t.running) return { ...t, running: false, left: Math.max(0, (endRef.current - Date.now()) / 1000) };
      const left = t.left <= 0 ? t.len : t.left;
      endRef.current = Date.now() + left * 1000;
      return { ...t, left, running: true };
    });
  }, []);

  useEffect(() => {
    if (!timer.running) return;
    const iv = setInterval(() => {
      const left = Math.max(0, (endRef.current - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(iv);
        chime();
        const task = notesRef.current.find(n => n.id === timer.taskId)?.text || 'Focus session';
        const minutes = Math.round(timer.len / 60);
        setSessions(s => [{ task, minutes, at: Date.now() }, ...s].slice(0, 1000));
        setTimer(t => ({ ...t, left: 0, running: false }));
        setAnnounce(`Focus session complete: ${task}, ${minutes} minutes.`);
        showToast(`Session done: ${minutes} min on “${task}”`, { label: 'Go again', run: () => toggleTimer() });
      } else setTimer(t => ({ ...t, left }));
    }, 250);
    return () => clearInterval(iv);
  }, [timer.running, timer.taskId, timer.len, showToast, toggleTimer]);

  // The tab shows the countdown while running, then gives the route its own title back.
  const baseTitle = useRef('');
  useEffect(() => {
    if (timer.running) {
      if (!baseTitle.current) baseTitle.current = document.title;
      document.title = `${fmtTimer(timer.left)} · ${baseTitle.current}`;
    } else if (baseTitle.current) {
      document.title = baseTitle.current;
      baseTitle.current = '';
    }
  }, [timer.running, timer.left]);

  // ---- reminders ----
  // Browsers can't wake a closed web app at a set time without a push server, so reminders
  // fire while MyPaperDay is open: a tab, a background tab, or the installed app.
  const enableReminders = useCallback(async () => {
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    try { return (await Notification.requestPermission()) === 'granted'; } catch { return false; }
  }, []);

  useEffect(() => {
    if (!ready) return;
    const check = () => {
      const now = new Date();
      const k = dateKey(now);
      const hm = now.toTimeString().slice(0, 5);
      let fired: string[] = [];
      try { fired = JSON.parse(localStorage.getItem(FIRED_KEY) || '[]'); } catch {}
      // due now or in the last 15 minutes, not ticked off, not already announced
      const due = notesOn(k).filter(n => {
        if (!n.remind || !n.time || n.done || n.time > hm) return false;
        const [h, m] = n.time.split(':').map(Number);
        return now.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m).getTime() < 15 * 60_000 && !fired.includes(n.id + '@' + k);
      });
      if (!due.length) return;
      for (const n of due) {
        fired.push(n.id + '@' + k);
        const opts = { body: n.time + (n.repeat ? ' · repeats' : ''), tag: n.id + '@' + k, icon: '/icons/192', badge: '/icons/192' };
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          navigator.serviceWorker?.getRegistration().then(reg => { if (reg) reg.showNotification(n.text, opts); else new Notification(n.text, opts); }).catch(() => {});
        }
        showToast(`Reminder: ${n.text} (${n.time})`, { label: 'Done', run: () => toggleNote(n.id, k) });
      }
      chime();
      try { localStorage.setItem(FIRED_KEY, JSON.stringify(fired.slice(-200))); } catch {}
    };
    check();
    const iv = setInterval(check, 20_000);
    return () => clearInterval(iv);
  }, [ready, notesOn, showToast, toggleNote]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetTimer = useCallback(() => setTimer(t => ({ ...t, running: false, left: t.len })), []);
  const setTimerLength = useCallback((s: number) => setTimer(t => ({ ...t, len: s, left: s, running: false })), []);
  const setTimerTask = useCallback((id: string) => setTimer(t => ({ ...t, taskId: id })), []);

  // No `timer` here: a tick must not re-render every planner user.
  const value = useMemo<Omit<Ctx, 'timer'>>(() => ({
    ready, today, notes, notesOn, fresh, selected, select: setSelected,
    addNote, updateNote, placeNotes, toggleNote, enableReminders, setPriority, priorityOn, removeNote, clearSamples, showToast,
    editing, openEditor, closeEditor, newNote,
    setTimerLength, toggleTimer, resetTimer, setTimerTask, sessions,
  }), [
    ready, today, notes, notesOn, fresh, selected,
    addNote, updateNote, placeNotes, toggleNote, enableReminders, setPriority, priorityOn, removeNote, clearSamples, showToast,
    editing, openEditor, closeEditor, newNote,
    setTimerLength, toggleTimer, resetTimer, setTimerTask, sessions,
  ]);

  return (
    <TimerContext.Provider value={timerStore}>
      <PlannerContext.Provider value={value}>
        {children}
        <p className="sr-only" role="status" aria-live="polite">{announce}</p>
        {toast && <ToastBar key={toast.id} toast={toast} onDone={() => setToast(null)} />}
      </PlannerContext.Provider>
    </TimerContext.Provider>
  );
}

/** The toast itself (motion, timing, pause on hover/focus) lives in ShellToast. */
function ToastBar({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  return <ShellToast toast={toast} onDone={onDone} />;
}
