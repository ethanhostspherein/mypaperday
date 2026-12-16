'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useAccount } from '@/lib/sync';
import { useT } from '@/lib/i18n';
import { menu } from '@/lib/motion';
import { cx } from './ui';

type State = 'local' | 'saving' | 'synced' | 'offline';

/** How long a sync must run before "Saving…" shows, so quick saves never flicker. */
const SETTLE = 600;

/** true while the browser says it's online; follows the online/offline events */
function useOnline() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const read = () => setOn(navigator.onLine);
    read();
    addEventListener('online', read); addEventListener('offline', read);
    return () => { removeEventListener('online', read); removeEventListener('offline', read); };
  }, []);
  return on;
}

/** a clock that ticks every 30s, for "Synced 2 min ago" */
function useNow(live: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!live) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [live]);
  return now;
}

/**
 * Where your writing is kept, said quietly: a small ink dot and a few words beside the logo.
 * Signed out it is always "Saved on this device" (true: everything is written to this browser at once).
 * Signed in: "Saving…" only when a sync runs longer than 600ms, then "Synced" / "Synced 2 min ago";
 * "Offline — will sync" when there's no connection or a sync failed (sync.ts retries by itself).
 * On narrow screens only the dot shows; tapping it (or the words) opens a short note saying more.
 * State comes from the account store (lib/sync.ts ACCOUNT: user, status, lastSync).
 */
export function SaveStatus({ className }: { className?: string }) {
  const tr = useT();
  const { user, status, lastSync } = useAccount();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // "Saving…" only once a sync has run for a moment
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (status !== 'syncing') { setSlow(false); return; }
    const id = setTimeout(() => setSlow(true), SETTLE);
    return () => clearTimeout(id);
  }, [status]);

  const signedIn = !!user;
  const state: State = !signedIn ? 'local'
    : !online || status === 'offline' || status === 'error' ? 'offline'
    : slow ? 'saving'
    : lastSync ? 'synced' : 'local';
  const now = useNow(state === 'synced');
  const mins = now && lastSync ? Math.floor((now - lastSync) / 60_000) : 0;

  const label = state === 'local' ? tr('Saved on this device')
    : state === 'saving' ? tr('Saving…')
    : state === 'offline' ? tr('Offline — will sync')
    : mins < 1 ? tr('Synced')
    : mins < 60 ? tr('Synced {n} min ago').replace('{n}', String(mins))
    : tr('Synced a while ago');
  // what a screen reader hears: the state only, not every minute that passes
  const spoken = state === 'synced' ? tr('Synced') : label;
  const more = state === 'local' ? tr(signedIn ? 'Your notes are kept in this browser. They will go to your account at the next sync.' : 'Your notes are kept in this browser. Sign in from Settings to have them on every device.')
    : state === 'saving' ? tr('Sending your latest changes to your account.')
    : state === 'offline' ? tr('Your changes are safe in this browser. They will go to your account when the connection is back.')
    : tr('Everything here is also in your account, on every device you sign in on.');

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div ref={box} className={cx('relative flex items-center', className)}>
      <p role="status" aria-live="polite" className="sr-only">{spoken}</p>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls="save-status-note"
        onClick={() => setOpen(o => !o)}
        onBlur={e => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}
        className="relative flex min-h-8 cursor-pointer items-center gap-2 rounded-full border-0 bg-transparent px-2 text-[13px] font-medium whitespace-nowrap text-mute transition-colors duration-150 hover:text-ink before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] max-[1439px]:px-2.5 max-[640px]:px-1.5"
      >
        <Dot state={state} />
        <span className="max-[1439px]:hidden">{label}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id="save-status-note"
            variants={menu}
            initial="hidden"
            animate="shown"
            exit="hidden"
            className="more-menu paper-grain absolute top-[calc(100%+8px)] left-0 z-50 w-[min(280px,calc(100vw-24px))] origin-[16px_0] rounded-xl bg-panel p-3.5 text-ink shadow-pop ring-1 ring-line"
          >
            <p className="m-0 flex items-center gap-2 text-[15px] font-semibold"><Dot state={state} />{label}</p>
            <p className="m-0 mt-1 text-[14px] leading-snug text-mute text-pretty">{more}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * A drop of ink: teal once it's in your account, plain ink when it's kept on this device, an open
 * ring while it's being sent, marigold when it's waiting for the connection. Never red: nothing is lost.
 */
function Dot({ state }: { state: State }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'relative size-2.5 flex-none rounded-full transition-[background-color,box-shadow] duration-300',
        state === 'synced' && 'bg-acc-strong shadow-[0_0_0_2px_color-mix(in_srgb,var(--acc-strong)_18%,transparent),inset_0_-1px_1px_#0003]',
        state === 'local' && 'bg-mute shadow-[0_0_0_2px_color-mix(in_srgb,var(--mute)_16%,transparent),inset_0_-1px_1px_#0003]',
        state === 'saving' && 'bg-transparent shadow-[inset_0_0_0_2px_var(--acc-strong)]',
        state === 'offline' && 'bg-gold shadow-[0_0_0_2px_color-mix(in_srgb,var(--gold)_24%,transparent),inset_0_-1px_1px_#0003]',
      )}
    />
  );
}
