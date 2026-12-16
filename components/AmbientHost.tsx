'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Square } from 'lucide-react';
import { SOUND, activeSounds, soundPlaying, applyMix, audioReady, setMasterVolume, unlockAudio, useSound } from '@/lib/ambient';
import { usePlanner } from './PlannerProvider';

/**
 * Lives in the layout, so background sound carries on from page to page.
 * Plays the mix while the focus timer runs, or any time it's switched on; sets lock-screen controls;
 * and shows a small "now playing" control on other pages so it can always be stopped.
 */
export function AmbientHost() {
  const s = useSound();
  const { timer } = usePlanner();
  const path = usePathname();
  const on = activeSounds(s);
  const playing = soundPlaying(s, timer.running);
  const levels = playing ? s.levels : {};
  const key = JSON.stringify(levels);

  // Browsers only allow sound after a tap or key press: the first one anywhere opens the audio.
  useEffect(() => {
    if (!on.length || audioReady()) return;
    const go = () => { unlockAudio(); applyMix(JSON.parse(key)); setMasterVolume(SOUND.get().volume); };
    document.addEventListener('pointerdown', go, { capture: true, once: true });
    document.addEventListener('keydown', go, { capture: true, once: true });
    return () => { document.removeEventListener('pointerdown', go, true); document.removeEventListener('keydown', go, true); };
  }, [on.length, key]);

  useEffect(() => { applyMix(JSON.parse(key)); }, [key]);
  // a stop during a session lasts until that session ends
  useEffect(() => { if (!timer.running && SOUND.get().hush) SOUND.set(v => ({ ...v, hush: false })); }, [timer.running]);
  useEffect(() => { setMasterVolume(s.volume); }, [s.volume]);

  // lock screen / notification shade: what's playing, with play and pause
  useEffect(() => {
    const ms = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined;
    if (!ms) return;
    if (!playing) { ms.playbackState = on.length ? 'paused' : 'none'; return; }
    try {
      ms.metadata = new MediaMetadata({
        title: on.map(x => x.label).join(' + '),
        artist: timer.running ? 'MyPaperDay · focus' : 'MyPaperDay',
        artwork: [{ src: '/icons/192', sizes: '192x192', type: 'image/png' }, { src: '/icons/512', sizes: '512x512', type: 'image/png' }],
      });
      ms.playbackState = 'playing';
      ms.setActionHandler('pause', () => SOUND.set(v => ({ ...v, on: false, hush: true })));
      ms.setActionHandler('play', () => { unlockAudio(); SOUND.set(v => ({ ...v, on: true, hush: false })); });
      ms.setActionHandler('stop', () => SOUND.set(v => ({ ...v, on: false })));
    } catch {}
  }, [playing, on.map(x => x.id).join(), timer.running]); // eslint-disable-line react-hooks/exhaustive-deps

  const show = playing && path !== '/focus';
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.22 }}
          className="fixed bottom-[calc(var(--nav-bar-space)+max(14px,env(safe-area-inset-bottom)))] left-3.5 z-40 flex items-center gap-1 rounded-full bg-[#2a2620] py-1 pr-1 pl-3 text-[13px] text-[#f3ece0] shadow-[0_10px_24px_-10px_#000c,0_2px_4px_#0004] print:hidden"
          role="region" aria-label="Background sound"
        >
          <span className="eq mr-1" aria-hidden="true"><i /><i /><i /></span>
          <Link href="/focus" className="max-w-[46vw] truncate px-1 py-2 text-inherit no-underline">{on.map(x => x.label).join(' + ')}</Link>
          <button type="button" aria-label="Stop background sound"
            onClick={() => SOUND.set(v => ({ ...v, on: false, hush: true }))}
            className="grid size-9 cursor-pointer place-items-center rounded-full bg-[#ffffff14] hover:bg-[#ffffff26]">
            <Square size={12} fill="currentColor" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
