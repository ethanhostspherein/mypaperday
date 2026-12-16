'use client';

import { createPortal } from 'react-dom';
import { motion, useReducedMotion, useSpring, useTransform, useVelocity, type MotionValue } from 'motion/react';
import { usePlanner, type Note } from './PlannerProvider';
import { BellIcon, MoveIcon, PinIcon, RepeatIcon, StepsIcon } from './Icons';
import { cx, usePaperHop } from './ui';
import { REPEAT_LABEL } from '@/lib/repeat';
import { WEEKDAYS, addDays, dateKey, dowIndex, parseKey, shortDate } from '@/lib/dates';
import { ease, t } from '@/lib/motion';

/**
 * Diary ink and print colours, set once on the diary (WeekDiary) and read here:
 * --hand-ink  handwriting (blue-black on paper; light in dark mode)
 * --print     printed type and rules
 */

/** the colour bar at an entry's left edge */
const BAR = { yellow: '#c9a514', pink: '#d9788f', blue: '#5d9fd6', green: '#6aae48', orange: '#e08a3c' } as const;

/**
 * Same column grid for a live entry and its dragged copy: time in the margin, tick, words, menu.
 * On the right-hand page (two-page layouts) the margin is on the outer edge, so the time moves right.
 */
const ROW = 'relative isolate grid min-h-[30px] items-start gap-x-2 rounded-md py-1 pr-0.5 pl-2 grid-cols-[34px_18px_minmax(0,1fr)_30px] max-[601px]:gap-x-1.5';
const ROW_MIRROR = 'min-[900px]:grid-cols-[18px_minmax(0,1fr)_30px_34px]';

/** A line drawn through the words in ink, left to right, line by line (inline background, sliced across wraps). */
export function Strike({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <motion.span
      className="bg-no-repeat [background-image:linear-gradient(currentColor,currentColor)]"
      style={{ backgroundPosition: '0 58%' }}
      initial={false}
      animate={{ backgroundSize: on ? '100% 1.6px' : '0% 1.6px' }}
      transition={on ? { duration: 0.24, ease: [0.4, 0, 0.2, 1] } : t.exit}
    >
      {children}
    </motion.span>
  );
}

/**
 * A small printed box; ticking it draws a hand-written ✓ in ink that overshoots the box a little.
 * The ink goes down wet: a glossy highlight rides along the stroke and fades as it dries (~0.9s),
 * and the paper gives a tiny hop under the pen. The optional props let a table of ticks (the habit
 * tracker) rove focus between boxes.
 */
export function InkTick({ done, onToggle, label, inert: still, tabIndex, disabled, onKeyDown, onFocus, cell, className }: {
  done: boolean; onToggle?: () => void; label: string; inert?: boolean;
  tabIndex?: number; disabled?: boolean; onKeyDown?: React.KeyboardEventHandler<HTMLButtonElement>;
  onFocus?: React.FocusEventHandler<HTMLButtonElement>; cell?: string; className?: string;
}) {
  const hop = usePaperHop<HTMLButtonElement>();
  const reduce = useReducedMotion();
  return (
    <motion.button
      ref={hop.ref}
      type="button"
      aria-label={label}
      aria-pressed={done}
      onClick={onToggle && (() => { if (!done) hop.play(); onToggle(); })}
      tabIndex={still ? -1 : tabIndex}
      disabled={disabled}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      data-cell={cell}
      whileTap={disabled ? undefined : { scale: 0.86 }}
      transition={t.spring}
      className={cx(
        "relative grid size-[16px] flex-none cursor-pointer place-items-center rounded-[3px] border-[1.5px] border-[color-mix(in_srgb,var(--print)_55%,transparent)] bg-transparent p-0 before:absolute before:-inset-3 before:content-['']",
        'disabled:cursor-default disabled:border-dashed disabled:opacity-40',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute -top-[7px] -right-[6px] size-[24px] overflow-visible">
        <motion.path
          d={TICK}
          fill="none" stroke="var(--hand-ink)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={done ? { duration: 0.28, ease: [0.3, 0, 0.2, 1] } : t.exit}
        />
        {/* the wet sheen: a thin light line on the fresh ink, drawn with it, then dried away */}
        {!reduce && (
          <motion.path
            d={TICK}
            fill="none" stroke="#ffffff" strokeWidth={0.9} strokeLinecap="round" strokeLinejoin="round"
            transform="translate(-0.45 -0.55)"
            initial={false}
            animate={done ? { pathLength: 1, opacity: [0.75, 0.75, 0] } : { pathLength: 0, opacity: 0 }}
            transition={done ? { pathLength: { duration: 0.28, ease: [0.3, 0, 0.2, 1] }, opacity: { duration: 1.1, times: [0, 0.3, 1], ease: 'easeOut' } } : t.exit}
            style={{ mixBlendMode: 'soft-light' }}
          />
        )}
      </svg>
    </motion.button>
  );
}
const TICK = 'M4.5 12.5c1.8 1.2 3.3 3.2 4.4 6.2C11.6 11.8 15.6 7 21 3.5';

export type Phase = 'armed' | 'active';
type MoveFn = (n: Note, to: string, refocus?: boolean) => void;

type EntryProps = {
  n: Note; k: string; days: Date[]; mirror?: boolean;
  onMove: MoveFn; onPin: (n: Note) => void;
  phase?: Phase;
  onGrab: (e: React.PointerEvent<HTMLLIElement>, n: Note, k: string) => void;
};

/**
 * One handwritten line in a day. Movable entries share a layoutId, so moving one (menu, Alt+arrows
 * or a drop) makes it travel to its new day. While it is being dragged the floating copy holds the
 * layoutId and this row stays behind as a faint placeholder (a different key, so the id hands over).
 */
export function Entry({ n, k, days, mirror, onMove, onPin, phase, onGrab }: EntryProps) {
  const { fresh, toggleNote } = usePlanner();
  const movable = !n.repeat;
  const lifted = phase === 'active';
  const nextWeek = dateKey(addDays(parseKey(k), 7));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!movable || !e.altKey) return;
    // Up/Down only: Alt+Left/Right is the browser's Back/Forward
    const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    onMove(n, dateKey(addDays(parseKey(k), step)), true);
  };

  return (
    <motion.li
      key={lifted ? 'placeholder' : 'live'}
      layoutId={movable && !lifted ? `went-${n.id}` : undefined}
      layout={movable ? undefined : 'position'}
      initial={fresh.has(n.id) ? { opacity: 0, y: -6 } : false}
      animate={{ opacity: lifted ? 0.35 : 1, y: 0 }}
      transition={{ ...t.base, layout: t.layout }}
      data-entry={n.id}
      onPointerDown={movable ? e => onGrab(e, n, k) : undefined}
      onKeyDown={onKeyDown}
      className={cx(
        ROW, mirror && ROW_MIRROR,
        'group select-none [-webkit-touch-callout:none] transition-colors duration-150',
        movable && 'cursor-grab',
        phase === 'armed' && 'bg-[color-mix(in_srgb,var(--hand-ink)_8%,transparent)]',
      )}
    >
      {fresh.has(n.id) && (
        // a coral tint that fades out after the line arrives
        <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 rounded-md bg-acc/14"
          initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.9, delay: 0.1, ease: ease.out }} />
      )}
      <Face n={n} mirror={mirror} />
      <span className="mt-[4px] grid" data-nodrag>
        <InkTick done={n.done} label={`Done: ${n.text}`} onToggle={() => toggleNote(n.id, n.occ || n.date)} />
      </span>
      <Hand n={n} movable={movable} />
      {movable ? (
        <label
          data-nodrag
          title="Move to another day or pin to the front (or drag)"
          className="relative grid size-[30px] place-items-center rounded-lg text-mute opacity-0 transition-[opacity,background-color,color] duration-150 ease-out hover:bg-[color-mix(in_srgb,var(--hand-ink)_8%,transparent)] hover:text-ink group-hover:opacity-100 group-focus-within:opacity-100 has-[select:focus-visible]:opacity-100 has-[select:focus-visible]:outline-[3px] has-[select:focus-visible]:outline-offset-1 has-[select:focus-visible]:outline-acc has-[select:focus-visible]:outline-solid [@media(hover:none)]:opacity-70"
        >
          <MoveIcon width={15} height={15} />
          <select
            value=""
            aria-label={`Move or pin “${n.text}”`}
            className="absolute inset-0 w-full cursor-pointer text-base opacity-0 [@media(pointer:coarse)]:-inset-[7px] [@media(pointer:coarse)]:w-auto"
            onChange={e => {
              const v = e.target.value;
              if (v === 'pin') onPin(n);
              else if (v) onMove(n, v, true);
            }}
          >
            <option value="">Move to…</option>
            <option value="pin">{n.priority ? 'Unpin from the front' : 'Pin to front'}</option>
            <optgroup label="Move to">
              {days.filter(x => dateKey(x) !== k).map(x => <option key={dateKey(x)} value={dateKey(x)}>{WEEKDAYS[dowIndex(x)]} {x.getDate()}</option>)}
              <option value={nextWeek}>Same day next week ({shortDate(nextWeek)})</option>
            </optgroup>
          </select>
        </label>
      ) : <span aria-hidden="true" />}
    </motion.li>
  );
}

/** colour bar + the time written small in the margin (+ the priority pin) */
function Face({ n, mirror }: { n: Note; mirror?: boolean }) {
  const pinned = !!n.priority && !n.repeat;
  return (
    <>
      <span aria-hidden="true" className="absolute top-[7px] bottom-[7px] left-px w-[3px] rounded-sm transition-opacity" style={{ background: BAR[n.color] ?? 'var(--line)', opacity: n.done ? 0.4 : 1 }} />
      <span className={cx(
        'flex flex-col items-start gap-0.5 pt-px font-hand text-[15px] leading-[20px] font-semibold text-[color-mix(in_srgb,var(--hand-ink)_70%,transparent)] tabular-nums',
        mirror && 'min-[900px]:order-last min-[900px]:items-end min-[900px]:text-right',
      )}>
        {n.time}
        {pinned && (
          <motion.span aria-hidden="true" className="grid text-acc-strong"
            initial={{ opacity: 0, y: -6, scale: 1.5 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.22, ease: ease.out }}>
            <PinIcon width={13} height={13} className="rotate-[30deg]" fill="currentColor" fillOpacity={0.25} />
          </motion.span>
        )}
      </span>
    </>
  );
}

function Hand({ n, movable, ghost }: { n: Note; movable: boolean; ghost?: boolean }) {
  const { openEditor } = usePlanner();
  const subs = n.subtasks ?? [];
  const subDone = subs.filter(s => s.done).length;
  const snippet = n.details?.trim().split('\n').find(l => l.trim());
  const reminds = !!(n.remind && n.time);
  return (
    <button
      type="button"
      data-hand
      tabIndex={ghost ? -1 : undefined}
      onClick={() => openEditor(n.id)}
      aria-keyshortcuts={movable ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}
      className={cx(
        'grid min-w-0 cursor-pointer gap-[3px] rounded border-0 bg-transparent p-0 text-left font-hand text-[21px] leading-[22px] font-semibold transition-colors',
        n.done ? 'text-[color-mix(in_srgb,var(--hand-ink)_50%,transparent)]' : 'text-[var(--hand-ink)]',
      )}
    >
      <span className="justify-self-start [overflow-wrap:anywhere]">
        {n.priority && !n.repeat && <span className="sr-only">Priority: </span>}
        <Strike on={n.done}>{n.text}</Strike>
      </span>
      {(n.repeat || reminds || subs.length > 0) && (
        <small className="flex flex-wrap gap-1 pb-0.5 font-sans text-[11px] leading-[1.3] font-medium">
          {n.repeat && <Badge><RepeatIcon width={11} height={11} />{REPEAT_LABEL[n.repeat]}</Badge>}
          {reminds && <Badge className="bg-acc/12 text-acc-strong"><BellIcon width={11} height={11} />Remind {n.time}</Badge>}
          {subs.length > 0 && (
            <Badge className={subDone === subs.length ? 'bg-ring/12 text-ring' : undefined}>
              <StepsIcon width={11} height={11} />{subDone}/{subs.length}
              <i className="relative h-1 w-[22px] overflow-hidden rounded-sm bg-line">
                <motion.i className="absolute inset-y-0 left-0 rounded-[inherit] bg-ring" initial={false} animate={{ width: `${(subDone / subs.length) * 100}%` }} transition={t.slow} />
              </i>
            </Badge>
          )}
        </small>
      )}
      {snippet && <small className="line-clamp-2 pb-0.5 font-sans text-[12.5px] leading-[1.35] font-normal text-mute">{snippet}</small>}
    </button>
  );
}

function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return <em className={cx('inline-flex items-center gap-1 rounded-full px-[7px] py-px whitespace-nowrap not-italic', className ?? 'bg-[color-mix(in_srgb,var(--print)_10%,transparent)] text-mute')}>{children}</em>;
}

/**
 * The lifted copy that follows the pointer. Fixed to the viewport (so scrolling day boxes can't clip it),
 * moved by left/top so a drop measures where it really is: the entry then travels from here to its new day.
 * Tilts with horizontal speed; reduced motion keeps it flat.
 */
export function EntryGhost({ n, width, gx, gy, vars }: { n: Note; width: number; gx: MotionValue<number>; gy: MotionValue<number>; vars: string }) {
  const reduce = useReducedMotion();
  const vx = useVelocity(gx);
  const tilt = useSpring(useTransform(vx, [-1600, 0, 1600], [-6, -1.5, 3]), { stiffness: 260, damping: 24 });
  return createPortal(
    <motion.div
      inert
      aria-hidden="true"
      layoutId={`went-${n.id}`}
      className={cx(ROW, vars, 'pointer-events-none fixed z-80 m-0 bg-paper')}
      style={{ left: gx, top: gy, width, rotate: reduce ? 0 : tilt }}
      initial={{ scale: 1, boxShadow: '0 0 0 1px rgba(0,0,0,0.08), 0 4px 10px -6px rgba(0,0,0,0.3)' }}
      animate={{ scale: reduce ? 1 : 1.03, boxShadow: '0 0 0 1px rgba(0,0,0,0.08), 0 22px 40px -14px rgba(0,0,0,0.5)' }}
      transition={{ ...t.quick, layout: t.layout }}
    >
      <Face n={n} />
      <span className="mt-[4px] grid"><InkTick done={n.done} label="" inert /></span>
      <Hand n={n} movable ghost />
      <span />
    </motion.div>,
    document.body,
  );
}
