'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Star } from 'lucide-react';
import { usePlanner, type Note } from './PlannerProvider';
import { NOTE_BG, cx } from './ui';
import { pop } from '@/lib/motion';
import { shortDate } from '@/lib/dates';

type Opt = { id: string; note?: Note; group: 'none' | 'today' | 'other' };

/**
 * "Working on": a listbox of open notes. Today's notes come first (with the day's priority marked),
 * then everything else still open. Keyboard: arrows, Home/End, PageUp/PageDown, type-ahead,
 * Enter/Space to choose, Escape to close.
 */
export function FocusTaskPicker() {
  const { notes, notesOn, priorityOn, today, timer, setTimerTask } = usePlanner();
  const uid = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const typed = useRef({ s: '', at: 0 });

  const prio = priorityOn(today);
  const { opts, todayCount, otherCount } = useMemo(() => {
    const todays = notesOn(today).filter(n => !n.done);
    const ids = new Set(todays.map(n => n.id));
    const others = notes
      .filter(n => n.text && !n.done && !n.repeat && !ids.has(n.id))
      .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '99').localeCompare(b.time || '99'));
    // the day's priority leads the list
    todays.sort((a, b) => Number(!!b.priority) - Number(!!a.priority));
    const o: Opt[] = [
      { id: '', group: 'none' },
      ...todays.map(n => ({ id: n.id, note: n, group: 'today' as const })),
      ...others.map(n => ({ id: n.id, note: n, group: 'other' as const })),
    ];
    return { opts: o, todayCount: todays.length, otherCount: others.length };
  }, [notes, notesOn, today]);

  // With nothing chosen yet, the day's priority is the obvious thing to work on.
  const didPreselect = useRef(false);
  useEffect(() => {
    if (didPreselect.current) return;
    didPreselect.current = true;
    if (!timer.taskId && !timer.running && prio) setTimerTask(prio.id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const selIndex = Math.max(0, opts.findIndex(o => o.id === timer.taskId));
  const current = opts[selIndex];
  const optId = (i: number) => `${uid}-opt-${i}`;

  const show = (at = selIndex) => { setActive(at); setOpen(true); };
  const close = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); };
  const choose = (i: number) => { setTimerTask(opts[i].id); close(); };

  useEffect(() => { if (open) list.current?.focus(); }, [open]);
  useEffect(() => {
    if (open) document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' });
  }, [open, active]); // eslint-disable-line react-hooks/exhaustive-deps

  const onButtonKey = (e: React.KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      show(e.key === 'ArrowUp' ? Math.max(0, selIndex - 1) : e.key === 'ArrowDown' && open ? Math.min(opts.length - 1, selIndex + 1) : selIndex);
    }
  };

  const onListKey = (e: React.KeyboardEvent) => {
    const last = opts.length - 1;
    const go: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1),
      Home: 0, End: last, PageDown: Math.min(last, active + 8), PageUp: Math.max(0, active - 8),
    };
    if (e.key in go) { e.preventDefault(); setActive(go[e.key]); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); return; }
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') { setTimerTask(opts[active].id); setOpen(false); return; }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      const t = typed.current;
      t.s = now - t.at > 600 ? e.key.toLowerCase() : t.s + e.key.toLowerCase();
      t.at = now;
      const label = (o: Opt) => (o.note?.text ?? 'nothing in particular').toLowerCase();
      const from = t.s.length === 1 ? active + 1 : active;
      for (let k = 0; k < opts.length; k++) {
        const i = (from + k) % opts.length;
        if (label(opts[i]).startsWith(t.s)) { setActive(i); break; }
      }
    }
  };

  const renderOpt = (o: Opt, i: number) => (
    <div
      key={o.id || 'none'}
      id={optId(i)}
      role="option"
      aria-selected={i === selIndex}
      onMouseDown={e => e.preventDefault()}
      onMouseMove={() => active !== i && setActive(i)}
      onClick={() => choose(i)}
      className={cx(
        'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[15px]',
        i === active && 'bg-soft',
      )}
    >
      <OptBody o={o} prioId={prio?.id} />
      <Check aria-hidden="true" size={16} strokeWidth={3} className={cx('flex-none text-acc-strong', i !== selIndex && 'invisible')} />
    </div>
  );

  const groupHead = (id: string, text: string) => (
    <div id={id} role="presentation" className="px-2.5 pt-2.5 pb-1 text-[11px] font-semibold tracking-wide text-mute uppercase">{text}</div>
  );

  return (
    <div className="relative mb-3.5">
      <span id={`${uid}-lab`} className="mb-1.5 block text-xs font-semibold text-mute">Working on</span>
      <button
        ref={btn}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-labelledby={`${uid}-lab ${uid}-btn`}
        id={`${uid}-btn`}
        onMouseDown={e => { if (open) e.preventDefault(); }}
        onClick={() => (open ? close() : show())}
        onKeyDown={onButtonKey}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[10px] border border-line bg-soft px-3 text-left text-base transition-colors duration-150 hover:border-mute focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc"
      >
        <OptBody o={current} prioId={prio?.id} />
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }} className="grid flex-none text-mute">
          <ChevronDown size={18} aria-hidden="true" />
        </motion.span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={list}
            id={`${uid}-list`}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={`${uid}-lab`}
            aria-activedescendant={optId(active)}
            onKeyDown={onListKey}
            onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) close(false); }}
            variants={pop}
            initial="hidden"
            animate="shown"
            exit="hidden"
            style={{ transformOrigin: '50% 0' }}
            className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-[min(340px,55vh)] overflow-y-auto overscroll-contain rounded-xl border border-line bg-panel p-1.5 shadow-pop outline-none"
          >
            {renderOpt(opts[0], 0)}
            {todayCount > 0 && (
              <div role="group" aria-labelledby={`${uid}-g1`}>
                {groupHead(`${uid}-g1`, 'Today')}
                {opts.slice(1, 1 + todayCount).map((o, k) => renderOpt(o, 1 + k))}
              </div>
            )}
            {otherCount > 0 && (
              <div role="group" aria-labelledby={`${uid}-g2`}>
                {groupHead(`${uid}-g2`, 'Other open notes')}
                {opts.slice(1 + todayCount).map((o, k) => renderOpt(o, 1 + todayCount + k))}
              </div>
            )}
            {todayCount + otherCount === 0 && (
              <p className="m-0 px-2.5 py-2 text-[13px] text-mute">No open notes. Add one on your plan to focus on it.</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Colour dot, text, and when it's due. The day's priority gets a star. */
function OptBody({ o, prioId }: { o: Opt; prioId?: string }) {
  const n = o.note;
  if (!n) return <span className="min-w-0 flex-1 truncate text-mute">Nothing in particular</span>;
  const isPrio = n.id === prioId;
  const when = o.group === 'today' ? n.time : [n.date && shortDate(n.date), n.time].filter(Boolean).join(' · ');
  return (
    <>
      <span aria-hidden="true" className={cx('size-3 flex-none rounded-full shadow-[inset_0_0_0_1px_#0000001f]', NOTE_BG[n.color])} />
      <span className="min-w-0 flex-1 truncate">{n.text}</span>
      {isPrio && (
        <span className="inline-flex flex-none items-center gap-1 text-xs font-semibold text-acc-strong">
          <Star size={13} fill="currentColor" aria-hidden="true" />
          <span className="max-[420px]:sr-only">Priority</span>
        </span>
      )}
      {when && <span className="flex-none text-[13px] text-mute tabular-nums">{when}</span>}
    </>
  );
}
