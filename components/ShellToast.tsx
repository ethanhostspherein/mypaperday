'use client';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { ease } from '@/lib/motion';

type ToastData = { text: string; action?: { label: string; run: () => void } };

/**
 * The toast: rises in on a no-bounce spring, sinks away faster. Six seconds to act,
 * paused while the pointer or keyboard is on it. Calls onDone once it has left.
 */
export function ShellToast({ toast, onDone }: { toast: ToastData; onDone: () => void }) {
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const leave = useCallback(() => setLeaving(true), []);
  useEffect(() => {
    if (paused || leaving) return;
    const id = setTimeout(leave, 6000);
    return () => clearTimeout(id);
  }, [paused, leaving, leave]);

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={leaving
        ? { opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.15, ease: ease.in } }
        : { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', bounce: 0, duration: 0.36 } }}
      onAnimationComplete={() => { if (leaving) onDone(); }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="fixed bottom-[22px] left-1/2 z-70 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-[18px] text-sm text-panel shadow-[0_10px_30px_#0005] print:hidden"
    >
      <span className="truncate">{toast.text}</span>
      {toast.action && (
        <button
          onClick={() => { toast.action!.run(); leave(); }}
          className="min-h-9 flex-none cursor-pointer rounded-full border-0 bg-acc-strong px-3.5 font-semibold text-white transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[.96] motion-reduce:active:scale-100"
        >
          {toast.action.label}
        </button>
      )}
    </motion.div>
  );
}
