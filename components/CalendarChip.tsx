'use client';

import { motion } from 'motion/react';
import { Pin } from 'lucide-react';
import { usePlanner, type Note } from './PlannerProvider';
import { NOTE_BG, cx } from './ui';
import { slap } from '@/lib/motion';

/**
 * A handwritten note on a month cell. Drag it (native drag and drop) to another day.
 * The outer span carries the drag and the hover lift; the inner one the note's own tilt,
 * so a just-pinned note can slap in without fighting either.
 */
export function Chip({ n, priority, className }: { n: Note; priority?: boolean; className?: string }) {
  const { fresh } = usePlanner();
  const r = n.r * 0.7;
  return (
    <span
      className={cx("block transition-transform duration-150 ease-out group-hover/day:-translate-y-px motion-reduce:transition-none", className)}
      draggable
      title={priority ? 'Priority. Drag to another day to reschedule' : 'Drag to another day to reschedule'}
      onDragStart={e => { e.dataTransfer.setData('text/x-tackday-note', n.id); e.dataTransfer.effectAllowed = 'move'; }}
    >
      <motion.span
        variants={slap(r)}
        initial={fresh.has(n.id) ? 'hidden' : false}
        animate="shown"
        style={{ rotate: r }}
        className={cx(
          'flex cursor-grab items-center gap-1 overflow-hidden rounded-[2px] px-1.5 pt-1 pb-[3px] font-hand text-[15px] leading-[1.1] font-bold text-note-ink shadow-[0_1px_1px_#0000001a,0_3px_6px_-3px_#0003]',
          'max-[640px]:h-1.5 max-[640px]:rounded-[3px] max-[640px]:p-0 max-[640px]:text-[0px]',
          NOTE_BG[n.color],
          n.done && 'line-through opacity-55',
        )}
      >
        {priority && <Pin aria-hidden size={11} strokeWidth={2.5} className="flex-none -rotate-12 text-acc-strong max-[640px]:hidden" />}
        <span className="truncate">{n.text}</span>
      </motion.span>
    </span>
  );
}
