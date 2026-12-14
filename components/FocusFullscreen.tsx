'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Minimize2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { HourglassMark } from './Icons';
import { fmtTimer } from '@/lib/dates';
import { SOUND, activeSounds, soundPlaying, unlockAudio, useSound } from '@/lib/ambient';

const Hourglass3D = dynamic(() => import('./Hourglass3D'), {
  ssr: false,
  loading: () => <div className="grid size-full place-items-center"><HourglassMark size={120} /></div>,
});

/**
 * Full-screen focus: the hourglass on a desk at night, the time large, nothing else.
 * Uses the browser's real full screen where it can (and keeps the screen awake); on iPhone, where pages
 * can't go full screen, it covers the whole window instead. The controls fade away while the sand runs
 * and come back on any tap, move or key.
 */
export function FocusFullscreen({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { timer, toggleTimer, resetTimer, notes } = usePlanner();
  const s = useSound();
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [idle, setIdle] = useState(false);
  const [flipAt, setFlipAt] = useState(0);
  const was = useRef(timer.running);
  const task = notes.find(n => n.id === timer.taskId)?.text;
  const fresh = !timer.running && timer.left === timer.len;
  const fill = fresh || timer.left === 0 ? 0 : timer.left / timer.len;
  const hasSound = activeSounds(s).length > 0;
  const sounding = soundPlaying(s, timer.running);

  useEffect(() => {
    if (timer.running && !was.current && timer.left >= timer.len - 1) setFlipAt(Date.now());
    was.current = timer.running;
  }, [timer.running, timer.left, timer.len]);

  // real full screen + screen wake lock while open; leaving full screen (Esc, back gesture) closes it
  useEffect(() => {
    if (!open) return;
    const el = box.current;
    let lock: WakeLockSentinel | null = null;
    const wake = () => { navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {}); };
    wake();
    const onVis = () => { if (document.visibilityState === 'visible') wake(); };
    document.addEventListener('visibilitychange', onVis);
    if (el?.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    const onFs = () => { if (!document.fullscreenElement) onClose(); };
    document.addEventListener('fullscreenchange', onFs);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === ' ' || e.key === 'Enter') { if (!(e.target as HTMLElement).closest('button')) { e.preventDefault(); toggleTimer(); } }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      lock?.release().catch(() => {});
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [open, onClose, toggleTimer]);

  // controls hide after 3 s of stillness while running
  useEffect(() => {
    if (!open) return;
    let t = 0;
    const wake = () => { setIdle(false); clearTimeout(t); t = window.setTimeout(() => setIdle(true), 3000); };
    wake();
    const evs = ['pointermove', 'pointerdown', 'keydown'] as const;
    evs.forEach(e => document.addEventListener(e, wake));
    return () => { clearTimeout(t); evs.forEach(e => document.removeEventListener(e, wake)); };
  }, [open]);
  const hide = idle && timer.running;

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={box}
          role="dialog" aria-modal="true" aria-label="Focus, full screen"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.35 }}
          className="focus-night fixed inset-0 z-[80] grid grid-rows-[auto_minmax(0,1fr)_auto] text-[#f4ead8]"
          style={{ cursor: hide ? 'none' : undefined }}
        >
          <div className={`flex items-center justify-between gap-3 px-[max(20px,env(safe-area-inset-left))] pt-[max(16px,env(safe-area-inset-top))] transition-opacity duration-500 ${hide ? 'opacity-0' : 'opacity-100'}`}>
            <span className="font-hand max-w-[70vw] truncate text-[clamp(18px,2.4vw,26px)] text-[#f4ead8cc]">{task || 'Focus'}</span>
            <button type="button" onClick={onClose} aria-label="Leave full screen"
              className="grid size-11 cursor-pointer place-items-center rounded-full bg-[#ffffff12] text-inherit hover:bg-[#ffffff22]">
              <Minimize2 size={18} />
            </button>
          </div>

          <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-6 px-6 max-[760px]:grid-cols-1 max-[760px]:grid-rows-[minmax(0,1fr)_auto] max-[760px]:gap-2">
            <div className="mx-auto aspect-[4/5] h-full max-h-[min(72vh,620px)] max-w-full min-h-0 max-[760px]:max-h-[46vh]">
              <Hourglass3D fill={fill} running={timer.running} flipAt={flipAt} still={!!reduce} />
            </div>
            <div className="grid justify-items-center gap-2 text-center min-[761px]:justify-items-start min-[761px]:text-left">
              <div className={`text-[clamp(72px,14vw,200px)] leading-[.9] font-bold tracking-[-.045em] tabular-nums ${timer.left === 0 ? 'text-[#ffb27a]' : ''}`} aria-live="off">
                {fmtTimer(timer.left)}
              </div>
              <p className="m-0 text-[15px] text-[#f4ead899]">
                {timer.running ? 'The sand is running.' : timer.left === 0 ? 'Time is up. Well done.' : timer.left < timer.len ? 'Paused.' : `${Math.round(timer.len / 60)} minutes, ready when you are.`}
              </p>
            </div>
          </div>

          <div className={`flex items-center justify-center gap-3 px-5 pb-[max(22px,env(safe-area-inset-bottom))] transition-opacity duration-500 ${hide ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
            <button type="button" onClick={resetTimer} aria-label="Reset timer"
              className="grid size-12 cursor-pointer place-items-center rounded-full bg-[#ffffff12] text-inherit hover:bg-[#ffffff22]">
              <RotateCcw size={18} />
            </button>
            <button type="button" onClick={toggleTimer} aria-label={timer.running ? 'Pause' : 'Start'}
              className="grid size-[68px] cursor-pointer place-items-center rounded-full bg-[#f4ead8] text-[#221d17] shadow-[0_10px_30px_-10px_#000] transition-transform duration-150 active:scale-[.95]">
              {timer.running ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" className="translate-x-0.5" />}
            </button>
            <button type="button" disabled={!hasSound} aria-pressed={sounding}
              aria-label={sounding ? 'Turn background sound off' : 'Turn background sound on'}
              onClick={() => { unlockAudio(); SOUND.set(v => sounding ? { ...v, on: false, hush: true } : { ...v, on: true, hush: false }); }}
              className="grid size-12 cursor-pointer place-items-center rounded-full bg-[#ffffff12] text-inherit hover:bg-[#ffffff22] disabled:cursor-default disabled:opacity-35">
              {sounding ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
