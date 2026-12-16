'use client';
import { useEffect, useRef } from 'react';
import { usePlanner } from './PlannerProvider';
import { useHabits, streak } from '@/lib/tracking';
import { celebrate, isMilestone } from '@/lib/celebrate';

/**
 * The moments that need no card's help, mounted once by the Header:
 *  - DayDone: when the last thing on today's plan is ticked off, the "Day done" stamp comes down
 *    (once a day: untick and tick again and it stays quiet).
 *  - Streaks: when a habit's run climbs to 7, 30 or 100 days, a burst of paper confetti.
 * Only changes seen while the app is open count: opening the app on an already-finished day, or with
 * a long streak already standing, celebrates nothing.
 */
export function Delight() {
  return (<><DayDone /><Streaks /><GlassSheen /></>);
}

function DayDone() {
  const { ready, today, notesOn } = usePlanner();
  const list = ready && today ? notesOn(today) : [];
  const all = list.length > 0 && list.every(n => n.done);
  const prev = useRef<{ day: string; all: boolean } | null>(null);
  useEffect(() => {
    if (!ready || !today) return;
    const was = prev.current;
    prev.current = { day: today, all };
    if (!was || was.day !== today || was.all || !all) return;
    try {
      if (localStorage.getItem('mpd.dayDone') === today) return;
      localStorage.setItem('mpd.dayDone', today);
    } catch { /* private mode: celebrate anyway */ }
    celebrate('day-done');
  }, [ready, today, all]);
  return null;
}

function Streaks() {
  const habits = useHabits();
  const { today } = usePlanner();
  const prev = useRef<Map<string, number> | null>(null);
  const shown = useRef(new Set<string>());
  useEffect(() => {
    if (!today) return;
    const now = new Map(habits.list.map(h => [h.id, streak(habits, h.id, today)]));
    const was = prev.current;
    prev.current = now;
    if (!was) return;
    for (const h of habits.list) {
      const n = now.get(h.id) ?? 0, before = was.get(h.id) ?? 0;
      const key = `${h.id}:${n}:${today}`;
      if (n > before && isMilestone(n) && !shown.current.has(key)) {
        shown.current.add(key);
        celebrate('streak', { n, label: h.name });
        break;
      }
    }
  }, [habits, today]);
  return null;
}

/**
 * Night glass only: the light on the pane under the pointer follows it. One passive pointermove
 * listener, at most one style write per animation frame, and only to the card (or header) under the
 * pointer, as --mx / --my in its own pixels (styles/base.css paints the sheen from them).
 * Mouse and trackpad only, and never under Reduce Motion.
 */
function GlassSheen() {
  useEffect(() => {
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    let frame = 0, x = 0, y = 0, target: Element | null = null, lit: HTMLElement | null = null;
    const clear = () => { lit?.style.removeProperty('--mx'); lit?.style.removeProperty('--my'); lit = null; };
    const paint = () => {
      frame = 0;
      const el = target instanceof Element ? target.closest<HTMLElement>('.card, .app-bar') : null;
      if (el !== lit) clear();
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${Math.round(x - r.left)}px`);
      el.style.setProperty('--my', `${Math.round(y - r.top)}px`);
      lit = el;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !fine.matches || still.matches || root.dataset.scheme !== 'night') { if (lit) clear(); return; }
      x = e.clientX; y = e.clientY; target = e.target as Element | null;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const leave = () => { if (frame) cancelAnimationFrame(frame); frame = 0; clear(); };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    return () => { window.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); leave(); };
  }, []);
  return null;
}
