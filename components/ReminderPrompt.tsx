'use client';

import { useCallback, useEffect, useState } from 'react';
import { BellOff, BellRing } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { Button, cx } from './ui';

export type NotifyPermission = NotificationPermission | 'unsupported';

const read = (): NotifyPermission => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

/** The browser's notification permission, re-read when the person comes back to the tab (they may have changed it). */
export function useNotifyPermission() {
  const [perm, setPerm] = useState<NotifyPermission>('default');
  useEffect(() => {
    setPerm(read());
    const again = () => { if (document.visibilityState === 'visible') setPerm(read()); };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, []);
  const refresh = useCallback(() => setPerm(read()), []);
  return [perm, refresh] as const;
}

/**
 * A plain-language ask before the browser's own permission box, written on a slip of paper.
 * The browser's box only appears after "Allow reminders" is pressed.
 */
export function AllowRemindersCard({ name, onDone, className }: { name: string; onDone: (granted: boolean) => void; className?: string }) {
  const { enableReminders } = usePlanner();
  const [busy, setBusy] = useState(false);
  return (
    <div role="region" aria-label="Allow reminders"
      className={cx(
        'relative grid gap-2.5 rounded-[6px] border border-[#e3d6b4] bg-[#fffaf0] px-4 pt-3.5 pb-3 text-[#3b3226] shadow-[inset_0_1px_0_#fff,0_1px_0_#0000000d,0_8px_16px_-10px_#5a462a73]',
        // faint ruled lines, like a page torn from a notepad
        '[background-image:repeating-linear-gradient(0deg,transparent_0_23px,#c9bfa82e_23px_24px)]',
        className,
      )}>
      <p className="m-0 flex items-start gap-2.5 text-[15px] leading-snug font-medium">
        <BellRing size={18} aria-hidden className="mt-0.5 flex-none text-[#9a5b06]" />
        <span>Allow reminders so we can tell you when it’s time for <b className="font-semibold">{name}</b>.</span>
      </p>
      <p className="m-0 text-[14px] leading-snug text-[#5c5141]">Your browser will ask next. Choose “Allow”.</p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="primary" disabled={busy} className="pointer-coarse:min-h-11"
          onClick={async () => { setBusy(true); const ok = await enableReminders(); setBusy(false); onDone(ok); }}>
          {busy ? 'One moment…' : 'Allow reminders'}
        </Button>
        <Button type="button" variant="ghost" className="pointer-coarse:min-h-11" onClick={() => onDone(false)}>Not now</Button>
      </div>
    </div>
  );
}

/** Stays on screen while reminders can't reach the person, with how to fix it. */
export function RemindersOffLine({ className }: { className?: string }) {
  return (
    <p role="note"
      className={cx(
        'm-0 flex items-start gap-2.5 rounded-xl border border-[#e2a64a99] bg-[color-mix(in_srgb,#f2a93b_18%,var(--panel))] px-3 py-2.5 text-[14px] leading-snug text-ink shadow-[inset_0_1px_0_#ffffff59]',
        className,
      )}>
      <BellOff size={17} aria-hidden className="mt-0.5 flex-none text-[#9a5b06] dark:text-[#f2b75c]" />
      <span>
        <b className="font-semibold">Reminders are off in this browser.</b>{' '}
        To turn them on, tap the icon to the left of the web address, open the site settings, and set Notifications to “Allow”.
        Reminders still show here while MyPaperDay is open.
      </span>
    </p>
  );
}
