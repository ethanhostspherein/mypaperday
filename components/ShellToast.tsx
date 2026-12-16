'use client';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { ease } from '@/lib/motion';

type ToastData = { text: string; action?: { label: string; run: () => void } };

/**
 * The toast: a slip of paper torn off a pad, laid a touch crooked at the foot of the screen. It
 * slides up on a no-bounce spring, slips away faster. Six seconds to act, paused while the pointer
 * or keyboard is on it. Calls onDone once it has left. It stays paper in every appearance (Night
 * included): a real object sitting on the glass.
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
      initial={{ opacity: 0, y: 18, rotate: 1.5 }}
      animate={leaving
        ? { opacity: 0, y: 10, rotate: -0.4, transition: { duration: 0.15, ease: ease.in } }
        : { opacity: 1, y: 0, rotate: -0.6, transition: { type: 'spring', bounce: 0, duration: 0.36 } }}
      onAnimationComplete={() => { if (leaving) onDone(); }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      // the shadow lives on this wrapper: the slip's torn edges are a mask, which would cut a box-shadow off
      className={`fixed bottom-[calc(var(--nav-bar-space)+22px)] left-1/2 z-70 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 py-2.5 pl-[18px] ${toast.action ? "pr-2.5" : "pr-[18px] min-h-11"} text-sm font-medium text-note-ink [filter:drop-shadow(0_1px_1px_#0000002e)_drop-shadow(0_10px_14px_#00000038)] print:hidden`}
    >
      <span aria-hidden="true" className="slip absolute inset-0 -z-10" />
      <span className="truncate">{toast.text}</span>
      {toast.action && (
        <button
          onClick={() => { toast.action!.run(); leave(); }}
          className="btn-ink min-h-9 flex-none cursor-pointer rounded-full border-0 bg-[#1f5a63] px-3.5 font-semibold text-[#fffdf8] transition-[filter,scale,translate,box-shadow] duration-150 hover:brightness-110 active:scale-[.97] motion-reduce:active:scale-100 pointer-coarse:min-h-11"
        >
          {toast.action.label}
        </button>
      )}
    </motion.div>
  );
}
