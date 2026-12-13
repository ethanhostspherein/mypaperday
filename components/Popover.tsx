'use client';
import { motion, type HTMLMotionProps } from 'motion/react';
import { forwardRef, useEffect, useRef } from 'react';
import { pop } from '@/lib/motion';
import { cx } from './ui';

/** Closes on Escape or a press outside, and hands focus back to the button that opened it. */
export function usePopover(open: boolean, close: () => void) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || opener?.contains(t)) return;
      close();
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close(); opener?.focus(); } };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key); };
  }, [open, close]);
  return box;
}

/**
 * The floating panel under a header button. Pops from its anchor (top right), leaves faster.
 * On phones it spans the screen under the header. Render inside <AnimatePresence>.
 */
export const PopPanel = forwardRef<HTMLDivElement, HTMLMotionProps<'div'>>(function PopPanel({ className, ...p }, ref) {
  return (
    <motion.div
      ref={ref}
      variants={pop}
      initial="hidden"
      animate="shown"
      exit="hidden"
      {...p}
      className={cx(
        'absolute right-0 top-[calc(100%+10px)] z-60 w-[min(340px,calc(100vw-24px))] rounded-2xl bg-panel p-5 text-ink shadow-pop ring-1 ring-line/70 origin-[calc(100%-20px)_0]',
        'max-[640px]:fixed max-[640px]:inset-x-3 max-[640px]:top-16 max-[640px]:w-auto max-[640px]:origin-top',
        className,
      )}
    />
  );
});

/** A titled group inside a popover. */
export function PopGroup({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="m-0 mb-5 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-xs font-semibold uppercase tracking-wide text-mute">{legend}</legend>
      {children}
    </fieldset>
  );
}
