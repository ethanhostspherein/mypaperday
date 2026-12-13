'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, useReducedMotion, useTransform, type Variants } from 'motion/react';
import { usePlanner, type Note } from './PlannerProvider';
import { CheckIcon, ChevronLeft, ChevronRight, PencilIcon, StepsIcon } from './Icons';
import { WeekGoals } from './WeekGoals';
import { HabitTracker } from './HabitTracker';
import { Entry, EntryGhost, type Phase } from './WeekEntry';
import { HolidayTag, JournalLine, WeatherBadge } from './DailyBits';
import { Button, PageHeader, cx } from './ui';
import { parseQuick } from '@/lib/parse';
import { useForecast, useHolidays } from '@/lib/daily';
import { useJournal } from '@/lib/tracking';
import type { DayWeather, Holiday } from '@/lib/sources';
import { DOW, MONTHS, WEEKDAYS, addDays, dateKey, dowIndex, parseKey, shortDate, startOfWeek } from '@/lib/dates';
import { ease, t } from '@/lib/motion';

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} m` : ''}` : `${m} m`);

/** ISO week number (the week containing the Thursday). */
export const isoWeek = (monday: Date) => {
  const th = addDays(monday, 3);
  const day = Math.round((th.getTime() - new Date(th.getFullYear(), 0, 1).getTime()) / 864e5);
  return Math.floor(day / 7) + 1;
};

/**
 * The diary's own inks, all light-dark pairs so dark mode gets a dim warm page with light ink:
 * handwriting ink, printed type, blue-grey ruling, the coral margin line, and the page-stack edge.
 * Also given to the drag ghost, which is portalled outside the diary.
 */
export const DIARY_VARS = cx(
  '[--hand-ink:light-dark(#1f2b4d,#dfe5f6)] [--print:light-dark(#4a4f5c,#c3c0b8)]',
  '[--rule:light-dark(#c6d1de,#ffffff1c)] [--margin:light-dark(#eda594,#d4715c80)]',
  '[--edge:color-mix(in_srgb,var(--paper)_78%,#000)]',
);
/** where entry text starts (after the margin column and the tick) */
const PAD = '[--wpad:76px] max-[601px]:[--wpad:74px]';

// While a touch drag is armed (long-press), the page must not scroll under the finger.
let touchDragArmed = false;
/** while dragging, the whole page shows the grabbing hand */
const GRABBING = ['cursor-grabbing!', '**:cursor-grabbing!'];

/** two open pages side by side (the 3D turn); below this the diary is one page of stacked days */
function useTwoPages() {
  return useSyncExternalStore(
    cb => { const m = matchMedia('(min-width: 900px)'); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => matchMedia('(min-width: 900px)').matches,
    () => true,
  );
}

type Drag = { n: Note; k: string; phase: Phase; width: number };

/**
 * A week-on-two-pages hardback diary lying open: Mon–Wed and the week's goals on the left page,
 * Thu, Fri, a shared Sat/Sun box and the notes on the right.
 */
export function WeekDiary() {
  const { ready, selected, select, today, notesOn, sessions, updateNote, showToast, priorityOn, setPriority } = usePlanner();
  const [hideDone, setHideDone] = useState(false);
  const [said, setSaid] = useState('');
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const gx = useMotionValue(0), gy = useMotionValue(0);
  const twoPages = useTwoPages();
  const reduce = !!useReducedMotion();

  const start = startOfWeek(parseKey(selected));
  const weekKey = dateKey(start);
  // which way the pages turn: forward (next week) or back
  const [shown, setShown] = useState(weekKey);
  const [dir, setDir] = useState<1 | -1>(1);
  if (shown !== weekKey) { setDir(weekKey > shown ? 1 : -1); setShown(weekKey); }
  const turn: Turn = { dir, wide: twoPages, reduce };
  // the day's weather and holidays, printed in each day's heading
  const weather = useForecast();
  const holidays = useHolidays([start.getFullYear(), addDays(start, 6).getFullYear()]);

  useEffect(() => {
    const block = (e: TouchEvent) => { if (touchDragArmed) e.preventDefault(); };
    document.addEventListener('touchmove', block, { passive: false });
    return () => document.removeEventListener('touchmove', block);
  }, []);

  if (!ready) return <div className="min-h-[70vh]" />;

  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const end = days[6];
  // the day's pinned priority goes first
  const perDay = days.map(d => [...notesOn(dateKey(d))].sort((a, b) => +(!!b.priority && !b.repeat) - +(!!a.priority && !a.repeat)));
  const all = perDay.flat();
  const done = all.filter(n => n.done).length;
  const sameMonth = start.getMonth() === end.getMonth();
  const title = sameMonth
    ? `${MONTHS[start.getMonth()]} ${start.getDate()} – ${end.getDate()}, ${end.getFullYear()}`
    : `${MONTHS[start.getMonth()].slice(0, 3)} ${start.getDate()} – ${MONTHS[end.getMonth()].slice(0, 3)} ${end.getDate()}, ${end.getFullYear()}`;
  const range = sameMonth
    ? `${MONTHS[start.getMonth()].slice(0, 3)} ${start.getDate()} – ${end.getDate()}`
    : `${MONTHS[start.getMonth()].slice(0, 3)} ${start.getDate()} – ${MONTHS[end.getMonth()].slice(0, 3)} ${end.getDate()}`;
  const month = sameMonth || start.getFullYear() !== end.getFullYear()
    ? `${MONTHS[start.getMonth()]}${start.getFullYear() !== end.getFullYear() ? ` ${start.getFullYear()} – ${MONTHS[end.getMonth()]}` : ''} ${end.getFullYear()}`
    : `${MONTHS[start.getMonth()]} – ${MONTHS[end.getMonth()]} ${end.getFullYear()}`;
  const week = isoWeek(start);
  const thisWeek = dateKey(startOfWeek(parseKey(today))) === weekKey;
  const pct = all.length ? done / all.length : 0;

  // focus sessions finished inside this week, in total and per day
  const t0 = start.getTime(), t1 = addDays(start, 7).getTime();
  const focusByDay: Record<string, number> = {};
  let focusMin = 0;
  for (const s of sessions) {
    if (s.at < t0 || s.at >= t1) continue;
    focusMin += s.minutes;
    const k = dateKey(new Date(s.at));
    focusByDay[k] = (focusByDay[k] || 0) + s.minutes;
  }
  const busiest = perDay.reduce((best, l, i) => (l.length > perDay[best].length ? i : best), 0);
  const open = all.length - done;
  const summary = { done, total: all.length, open, focus: focusMin ? fmtMin(focusMin) : '0 m', busiest: perDay[busiest].length ? DOW[busiest] : '', pct };

  const moveNote = (n: Note, to: string, refocus = false) => {
    if (n.repeat || to === n.date) return;
    const from = n.date;
    // one priority per day: a pinned note landing on a day that already has one arrives unpinned
    const clash = !!n.priority && !!priorityOn(to) && priorityOn(to)!.id !== n.id;
    updateNote(n.id, clash ? { date: to, priority: undefined } : { date: to });
    const msg = `Moved “${n.text}” to ${shortDate(to)}`;
    setSaid(msg);
    showToast(msg, { label: 'Undo', run: () => updateNote(n.id, { date: from, priority: n.priority }) });
    if (refocus) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-entry="${n.id}"] [data-hand]`)?.focus());
  };

  const pinNote = (n: Note) => {
    const prev = priorityOn(n.date);
    if (n.priority) {
      setPriority(n.id, false);
      const msg = `Unpinned “${n.text}”`;
      setSaid(msg);
      showToast(msg, { label: 'Undo', run: () => setPriority(n.id) });
    } else {
      setPriority(n.id);
      const msg = `Pinned “${n.text}” to the front of ${shortDate(n.date)}`;
      setSaid(msg);
      showToast(msg, { label: 'Undo', run: () => (prev ? setPriority(prev.id) : setPriority(n.id, false)) });
    }
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-entry="${n.id}"] [data-hand]`)?.focus());
  };

  /**
   * Drag an entry to another day. Mouse/pen drag after a few pixels; touch after a long-press,
   * so a plain swipe still scrolls the page. A floating copy follows the pointer; the day under it lights up.
   */
  const grab = (e: React.PointerEvent<HTMLLIElement>, n: Note, k: string) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('[data-nodrag]')) return;
    const li = e.currentTarget;
    const id = e.pointerId;
    const sx = e.clientX, sy = e.clientY;
    const touch = e.pointerType === 'touch';
    let armed = !touch, active = false;
    let to: string | null = null;
    let r: DOMRect | null = null;

    const hold = touch ? window.setTimeout(() => {
      armed = true;
      touchDragArmed = true;
      setDrag({ n, k, phase: 'armed', width: 0 });
      try { navigator.vibrate?.(8); } catch {}
    }, 350) : 0;

    const target = (v: string | null) => { if (v !== to) { to = v; setOver(v); } };

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!active) {
        if (Math.hypot(dx, dy) < 6) return;
        if (!armed) return end(false); // a swipe on touch: let the page scroll
        active = true;
        r = li.getBoundingClientRect();
        gx.jump(r.left); gy.jump(r.top);
        setDrag({ n, k, phase: 'active', width: r.width });
        document.documentElement.classList.add(...GRABBING);
      }
      gx.set(r!.left + dx);
      gy.set(r!.top + dy);
      target(document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-day]')?.dataset.day ?? null);
      if (ev.clientY < 70) scrollBy(0, -14);
      else if (ev.clientY > innerHeight - 50) scrollBy(0, 14);
    };

    const end = (drop: boolean) => {
      clearTimeout(hold);
      touchDragArmed = false;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
      document.documentElement.classList.remove(...GRABBING);
      const dest = to;
      target(null);
      setDrag(null);
      if (!active) return;
      // the pointerup would otherwise click the entry open
      const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', stop, { capture: true }), 0);
      // same render as the ghost leaving: the entry travels from the drop point to its day (or back home)
      if (drop && dest && dest !== k) moveNote(n, dest);
    };
    const up = (ev: PointerEvent) => { if (ev.pointerId === id) end(true); };
    const cancel = (ev: PointerEvent) => { if (ev.pointerId === id) end(false); };

    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
  };

  const jump = (k: string) => {
    const el = document.getElementById(`day-${k}`);
    if (!el) return;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    el.querySelector<HTMLInputElement>('[data-add] input')?.focus({ preventScroll: true });
  };

  const day = (i: number, first: boolean, mirror: boolean, half = false) => {
    const k = dateKey(days[i]);
    return (
      <DayRow key={k} d={days[i]} list={perDay[i]} days={days} hideDone={hideDone} focus={focusByDay[k] || 0}
        weather={weather.on(k)} holidays={holidays.on(k)} compact={half && twoPages}
        first={first} mirror={mirror} half={half} over={over === k} drag={drag} onMove={moveNote} onPin={pinNote} onGrab={grab} />
    );
  };

  return (
    <div data-week className={cx(DIARY_VARS, PAD)}>
      <PageHeader title={title}>
        <div className="flex flex-wrap items-center gap-2 max-[601px]:w-full">
          <Button variant="ghost" active={hideDone} aria-pressed={hideDone} onClick={() => setHideDone(h => !h)} className="whitespace-nowrap">
            <CheckIcon width={14} height={14} className="text-ring" />{hideDone ? 'Showing open only' : 'Hide done'}
          </Button>
          <label>
            <span className="sr-only">Go to the week of a date</span>
            <input type="date" value={selected} onChange={e => { if (e.target.value) select(e.target.value); }}
              className="min-h-10 rounded-[10px] border border-line bg-panel px-3 text-sm text-ink tabular-nums hover:bg-soft" />
          </label>
          <div className="flex gap-0.5 rounded-[11px] bg-soft p-[3px] max-[601px]:ml-auto">
            <SegBtn aria-label="Previous week" onClick={() => select(dateKey(addDays(start, -7)))}><ChevronLeft /></SegBtn>
            <SegBtn on={thisWeek} aria-pressed={thisWeek} onClick={() => select(today)} className="whitespace-nowrap">This week</SegBtn>
            <SegBtn aria-label="Next week" onClick={() => select(dateKey(addDays(start, 7)))}><ChevronRight /></SegBtn>
          </div>
          <Link href={`/review?w=${weekKey}`} aria-label={`Review week ${week}`}
            className="inline-flex min-h-10 items-center justify-center gap-[7px] rounded-[10px] border border-line bg-panel px-3.5 text-sm font-medium whitespace-nowrap text-ink no-underline transition-[transform,background-color] duration-150 ease-out hover:bg-soft active:scale-[.96] active:duration-[60ms] motion-reduce:active:scale-100">
            <StepsIcon width={14} height={14} className="text-ring" />Review week
          </Link>
        </div>
      </PageHeader>

      {/* the cover: deep green linen, stitched round the edge, with the pages lying on it */}
      <div className={cx(
        'relative mb-10 grid grid-cols-[minmax(0,1fr)_14px_minmax(0,1fr)] rounded-[18px] bg-cover p-4 dark:bg-[color-mix(in_srgb,var(--cover)_62%,#000)]',
        '[background-image:repeating-linear-gradient(0deg,#ffffff0a_0_1px,transparent_1px_3px),repeating-linear-gradient(90deg,#0000001a_0_1px,transparent_1px_3px),radial-gradient(120%_90%_at_50%_0%,#ffffff12,transparent_60%)]',
        'shadow-[0_30px_60px_-28px_#000a,0_2px_4px_#0003,inset_0_0_0_1px_#ffffff14,inset_0_-3px_8px_#0003]',
        'max-[900px]:grid-cols-[minmax(0,1fr)] max-[900px]:pt-2.5 max-[601px]:p-2.5 max-[601px]:pt-2',
      )}>
        <span aria-hidden="true" className="pointer-events-none absolute inset-[6px] rounded-[13px] border border-dashed border-[#eadfbf]/40 max-[601px]:inset-[4px]" />

        {/* one page at a time: index tabs on the page's top edge jump between days */}
        <nav aria-label="Jump to a day" className="relative z-[1] col-span-full hidden gap-1 px-2 max-[900px]:flex">
          {days.map((d, i) => {
            const k = dateKey(d);
            const left = perDay[i].filter(n => !n.done).length;
            return (
              <button key={k} onClick={() => jump(k)} aria-label={`${WEEKDAYS[i]} ${d.getDate()}, ${perDay[i].length} notes`}
                className={cx(
                  'relative grid min-h-11 min-w-0 flex-1 cursor-pointer content-center justify-items-center gap-px rounded-t-lg border-0 pt-1 pb-0.5 transition-colors duration-150',
                  k === today ? 'bg-paper' : 'bg-[color-mix(in_srgb,var(--paper)_84%,#000)] hover:bg-paper',
                )}>
                <small className="text-[10px] font-semibold tracking-[0.12em] text-[var(--print)] uppercase">{DOW[i]}</small>
                <b className={cx('[font-family:ui-serif,Georgia,serif] text-[15px] leading-none font-black', k === today ? 'text-acc-strong' : 'text-ink')}>{d.getDate()}</b>
                <i aria-hidden="true" className={cx('absolute top-1 right-1 size-[5px] rounded-full', left ? 'bg-acc' : 'bg-transparent')} />
              </button>
            );
          })}
        </nav>

        <PageSlot side="left" turn={turn}>
          <Leaf key={weekKey} side="left" turn={turn}>
            <header className="flex items-end justify-between gap-3 border-b-2 border-[var(--print)] pb-1.5 min-[900px]:h-[52px] max-[900px]:flex-col max-[900px]:items-stretch max-[900px]:gap-1">
              {/* one page: month and week share a line, the range and summary sit under them */}
              <div className="min-w-0 max-[900px]:flex max-[900px]:items-baseline max-[900px]:justify-between max-[900px]:gap-3">
                <p className="m-0 truncate text-[11px] font-semibold tracking-[0.18em] text-[var(--print)] uppercase">{month}</p>
                <p className="m-0 [font-family:ui-serif,Georgia,serif] text-[20px] leading-tight font-black text-ink">Week {week}</p>
              </div>
              {/* one-page layout: the right page's header joins this one */}
              <div className="min-w-0 min-[900px]:hidden flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="m-0 [font-family:ui-serif,Georgia,serif] text-[15px] leading-tight font-bold text-ink tabular-nums">{range}</p>
                <Summary {...summary} />
              </div>
            </header>
            {day(0, true, false)}
            {day(1, false, false)}
            {day(2, false, false)}
            <WeekGoals week={weekKey} part="goals" className="border-t border-[color-mix(in_srgb,var(--print)_45%,transparent)] max-[900px]:hidden" />
          </Leaf>
        </PageSlot>

        {/* the sewn binding: the pages fall into the gutter */}
        <div aria-hidden="true" className="relative z-[3] bg-[linear-gradient(90deg,color-mix(in_srgb,var(--paper)_72%,#000),color-mix(in_srgb,var(--paper)_45%,#000)_50%,color-mix(in_srgb,var(--paper)_72%,#000))] max-[900px]:hidden">
          <span className="absolute inset-y-8 left-1/2 -ml-px border-l-2 border-dashed border-[#efe5cc]/55" />
        </div>

        <PageSlot side="right" turn={turn}>
          <Leaf key={weekKey} side="right" turn={turn}>
            <header className="flex flex-col items-end justify-end border-b-2 border-[var(--print)] pb-1.5 text-right max-[900px]:hidden min-[900px]:h-[52px]">
              <p className="m-0 [font-family:ui-serif,Georgia,serif] text-[17px] leading-tight font-bold text-ink tabular-nums">{range}</p>
              <Summary {...summary} />
            </header>
            {day(3, true, true)}
            {day(4, false, true)}
            {day(5, false, true, true)}
            {day(6, false, true, true)}
            <WeekGoals week={weekKey} part="goals" className="border-t border-[color-mix(in_srgb,var(--print)_45%,transparent)] min-[900px]:hidden" />
            {/* two pages: the tracker sits above the notes; one page: its own block after goals and notes */}
            <HabitTracker days={days} className="border-t border-[color-mix(in_srgb,var(--print)_45%,transparent)] max-[900px]:order-last max-[900px]:pb-2" />
            <WeekGoals week={weekKey} part="notes" className="border-t border-[color-mix(in_srgb,var(--print)_45%,transparent)]" />
          </Leaf>
        </PageSlot>

        <Ribbon turnKey={weekKey} dir={dir} />
      </div>
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
      {/* no exit: on drop the ghost hands its layoutId straight to the entry, which travels from here */}
      {drag?.phase === 'active' && <EntryGhost key={drag.n.id} n={drag.n} width={drag.width} gx={gx} gy={gy} vars={cx(DIARY_VARS, PAD)} />}
    </div>
  );
}

function SegBtn({ on, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean }) {
  return (
    <button
      {...p}
      className={cx(
        'grid min-h-[38px] min-w-[38px] cursor-pointer place-items-center rounded-lg border-0 px-3 text-sm font-medium transition-[background-color,color,transform,box-shadow] duration-150 active:scale-[.96] active:duration-[60ms] motion-reduce:active:scale-100',
        on ? 'bg-panel text-ink shadow-[0_1px_3px_#0000001f]' : 'bg-transparent text-mute hover:text-ink',
        className,
      )}
    />
  );
}

/** The week in one printed line at the top of the right page: a tiny ring, then done · open · focus · busiest. */
function Summary({ done, total, open, focus, busiest, pct }: { done: number; total: number; open: number; focus: string; busiest: string; pct: number }) {
  return (
    <p aria-live="polite" className="m-0 flex min-w-0 items-center justify-end gap-1.5 text-[11.5px] leading-5 text-mute tabular-nums">
      <svg viewBox="0 0 20 20" aria-hidden="true" className="size-3.5 flex-none">
        <circle cx="10" cy="10" r="7.5" fill="none" stroke="var(--rule)" strokeWidth="2.5" />
        <g transform="rotate(-90 10 10)">
          <motion.circle cx="10" cy="10" r="7.5" fill="none" stroke="var(--ring)" strokeWidth="2.5" strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: pct, opacity: pct ? 1 : 0 }} transition={{ duration: 0.5, ease: ease.out }} />
        </g>
      </svg>
      <span className="sr-only">{total ? `${done} of ${total} done, ${open} open, ${focus} focus${busiest ? `, busiest ${busiest}` : ''}` : `Nothing planned yet, ${focus} focus`}</span>
      <span aria-hidden="true" className="truncate whitespace-nowrap">
        {total ? <><Roll v={done} /> of <Roll v={total} /> done · <Roll v={open} /> open</> : 'Nothing planned yet'}
        {' · '}<Roll v={focus} /> focus
        {busiest && <span className="max-[1279px]:hidden max-[900px]:inline"> · busiest <Roll v={busiest} /></span>}
      </span>
    </p>
  );
}

/** A value that rolls to its next number instead of jumping (old one leaves up, new one rises in). */
function Roll({ v }: { v: string | number }) {
  return (
    <span className="inline-grid overflow-hidden align-bottom">
      <AnimatePresence initial={false}>
        <motion.span key={v} className="[grid-area:1/1]"
          initial={{ y: '0.7em', opacity: 0 }} animate={{ y: 0, opacity: 1, transition: t.base }} exit={{ y: '-0.7em', opacity: 0, transition: t.exit }}>
          {v}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Satin bookmark from the top of the gutter, hanging out past the bottom edge. Sways when the page turns. */
function Ribbon({ turnKey, dir }: { turnKey: string; dir: 1 | -1 }) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduce || !ref.current) return;
    // dragged along by the turning page, then settles like cloth
    animate(ref.current, { rotate: [0, 5 * dir, -3 * dir, 1.4 * dir, -0.5 * dir, 0] }, { duration: 1.5, times: [0, 0.22, 0.48, 0.7, 0.86, 1], ease: 'easeInOut' });
  }, [turnKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div ref={ref} aria-hidden="true" style={{ originY: 0 }}
      className="pointer-events-none absolute top-[5px] bottom-[-30px] left-[calc(50%+14px)] z-[5] w-3 drop-shadow-[1px_2px_1.5px_#0005] max-[900px]:right-[3px] max-[900px]:left-auto max-[601px]:w-2">
      <div className="size-full bg-acc [clip-path:polygon(0_0,100%_0,100%_100%,50%_calc(100%-7px),0_100%)] [background-image:linear-gradient(90deg,#0000002a,#ffffff38_42%,#0000001a_60%,#00000033)]" />
    </motion.div>
  );
}

/* ---------- the page turn ---------- */

type Turn = { dir: 1 | -1; wide: boolean; reduce: boolean };
type Side = 'left' | 'right';

/** One page position. Old and new pages share its single grid cell while the page turns. */
function PageSlot({ side, turn, children }: { side: Side; turn: Turn; children: React.ReactNode }) {
  return (
    <div className={cx('grid [perspective:1800px]', side === 'left' ? '[perspective-origin:100%_50%]' : '[perspective-origin:0%_50%]')}>
      <AnimatePresence initial={false} custom={turn}>{children}</AnimatePresence>
    </div>
  );
}

/**
 * Turning forward, the right page lifts off the gutter and swings over (first half, rotateY 0 → -90°),
 * then the next week's left page comes down onto the left (second half, 90° → 0). The new right page is
 * already underneath. Back is the mirror image. One page (phones): slide + fade. Reduced: crossfade.
 */
const leafVariants = (side: Side): Variants => {
  const lift = side === 'left' ? 90 : -90; // the angle at which this page stands edge-on above the gutter
  const turnsOut = (c: Turn) => (side === 'right') === (c.dir === 1);
  const half = 0.26;
  return {
    enter: (c: Turn) => c.reduce ? { opacity: 0 }
      : !c.wide ? { opacity: 0, x: c.dir * 40, rotateY: 0 }
      : turnsOut(c) ? { opacity: 1, rotateY: 0, zIndex: 0 }
      : { opacity: 1, rotateY: lift, zIndex: 2 },
    center: (c: Turn) => c.reduce ? { opacity: 1, transition: t.base }
      : !c.wide ? { opacity: 1, x: 0, rotateY: 0, transition: { duration: 0.32, ease: ease.out } }
      : turnsOut(c) ? { opacity: 1, x: 0, rotateY: 0, transition: { duration: 0 } }
      : { opacity: 1, x: 0, rotateY: 0, transition: { delay: half, duration: half, ease: ease.out }, transitionEnd: { zIndex: 0 } },
    exit: (c: Turn) => c.reduce ? { opacity: 0, transition: t.exit }
      : !c.wide ? { opacity: 0, x: -c.dir * 40, transition: t.exit }
      : turnsOut(c) ? { rotateY: lift, zIndex: 2, transition: { duration: half, ease: ease.in, zIndex: { duration: 0 } } }
      // stays put under the turning page until it is covered
      : { opacity: 0.999, zIndex: 0, transition: { duration: half * 2, zIndex: { duration: 0 } } },
  };
};

/** grain: a faint dot noise; curvature: the paper darkens as it bends into the gutter */
const PAPER = {
  left: '[background-image:linear-gradient(to_left,#00000030,#00000012_2.5%,transparent_9%),radial-gradient(#0000000b_0.6px,transparent_0.9px)] [background-size:100%_100%,4px_4px]',
  right: '[background-image:linear-gradient(to_right,#00000030,#00000012_2.5%,transparent_9%),radial-gradient(#0000000b_0.6px,transparent_0.9px)] [background-size:100%_100%,4px_4px]',
  flat: 'max-[900px]:[background-image:radial-gradient(#0000000b_0.6px,transparent_0.9px)] max-[900px]:[background-size:4px_4px]',
};

function Leaf({ side, turn, children }: { side: Side; turn: Turn; children: React.ReactNode }) {
  const present = useIsPresent();
  const variants = useMemo(() => leafVariants(side), [side]);
  const rotateY = useMotionValue(0);
  // the page darkens as it stands up off the gutter
  const shade = useTransform(rotateY, v => Math.min(1, Math.abs(v) / 90));
  return (
    <motion.div
      custom={turn}
      variants={variants}
      initial="enter"
      animate="center"
      exit="exit"
      inert={!present}
      aria-hidden={!present || undefined}
      style={{ rotateY, originX: side === 'left' ? 1 : 0, backfaceVisibility: 'hidden' }}
      className={cx(
        'relative flex flex-col bg-paper px-[var(--px)] pt-2 pb-3 [grid-area:1/1] [--px:24px] max-[900px]:[--px:16px] max-[601px]:[--px:12px]',
        PAPER[side], PAPER.flat,
        // two pages: equal printed boxes, Sat and Sun share one; a stack of page edges under the outer side
        'min-[900px]:grid min-[900px]:min-h-[clamp(720px,calc(100dvh-170px),1000px)]',
        side === 'left'
          ? 'rounded-l-[6px] rounded-r-[2px] shadow-[-1px_1px_0_var(--edge),-2px_2px_0_var(--paper),-3px_3px_0_var(--edge),-4px_4px_0_var(--paper),-5px_5px_0_var(--edge)] min-[900px]:grid-rows-[52px_repeat(3,minmax(150px,1fr))_190px] max-[900px]:rounded-b-none max-[900px]:rounded-t-[6px] max-[900px]:shadow-none'
          : 'rounded-l-[2px] rounded-r-[6px] shadow-[1px_1px_0_var(--edge),2px_2px_0_var(--paper),3px_3px_0_var(--edge),4px_4px_0_var(--paper),5px_5px_0_var(--edge)] min-[900px]:grid-rows-[52px_repeat(2,minmax(130px,1fr))_repeat(2,minmax(65px,.5fr))_auto_120px] max-[900px]:rounded-t-none max-[900px]:rounded-b-[6px] max-[900px]:shadow-[0_1px_0_var(--edge),0_2px_0_var(--paper),0_3px_0_var(--edge),0_4px_0_var(--paper),0_5px_0_var(--edge)]',
      )}
    >
      {/* the coral margin line, on the outer edge of each page */}
      <span aria-hidden="true" className={cx('pointer-events-none absolute inset-y-0 w-px bg-[var(--margin)] left-[calc(var(--px)+46px)]',
        side === 'right' && 'min-[900px]:right-[calc(var(--px)+40px)] min-[900px]:left-auto')} />
      {children}
      <motion.div aria-hidden="true" style={{ opacity: shade }}
        className={cx('pointer-events-none absolute inset-0 rounded-[inherit]',
          side === 'left'
            ? 'bg-[linear-gradient(to_left,#0000004d,#0000001a_55%,#00000040)]'
            : 'bg-[linear-gradient(to_right,#0000004d,#0000001a_55%,#00000040)]')} />
    </motion.div>
  );
}

/* ---------- one day ---------- */

type RowProps = {
  d: Date; list: Note[]; days: Date[]; hideDone: boolean; focus: number;
  /** first box under the page header (no rule above), right-hand page (margin on the right), Sat/Sun half box */
  first: boolean; mirror: boolean; half: boolean;
  /** the day's forecast (when in range) and holidays */
  weather?: DayWeather; holidays: Holiday[];
  /** a half box on two pages: too short to keep an empty journal line open */
  compact: boolean;
  over: boolean; drag: Drag | null;
  onMove: (n: Note, to: string, refocus?: boolean) => void;
  onPin: (n: Note) => void;
  onGrab: (e: React.PointerEvent<HTMLLIElement>, n: Note, k: string) => void;
};

function DayRow({ d, list: all, days, hideDone, focus, weather, holidays, compact, first, mirror, half, over, drag, onMove, onPin, onGrab }: RowProps) {
  const { today, addNote, enableReminders, showToast, select } = usePlanner();
  const journal = useJournal();
  const [text, setText] = useState('');
  const k = dateKey(d);
  const list = hideDone ? all.filter(n => !n.done) : all;
  const left = all.filter(n => !n.done).length;
  const isToday = k === today;
  const wd = WEEKDAYS[dowIndex(d)];
  // Relative words read from this page's day: "fri" on Wednesday's page is this Friday.
  const preview = text.trim() ? parseQuick(text, d) : null;
  const chips = preview ? preview.tokens.filter(tk => !(tk.kind === 'date' && preview.date === k)) : [];

  // A full day scrolls quietly inside its printed box. A day that fits doesn't clip,
  // so an entry arriving from another day stays visible the whole way.
  const body = useRef<HTMLDivElement>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  // How far the box's height is off the 30px rhythm. The journal line is lifted by this much,
  // so it sits on the next rule; the leftover sliver stays blank under it. (A relative offset
  // never changes the box's size, so measuring it can't feed back into the layout.)
  const [gap, setGap] = useState(0);

  // The one-line journal: days up to today. A half box on two pages is short, so an empty line
  // there folds away to a pencil mark in the heading until it's asked for (or has words).
  const showJournal = k <= today;
  const line = journal[k] ?? '';
  const [writing, setWriting] = useState(false);
  const tucked = compact && !line && k !== today && !writing;
  const footer = useRef<HTMLDivElement>(null);
  const openJournal = () => {
    setWriting(true);
    requestAnimationFrame(() => footer.current?.querySelector('input')?.focus());
  };

  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const pad = spacer.current?.offsetHeight ?? 0;
    setScrolls(el.scrollHeight - pad > el.clientHeight + 1);
    setGap(showJournal && !tucked ? el.clientHeight % 30 : 0);
  });
  const [, bump] = useState(0);
  useEffect(() => {
    const on = () => bump(x => x + 1);
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = text.trim();
    if (!raw) return;
    const p = parseQuick(raw, d);
    const date = p.date ?? k;
    const remind = !!(p.remind && p.time);
    addNote({ text: p.text || raw, date, time: p.time ?? '', ...(p.color ? { color: p.color } : {}), ...(p.repeat ? { repeat: p.repeat } : {}), ...(remind ? { remind } : {}) });
    setText('');
    const ws = dateKey(startOfWeek(d));
    if (dateKey(startOfWeek(parseKey(date))) !== ws) showToast(`Added to ${shortDate(date)}`, { label: 'Show', run: () => select(date) });
    if (remind && !(await enableReminders())) showToast('Notifications are blocked, so the reminder shows inside MyPaperDay only');
  };

  // where the words start, and the matching inset for the add line, empty note and chips
  const textInset = mirror ? 'pl-[var(--wpad)] min-[900px]:pr-10 min-[900px]:pl-[34px]' : 'pl-[var(--wpad)]';

  return (
    <section
      id={`day-${k}`}
      data-day={k}
      aria-labelledby={`dh-${k}`}
      tabIndex={-1}
      className={cx(
        'relative flex min-h-[120px] min-w-0 flex-col pt-1.5 outline-none transition-[background-color,box-shadow] duration-[120ms] ease-out max-[900px]:scroll-mt-[96px] min-[900px]:min-h-0',
        !first && 'border-t border-[color-mix(in_srgb,var(--print)_45%,transparent)]',
        over && 'rounded-[10px] bg-acc/7 shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--acc)_45%,transparent)]',
      )}
    >
      {/* printed day heading: big number, weekday in small caps, a hairline under it */}
      <header id={`dh-${k}`} className={cx('flex items-center gap-2 border-b border-[color-mix(in_srgb,var(--print)_22%,transparent)] pb-1', mirror && 'min-[900px]:flex-row-reverse')}>
        <span className={cx('inline-block w-[46px] shrink-0', mirror && 'min-[900px]:w-[40px] min-[900px]:text-right')}><span className="relative inline-block">
          <b className={cx('inline-block [font-family:ui-serif,Georgia,serif] text-[28px] leading-none font-black tabular-nums', half && 'min-[900px]:text-[22px]', isToday ? 'text-acc-strong' : 'text-ink')}>{d.getDate()}</b>
          {isToday && (
            // today, circled in coral ink
            <svg viewBox="0 0 60 44" aria-hidden="true" className="pointer-events-none absolute -top-[9px] -left-[13px] h-[44px] w-[60px] overflow-visible">
              <motion.path d="M33 4C16 3 4 12 5 24s15 17 30 15 21-10 20-20S40 2 24 6" fill="none" stroke="var(--acc)" strokeWidth="2.2" strokeLinecap="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.52, delay: 0.2, ease: [0.4, 0, 0.2, 1] }} />
            </svg>
          )}
        </span></span>
        <small className={cx('text-[11px] font-semibold tracking-[0.16em] uppercase', isToday ? 'text-acc-strong' : 'text-[var(--print)]')}>{wd}</small>
        {isToday && <span aria-hidden="true" className="-rotate-[5deg] font-hand text-[16px] leading-none font-semibold text-mute">today</span>}
        {holidays.length > 0 && <HolidayMark list={holidays} />}
        <em className={cx('flex min-w-0 items-center gap-2.5 text-[11px] text-mute not-italic tabular-nums', mirror ? 'ml-auto min-[900px]:mr-auto min-[900px]:ml-0' : 'ml-auto')}>
          {weather && <WeatherBadge w={weather} size={12} className="flex-none gap-[3px] text-[11px] text-[var(--print)]" />}
          {all.length > 0 && <span className={cx('whitespace-nowrap', isToday && 'text-acc-strong')}>{left ? `${left} left` : 'all done'}</span>}
          {focus > 0 && <span className="whitespace-nowrap">{fmtMin(focus)} focus</span>}
          {showJournal && tucked && (
            <button type="button" onClick={openJournal} aria-label={`Write one line about ${wd} ${d.getDate()}`} title="Write a line about the day"
              className="-my-1.5 grid size-[26px] flex-none cursor-pointer place-items-center rounded-md border-0 bg-transparent text-[var(--print)] opacity-60 transition-[opacity,background-color] duration-150 hover:bg-[color-mix(in_srgb,var(--hand-ink)_8%,transparent)] hover:opacity-100 focus-visible:opacity-100 [@media(pointer:coarse)]:size-10">
              <PencilIcon width={12} height={12} />
            </button>
          )}
        </em>
      </header>
      <motion.div
        ref={body}
        layoutScroll
        className={cx(
          'relative flex min-h-0 flex-1 flex-col overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          // the ruled lines, 30px apart, scrolling with the writing
          '[background-attachment:local] [background-image:repeating-linear-gradient(to_bottom,transparent_0_29px,var(--rule)_29px_30px)]',
          // fades out just above the journal line (which is lifted by --jgap over the box's last sliver)
          scrolls && 'overflow-y-auto [mask-image:linear-gradient(to_bottom,#000_calc(100%_-_18px_-_var(--jgap)),transparent_calc(100%_-_var(--jgap)))]',
        )}
        style={{ '--jgap': `${gap}px` } as React.CSSProperties}
      >
        <ul aria-label={`Notes for ${wd} ${d.getDate()}`} className="m-0 list-none p-0">
          {list.map(n => (
            <Entry key={n.id} n={n} k={k} days={days} mirror={mirror} onMove={onMove} onPin={onPin} onGrab={onGrab}
              phase={drag && drag.n.id === n.id && drag.k === k ? drag.phase : undefined} />
          ))}
          {hideDone && all.length > 0 && !list.length && (
            <li className={cx('min-h-[30px] font-hand text-[19px] leading-[30px] font-semibold text-mute', textInset)}>All done here</li>
          )}
        </ul>
        <form data-add className="flex-none" onSubmit={submit}>
          <input value={text} onChange={e => setText(e.target.value)} placeholder="+ write here"
            aria-label={`New note for ${wd} ${d.getDate()}. You can type a time, #colour or a repeat, like “call Sam 3pm #blue”`}
            className={cx('min-h-[30px] w-full border-0 bg-transparent py-0 font-hand text-[20px] leading-[30px] font-semibold text-[var(--hand-ink)] placeholder:text-mute placeholder:opacity-60', textInset)} />
          {chips.length > 0 && (
            <p aria-live="polite" className={cx('mt-0.5 mb-1 flex flex-wrap gap-1', textInset)}>
              <AnimatePresence initial={false}>
                {chips.map(tk => (
                  <motion.em key={tk.kind} layout="position" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9, transition: t.exit }} transition={t.quick}
                    className="rounded-full bg-acc/12 px-[7px] py-px text-[11px] font-semibold text-acc-strong not-italic">{tk.label}</motion.em>
                ))}
              </AnimatePresence>
            </p>
          )}
        </form>
        {/* a scrolling day can still bring its last line up clear of the journal line */}
        {scrolls && gap > 0 && <div ref={spacer} aria-hidden="true" className="flex-none" style={{ height: gap }} />}
      </motion.div>
      {showJournal && !tucked && (
        // the box's last ruled line: one line about the day, in hand. Outside the scrolling body, so it never scrolls away.
        <div
          ref={footer}
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setWriting(false); }}
          style={{ top: -gap }}
          className={cx(
            'relative h-[30px] flex-none rounded-[4px] [background-image:linear-gradient(to_top,var(--rule)_1px,transparent_1px)]',
            'has-[input:focus-visible]:outline-[3px] has-[input:focus-visible]:outline-offset-1 has-[input:focus-visible]:outline-acc has-[input:focus-visible]:outline-solid',
          )}
        >
          <PencilIcon width={11} height={11} aria-hidden="true"
            className={cx('pointer-events-none absolute top-[10px] left-[28px] text-[var(--print)] opacity-55', mirror && 'min-[900px]:right-[16px] min-[900px]:left-auto')} />
          <JournalLine day={k} placeholder={isToday ? 'How did today go?' : 'One line about the day…'}
            className={cx(
              'h-[29px] text-[19px]! leading-[30px]! font-semibold text-[var(--hand-ink)]! placeholder:text-mute! placeholder:opacity-60',
              'pr-1! pl-[var(--wpad)]!', mirror && 'min-[900px]:pr-10! min-[900px]:pl-[34px]!',
            )} />
        </div>
      )}
    </section>
  );
}

/** The day's holiday printed in small caps after the weekday (coral when public); truncates when the heading is tight. */
function HolidayMark({ list }: { list: Holiday[] }) {
  const more = list.length - 1;
  return (
    <span className="flex min-w-0 [flex-shrink:50] items-baseline gap-1 text-[10.5px] leading-none tracking-[0.1em] uppercase">
      <HolidayTag h={list[0]} className="min-w-0" />
      {more > 0 && <span className="flex-none text-mute" title={list.slice(1).map(h => h.name).join(', ')}>+{more}<span className="sr-only"> more: {list.slice(1).map(h => h.name).join(', ')}</span></span>}
    </span>
  );
}
