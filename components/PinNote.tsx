'use client';

import { animate, motion, useDragControls, useMotionValue, type MotionValue } from 'motion/react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import type { Note } from './PlannerProvider';
import { PencilIcon } from './Icons';
import { Button, NOTE_BG, Pin, cx } from './ui';
import { shortDate } from '@/lib/dates';
import { REPEAT_LABEL } from '@/lib/repeat';
import { ease, t } from '@/lib/motion';

/** washi tape colours: teal, marigold, rose, sage, lilac */
const PIN_COLORS = ['#1f5a63', '#e9a23b', '#d98b84', '#7fa58a', '#9c8ac0'];
export const pinFor = (id: string) => PIN_COLORS[[...id].reduce((h, c) => h + c.charCodeAt(0), 0) % PIN_COLORS.length];

/** What the board needs to move a note by hand (glides between layouts, settling in). */
export type NoteHandle = {
  el: HTMLDivElement;
  r: number;
  x: MotionValue<number>;
  y: MotionValue<number>;
  rotate: MotionValue<number>;
  scale: MotionValue<number>;
  opacity: MotionValue<number>;
  filter: MotionValue<string>;
};

/** Board padding around the free area, in px. */
const PAD = 16;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The project tag and the day's-priority badge, shared with the timeline notes. */
export function ProjectTag({ project }: { project?: string }) {
  if (!project) return null;
  return (
    <span className="min-w-0 max-w-full truncate rounded-[5px] bg-black/[.07] px-1.5 py-px font-sans text-[10px] font-semibold leading-4 text-note-ink/80">
      {project}
    </span>
  );
}
export function PriorityBadge({ className }: { className?: string }) {
  return (
    <span title="The day’s priority" className={cx('absolute grid size-5 place-items-center rounded-full bg-white/70 text-acc-strong shadow-[0_1px_2px_#0003]', className)}>
      <Star size={11} strokeWidth={2.5} fill="currentColor" aria-hidden />
    </span>
  );
}

/**
 * One sticky note taped to the desk. Position comes from --x/--y (fractions of the free space);
 * Motion's x/y carry everything temporary on top of that: the drag, glides between layouts,
 * and the arrow-key nudge. On drop the fractions are committed and x/y go back to 0 in the
 * same frame, so nothing jumps.
 */
export function PinNote({
  note: n, spot, order, grouped, flow, reduce, lifted, fresh, register, onLift, onPlace, onEdit, ref,
}: {
  note: Note;
  spot: { x: number; y: number };
  order: number;
  grouped: boolean;
  /** small screens: the desk is a wrapping grid, tap to edit, no position dragging */
  flow: boolean;
  reduce: boolean;
  lifted: boolean;
  fresh: boolean;
  register: (id: string, h: NoteHandle | null) => void;
  onLift: (id: string) => void;
  onPlace: (id: string, x: number, y: number) => void;
  onEdit: (id: string) => void;
  ref?: React.Ref<HTMLDivElement>;
}) {
  const el = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0), y = useMotionValue(0);
  const rotate = useMotionValue(n.r), scale = useMotionValue(1), opacity = useMotionValue(1);
  const filter = useMotionValue('none');
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);
  const moved = useRef(false);
  const tilt = useRef(0);
  /** where the note was on screen just before a committed move, so the new spot can take over */
  const placed = useRef<{ left: number; top: number; glide: boolean } | null>(null);
  const canDrag = !grouped && !flow;

  const setRef = useCallback((node: HTMLDivElement | null) => {
    el.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) (ref as React.RefObject<HTMLDivElement | null>).current = node;
  }, [ref]);

  // tell the board how to reach this note
  useLayoutEffect(() => {
    if (!el.current) return;
    register(n.id, { el: el.current, r: n.r, x, y, rotate, scale, opacity, filter });
    return () => register(n.id, null);
  }, [register, n.id, n.r, x, y, rotate, scale, opacity, filter]);

  // a committed move re-renders with new --x/--y: hand the temporary offset back to the layout
  useLayoutEffect(() => {
    const p = placed.current, node = el.current;
    if (!p || !node) return;
    placed.current = null;
    x.jump(p.left - node.offsetLeft);
    y.jump(p.top - node.offsetTop);
    const to = p.glide && !reduce ? { duration: 0.18, ease: ease.out } : { duration: 0 };
    animate(x, 0, to);
    animate(y, 0, to);
  });

  // added a moment ago: laid on the desk, then the tape goes on
  useLayoutEffect(() => {
    if (!fresh || !el.current) return;
    if (reduce) {
      opacity.jump(0);
      animate(opacity, 1, { duration: 0.2 });
      return;
    }
    const o = { duration: 0.38, ease: ease.out };
    opacity.jump(0); y.jump(-18); scale.jump(1.1); rotate.jump(n.r + 6);
    animate(opacity, [0, 1, 1], { duration: 0.38, times: [0, 0.4, 1] });
    animate(y, 0, o);
    animate(scale, 1, o);
    animate(rotate, n.r, o);
    const pin = el.current.querySelector('.pin');
    if (pin) animate(pin, { opacity: [0, 1], y: [-8, 0], scaleX: [1.25, 1] }, { duration: 0.24, delay: 0.2, ease: ease.out });
  }, [fresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const remember = (glide: boolean) => {
    const node = el.current!;
    placed.current = { left: node.offsetLeft + x.get(), top: node.offsetTop + y.get(), glide };
  };
  /**
   * The note's current top-left in fractions of the free space. The free space is measured with
   * the note's width (= --nw, the nominal size the CSS positions with), so a committed spot lands
   * exactly where the note was dropped even when long text makes it taller than wide.
   */
  const fractions = (dx = 0, dy = 0) => {
    const node = el.current!, board = node.offsetParent as HTMLElement;
    const fw = board.clientWidth - PAD * 2 - node.offsetWidth, fh = board.clientHeight - PAD * 2 - node.offsetWidth;
    const px = node.offsetLeft - PAD + x.get() + dx, py = node.offsetTop - PAD + y.get() + dy;
    return { x: +(fw > 0 ? clamp(px / fw, 0, 1) : 0).toFixed(3), y: +(fh > 0 ? clamp(py / fh, 0, 1) : 0).toFixed(3) };
  };

  // Drag bounds in x/y units, measured at pick-up. A stable object mutated in place (Motion reads
  // it when the drag starts); a ref to an element would make Motion re-place the note on resize.
  const bounds = useRef({ left: 0, right: 0, top: 0, bottom: 0 });
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    moved.current = false;
    onLift(n.id);
    if (!canDrag || !el.current) return;
    const node = el.current, board = node.offsetParent as HTMLElement;
    Object.assign(bounds.current, {
      left: PAD - node.offsetLeft,
      right: board.clientWidth - PAD - node.offsetLeft - node.offsetWidth,
      top: PAD - node.offsetTop,
      bottom: Math.max(PAD - node.offsetTop, board.clientHeight - PAD - node.offsetTop - node.offsetHeight),
    });
    // 5px of travel before it counts as a drag; less than that is a click that opens the editor
    controls.start(e, { distanceThreshold: 5 });
  };
  const dragStart = () => {
    moved.current = true;
    tilt.current = 0;
    setDragging(true);
    if (!reduce) animate(scale, 1.05, { duration: 0.14, ease: ease.out });
  };
  const dragMove = (_: unknown, info: { velocity: { x: number } }) => {
    // sway with the speed of travel, like paper catching air (smoothed so it doesn't jitter)
    tilt.current += (clamp(info.velocity.x * 0.014, -9, 9) - tilt.current) * 0.25;
    if (!reduce) rotate.set(n.r + tilt.current);
  };
  const dragEnd = () => {
    setDragging(false);
    const to = fractions();
    const t0 = tilt.current;
    remember(false);
    onPlace(n.id, to.x, to.y);
    if (reduce) { scale.jump(1); rotate.jump(n.r); return; }
    // laid back on the desk: a small give, a slight counter-sway, then the tape is pressed down
    animate(scale, [scale.get(), 0.985, 1], { duration: 0.3, times: [0, 0.6, 1], ease: ease.out });
    animate(rotate, [n.r + t0, n.r - t0 * 0.3, n.r], { duration: 0.3, times: [0, 0.6, 1], ease: ease.out });
    const pin = el.current?.querySelector('.pin');
    if (pin) animate(pin, { y: [-3, 0], scaleX: [1.1, 1] }, { duration: 0.18, delay: 0.14, ease: ease.out });
  };

  const key = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onEdit(n.id); return; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir || !canDrag) return;
    e.preventDefault();
    const step = e.shiftKey ? 40 : 8;
    const to = fractions(dir[0] * step, dir[1] * step);
    onLift(n.id);
    remember(true);
    onPlace(n.id, to.x, to.y);
  };

  return (
    <motion.div
      ref={setRef}
      data-id={n.id}
      drag={canDrag}
      dragListener={false}
      dragControls={controls}
      dragConstraints={bounds.current}
      dragElastic={0}
      dragMomentum={false}
      onPointerDown={down}
      onDragStart={dragStart}
      onDrag={dragMove}
      onDragEnd={dragEnd}
      onClick={e => {
        if ((e.target as HTMLElement).closest('button')) return;
        if (moved.current) { moved.current = false; return; }
        onEdit(n.id);
      }}
      onKeyDown={key}
      exit={{ opacity: 0, scale: 0.94, transition: t.exit }}
      tabIndex={0}
      role="button"
      aria-label={`${n.text}${n.date ? `, ${shortDate(n.date)}` : ''}${n.priority ? ', the day’s priority' : ''}${n.project ? `, ${n.project}` : ''}${n.done ? ', done' : ''}. Press Enter to edit${canDrag ? ', arrow keys to move' : ''}.`}
      style={{
        ...({ '--x': spot.x, '--y': spot.y, '--pin': pinFor(n.id) } as React.CSSProperties),
        x, y, rotate, scale, opacity, filter, order,
        zIndex: dragging ? 10 : lifted ? 5 : undefined,
      }}
      className={cx(
        'group absolute flex w-(--nw) min-h-(--nw) select-none flex-col justify-between gap-2 px-3.5 pb-2.5 pt-[30px] text-note-ink',
        'font-hand text-[clamp(20px,1.8vw,25px)] font-bold leading-[1.05] [overflow-wrap:anywhere]',
        'transition-shadow duration-[180ms] ease-out',
        'paper-grain',
        // the bottom corner lifts off the desk a little: a sheen where the paper curls
        'after:absolute after:bottom-0 after:right-0 after:size-[34px] after:content-[""] after:[background:linear-gradient(135deg,transparent_45%,#ffffff00_46%,#ffffff55_62%,#00000014_100%)]',
        'focus-visible:rounded-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-acc',
        'left-[calc(16px_+_var(--x)_*_(100%_-_32px_-_var(--nw)))]',
        grouped ? 'top-[calc(40px_+_var(--y)_*_(100%_-_56px_-_var(--nw)))] cursor-pointer' : 'top-[calc(16px_+_var(--y)_*_(100%_-_32px_-_var(--nw)))]',
        canDrag && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
        flow && 'cursor-pointer',
        // small screens: a tile in the wrapping grid
        'max-[700px]:relative max-[700px]:left-auto max-[700px]:top-auto max-[700px]:w-auto max-[700px]:min-h-[140px]',
        dragging ? 'shadow-[0_2px_3px_#0002,8px_30px_32px_-12px_#000a]' : 'shadow-[0_1px_1px_#00000026,0_2px_3px_-1px_#0000001f,2px_14px_14px_-10px_#00000080,14px_10px_14px_-12px_#0006] hover:shadow-[0_1px_1px_#0002,4px_20px_22px_-10px_#0008,16px_14px_16px_-12px_#0006]',
        NOTE_BG[n.color],
      )}
    >
      <Pin />
      {n.priority && <PriorityBadge className="right-2 top-2" />}
      <span className={cx(n.done && 'line-through opacity-50')}>{n.text}</span>
      <footer className="flex items-center justify-between gap-1.5">
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
          <small className="whitespace-nowrap font-sans text-[11px] font-semibold tabular-nums text-note-mute">
            {n.repeat ? REPEAT_LABEL[n.repeat] : n.date ? shortDate(n.date) : 'No date'}{n.time ? ` · ${n.time}` : ''}
          </small>
          <ProjectTag project={n.project} />
        </span>
        {/* the pencil shows on hover / focus; always on touch screens */}
        <span className="flex-none opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          <Button variant="icon-sm" aria-label={`Edit ${n.text}`} onClick={() => onEdit(n.id)} className="border-black/10! bg-white/40! text-note-ink! hover:bg-white/70!">
            <PencilIcon width={13} height={13} />
          </Button>
        </span>
      </footer>
    </motion.div>
  );
}
