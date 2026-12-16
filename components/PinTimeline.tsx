'use client';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePlanner, type Note } from './PlannerProvider';
import { ChevronLeft, ChevronRight, RepeatIcon } from './Icons';
import { Check, NOTE_BG, Pin, cx } from './ui';
import { DOW, MONTHS, addDays, dateKey, dowIndex, parseKey } from '@/lib/dates';
import { ease, pop } from '@/lib/motion';
import { PriorityBadge, ProjectTag, pinFor } from './PinNote';

type Col =
  | { kind: 'day'; k: string; d: Date; notes: Note[]; repeats: Note[] }
  | { kind: 'gap'; days: number; key: string };

/** one busy column, for ←/→ */
const STEP = 172;
const TEXT_SHADOW = '[text-shadow:0_1px_3px_#0008]';

/**
 * The pinboard as a strip of days. Every day with notes gets a column; notes hang on strings
 * from its dot on the line. Quiet stretches fold into a small gap so the strip stays short.
 */
export function PinTimeline({ shown }: { shown: Note[] }) {
  const { notesOn, today, openEditor, toggleNote } = usePlanner();
  const reduce = !!useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const todayCol = useRef<HTMLElement>(null);
  const ids = useMemo(() => new Set(shown.map(n => n.id)), [shown]);
  /** where today is relative to the view: 0 in sight, -1 off to the left, 1 off to the right */
  const [away, setAway] = useState<-1 | 0 | 1>(0);

  const { cols, undated } = useMemo(() => {
    const dated = shown.filter(n => n.date && !n.repeat).map(n => n.date);
    const t = parseKey(today);
    let from = addDays(t, -3), to = addDays(t, 14);
    for (const k of dated) { const d = parseKey(k); if (d < from) from = d; if (d > to) to = d; }
    from = addDays(from, -1);
    to = addDays(to, 2);
    const out: Col[] = [];
    let quiet = 0;
    const flush = () => { if (quiet) out.push({ kind: 'gap', days: quiet, key: 'g' + out.length }); quiet = 0; };
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const k = dateKey(d);
      const all = notesOn(k).filter(n => ids.has(n.id));
      const notes = all.filter(n => !n.repeat), repeats = all.filter(n => n.repeat);
      // today and the days either side always show, so there's somewhere to look
      const near = Math.abs((d.getTime() - t.getTime()) / 864e5) <= 1;
      if (!notes.length && !repeats.length && !near && d.getDate() !== 1) { quiet++; continue; }
      if (quiet > 2) flush(); else for (let i = quiet; i > 0; i--) { const q = addDays(d, -i); out.push({ kind: 'day', k: dateKey(q), d: q, notes: [], repeats: [] }); }
      quiet = 0;
      out.push({ kind: 'day', k, d, notes, repeats });
    }
    flush();
    return { cols: out, undated: shown.filter(n => !n.date).length };
  }, [shown, ids, notesOn, today]);

  const todayLeft = () => {
    const s = scroller.current, el = todayCol.current;
    return s && el ? el.offsetLeft + el.offsetWidth / 2 - s.clientWidth * 0.3 : 0;
  };
  const track = useCallback(() => {
    const s = scroller.current, el = todayCol.current;
    if (!s || !el) return;
    const l = el.offsetLeft - s.scrollLeft;
    setAway(l + el.offsetWidth < 0 ? -1 : l > s.clientWidth ? 1 : 0);
  }, []);

  // open on today, a little in from the left edge
  useLayoutEffect(() => {
    const s = scroller.current;
    if (s) s.scrollLeft = todayLeft();
    track();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the wheel scrolls sideways (and lets the page scroll once the strip runs out)
  useEffect(() => {
    const s = scroller.current;
    if (!s) return;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const max = s.scrollWidth - s.clientWidth;
      if ((e.deltaY < 0 && s.scrollLeft <= 0) || (e.deltaY > 0 && s.scrollLeft >= max - 1)) return;
      e.preventDefault();
      s.scrollLeft += e.deltaY;
    };
    s.addEventListener('wheel', wheel, { passive: false });
    return () => s.removeEventListener('wheel', wheel);
  }, []);

  const scrollBy = (left: number) => scroller.current?.scrollBy({ left, behavior: reduce ? 'auto' : 'smooth' });
  const backToToday = () => scroller.current?.scrollTo({ left: todayLeft(), behavior: reduce ? 'auto' : 'smooth' });
  const keys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const page = e.currentTarget.clientWidth * 0.8;
    if (e.key === 'ArrowRight') scrollBy(e.shiftKey ? page : STEP);
    else if (e.key === 'ArrowLeft') scrollBy(-(e.shiftKey ? page : STEP));
    else if (e.key === 't' || e.key === 'T') backToToday();
    else return;
    e.preventDefault();
  };

  // dragging the cork with the mouse pans
  const pan = useRef<{ x: number; left: number } | null>(null);

  let n = 0; // running index for the entrance stagger
  const firstDay = cols.find(x => x.kind === 'day');
  return (
    <div className="absolute inset-0">
      <div
        ref={scroller}
        onScroll={track}
        onKeyDown={keys}
        onPointerDown={e => { if (e.pointerType === 'mouse' && e.button === 0 && !(e.target as HTMLElement).closest('button, [data-tnote]')) pan.current = { x: e.clientX, left: scroller.current!.scrollLeft }; }}
        onPointerMove={e => { const p = pan.current; if (p && scroller.current) scroller.current.scrollLeft = p.left - (e.clientX - p.x); }}
        onPointerUp={() => { pan.current = null; }}
        onPointerLeave={() => { pan.current = null; }}
        tabIndex={0}
        aria-label="Timeline of dated notes. Scroll sideways to move through time; arrow keys scroll, T jumps to today."
        className="absolute inset-0 cursor-grab overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-color:#ffffff66_transparent] [scrollbar-width:thin] active:cursor-grabbing focus-visible:rounded-none focus-visible:outline-3 focus-visible:-outline-offset-[6px] focus-visible:outline-acc"
      >
        <div className="relative flex h-full w-max min-w-full items-stretch px-10 [--axis:132px] max-[700px]:px-4 max-[700px]:[--axis:110px]">
          {/* the line itself: a taut cord across the cork */}
          <motion.i
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1, transition: { duration: 0.7, ease: ease.out } }}
            className="absolute inset-x-0 top-(--axis) -mt-0.5 block h-1 origin-left rounded-[2px] [background:linear-gradient(#fff9,#fff5)] shadow-[0_2px_3px_#0004]"
          />
          {cols.map(c => {
            if (c.kind === 'gap') {
              return (
                <div key={c.key} aria-hidden="true" className="relative w-16 flex-none">
                  <i className="absolute inset-x-0 top-(--axis) z-[1] -mt-0.5 block h-1 [background:repeating-linear-gradient(90deg,#c4935f_0_4px,transparent_4px_9px)]" />
                  <span className="absolute left-1/2 top-[calc(var(--axis)_+_12px)] -translate-x-1/2 whitespace-nowrap rounded-full bg-black/30 px-2 py-0.5 font-sans text-xs font-semibold text-white/80">
                    {c.days} quiet days
                  </span>
                </div>
              );
            }
            const first = c.d.getDate() === 1 || c === firstDay;
            const wk = dowIndex(c.d) > 4;
            const now = c.k === today;
            const past = c.k < today;
            const busy = c.notes.length > 0;
            return (
              <section
                key={c.k}
                ref={now ? todayCol : undefined}
                aria-label={`${DOW[dowIndex(c.d)]} ${c.d.getDate()} ${MONTHS[c.d.getMonth()]}${now ? ', today' : ''}: ${c.notes.length + c.repeats.length} notes`}
                className={cx('relative flex flex-none flex-col items-center', busy ? 'w-[172px] max-[700px]:w-[150px]' : 'w-[34px]', first && 'border-l-2 border-dashed border-white/35')}
              >
                {wk && <span aria-hidden="true" className={cx('absolute bg-black/[.06]', busy ? 'inset-y-0 inset-x-1.5 rounded-[10px]' : 'inset-0')} />}
                {/* today: a coral post driven through the cord, and a line behind the notes */}
                {now && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 -ml-px w-0.5 [background:linear-gradient(#1f5a6300,#1f5a63cc_18%,#1f5a63cc_82%,#1f5a6300)]" />}
                {first && (
                  <b className="absolute left-1.5 top-4 z-[1] whitespace-nowrap font-sans text-[22px] font-extrabold leading-none tracking-[-.02em] text-white [text-shadow:0_1px_4px_#0007]">
                    {MONTHS[c.d.getMonth()]} {c.d.getFullYear() !== parseKey(today).getFullYear() ? c.d.getFullYear() : ''}
                  </b>
                )}
                <div className={cx('absolute grid justify-items-center leading-[1.05] text-white', TEXT_SHADOW, busy ? 'top-[calc(var(--axis)_-_54px)]' : 'top-[calc(var(--axis)_-_30px)]', past && 'opacity-70')}>
                  {busy && <small className="font-sans text-xs font-semibold uppercase tracking-[.06em] opacity-85">{DOW[dowIndex(c.d)]}</small>}
                  <span className={cx('font-sans font-bold tabular-nums', busy ? 'text-lg' : 'text-[13px] opacity-75')}>{c.d.getDate()}</span>
                </div>
                <motion.i
                  aria-hidden="true"
                  animate={now && !reduce ? { boxShadow: ['0 0 0 4px #1f5a6340, 0 1px 3px #0006', '0 0 0 10px #1f5a6300, 0 1px 3px #0006', '0 0 0 4px #1f5a6340, 0 1px 3px #0006'] } : undefined}
                  transition={{ duration: 1.6, delay: 0.6, repeat: 1, ease: ease.out }}
                  className={cx(
                    'absolute top-(--axis) block rounded-full',
                    now ? '-mt-2 size-4 bg-acc shadow-[0_0_0_4px_#1f5a6340,0_1px_3px_#0006]'
                      : busy ? '-mt-[7px] size-3.5 bg-white shadow-[0_0_0_3px_#00000026,0_1px_3px_#0006]'
                      : '-mt-[5px] size-2.5 bg-white shadow-[0_1px_3px_#0006]',
                  )}
                />
                {now && <span className="absolute top-[calc(var(--axis)_+_14px)] z-[2] rounded-full bg-acc-strong px-[9px] py-0.5 font-sans text-[0.8125rem] font-bold text-acc-ink shadow-[0_2px_6px_#0004]">Today</span>}
                {c.repeats.length > 0 && (
                  // repeating notes: small tags tied above the line
                  <div className={cx('absolute bottom-[calc(100%_-_var(--axis)_+_62px)] grid gap-1', busy ? 'inset-x-2' : '-inset-x-10')}>
                    {(busy ? c.repeats : c.repeats.slice(0, 1)).map(r => (
                      <button
                        key={r.id}
                        onClick={() => openEditor(r.id)}
                        title={r.text}
                        aria-label={`${r.text}${r.time ? ` at ${r.time}` : ''}, repeats${r.done ? ', done' : ''}. Edit`}
                        className={cx(
                          'flex min-w-0 cursor-pointer items-center gap-[5px] rounded-md text-left font-sans text-[0.8125rem] font-semibold leading-[1.2] text-note-ink shadow-[0_1px_2px_#0003] transition-[filter] hover:brightness-95 focus-visible:outline-3 focus-visible:outline-acc',
                          busy ? 'px-[7px] py-[3px]' : 'mx-auto w-[22px] justify-center p-[3px]',
                          NOTE_BG[r.color],
                        )}
                      >
                        <RepeatIcon width={11} height={11} className="flex-none" />
                        {busy && (
                          <span className={cx('truncate', r.done && 'line-through opacity-55')}>
                            {r.time && <time className="mr-1 font-bold opacity-70">{r.time}</time>}
                            {r.text}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                {/* notes hang on strings below the cord */}
                <ul className="relative z-[1] m-0 grid max-h-full w-full list-none content-start overflow-y-auto px-3 pb-5 pt-[calc(var(--axis)_+_46px)] [scrollbar-width:none]">
                  {c.notes.map((note, i) => {
                    const idx = n++;
                    const overdue = past && !note.done;
                    const r = note.r * 0.6;
                    return (
                      <motion.li
                        key={note.id}
                        initial={{ opacity: 0, y: -16, rotate: r + 6 }}
                        animate={{ opacity: 1, y: 0, rotate: r }}
                        transition={{ duration: 0.52, ease: ease.out, delay: Math.min(idx, 18) * 0.045 + 0.25 }}
                        style={{ '--pin': pinFor(note.id) } as React.CSSProperties}
                        className={cx('relative origin-top hover:z-[3]', i > 0 && '-mt-[18px]')}
                      >
                        {i === 0 && <i aria-hidden="true" className="absolute bottom-full left-1/2 -ml-[.75px] block h-10 w-[1.5px] bg-white/80 shadow-[1px_0_1px_#0003]" />}
                        <motion.div
                          data-tnote
                          whileHover={reduce ? undefined : { y: -3, rotate: -r }}
                          transition={{ duration: 0.2, ease: ease.out }}
                          className={cx(
                            'relative grid min-h-[104px] grid-cols-[1fr_auto] gap-x-1.5 gap-y-1 px-2.5 pb-2.5 pt-5 text-note-ink transition-shadow duration-200 ease-out',
                            'after:absolute after:bottom-0 after:right-0 after:size-5 after:content-[""] after:[background:linear-gradient(135deg,transparent_50%,#0000001a_50%)]',
                            overdue
                              ? 'shadow-[0_0_0_2px_#1f5a6399,2px_12px_16px_-8px_#0008] hover:shadow-[0_0_0_2px_#1f5a6399,4px_18px_22px_-8px_#0009]'
                              : 'shadow-[0_1px_1px_#0002,2px_12px_16px_-8px_#0008] hover:shadow-[0_1px_1px_#0002,4px_18px_22px_-8px_#0009]',
                            NOTE_BG[note.color],
                          )}
                        >
                          <Pin className="top-1!" />
                          {note.priority && <PriorityBadge className="right-1.5 top-1.5" />}
                          <button
                            onClick={() => openEditor(note.id)}
                            aria-label={`${note.text}${note.time ? ` at ${note.time}` : ''}${note.priority ? ', the day’s priority' : ''}${note.project ? `, ${note.project}` : ''}${note.done ? ', done' : overdue ? ', overdue' : ''}. Edit`}
                            className="col-span-full grid cursor-pointer gap-[3px] text-left text-inherit focus-visible:outline-3 focus-visible:outline-acc"
                          >
                            {note.time && <time className="font-sans text-[0.8125rem] font-bold tabular-nums text-note-mute">{note.time}</time>}
                            <span className={cx('font-hand text-[19px] font-bold leading-[1.05] [overflow-wrap:anywhere]', note.done && 'line-through opacity-50')}>{note.text}</span>
                          </button>
                          <span className="flex min-w-0 flex-wrap items-end gap-1.5 self-end pr-7">
                            {overdue && <small className="font-sans text-xs font-bold uppercase tracking-[.05em] text-[#a1301a]">Overdue</small>}
                            <ProjectTag project={note.project} />
                          </span>
                          <span className="absolute bottom-1.5 right-1.5 z-[1]">
                            <Check size={24} done={note.done} onToggle={() => toggleNote(note.id, note.date)} label={`Done: ${note.text}`} color={note.color} />
                          </span>
                        </motion.div>
                      </motion.li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
        {undated > 0 && (
          <p className="sticky bottom-2.5 left-4 m-0 w-max max-w-[calc(100%_-_32px)] -translate-y-9 rounded-full bg-black/30 px-[11px] py-[3px] text-sm text-white">
            {undated} without a date aren’t on the line. Switch to Board or Grouped to see them.
          </p>
        )}
      </div>
      {/* back to today, from wherever the strip has been scrolled */}
      <AnimatePresence>
        {away !== 0 && (
          <motion.button
            key="today"
            variants={pop}
            initial="hidden"
            animate="shown"
            exit="hidden"
            onClick={backToToday}
            className={cx(
              'absolute top-3 z-10 inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full bg-acc-strong px-3 font-sans text-sm font-bold text-acc-ink shadow-[0_2px_8px_#0005] hover:brightness-110 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white pointer-coarse:min-h-11',
              away < 0 ? 'left-3' : 'right-3',
            )}
          >
            {away < 0 && <ChevronLeft width={14} height={14} />}
            Today
            {away > 0 && <ChevronRight width={14} height={14} />}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
