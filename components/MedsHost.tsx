'use client';

import { useEffect } from 'react';
import { usePlanner } from './PlannerProvider';
import { MEDS, doseLine, dosesOn, logDose } from '@/lib/meds';
import { ringChime } from '@/lib/ambient';
import { dateKey } from '@/lib/dates';

const FIRED = 'tackday.fired.meds'; // per device, never synced

/**
 * Medicine reminders while MyPaperDay is open: a notification with Taken / Snooze where allowed,
 * a toast with Taken, and the chime. (With the app closed, the server sends the same reminder by push;
 * both use the same tag, so a phone shows it once.) Also hears the service worker when a notification's
 * Taken button was pressed, and records it here at once.
 */
export function MedsHost() {
  const { showToast } = usePlanner();

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { type?: string; id?: string; action?: string };
      if (d?.type !== 'med-dose' || d.action !== 'taken' || !d.id) return;
      const m = /med:([a-z0-9]+)@(\d{4}-\d{2}-\d{2})@(\d{2}:\d{2})/.exec(d.id);
      if (m) logDose(m[2], m[1], m[3], 'taken');
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
  }, []);

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const day = dateKey(now);
      let fired: string[] = [];
      try { fired = JSON.parse(localStorage.getItem(FIRED) || '[]'); } catch {}
      const due = dosesOn(MEDS.get(), day).filter(d => {
        if (!d.med.remind || d.log) return false;
        const at = new Date(`${day}T${d.time}:00`).getTime();
        return at <= now.getTime() && at > now.getTime() - 5 * 60_000 && !fired.includes(`${d.key}@${day}`);
      });
      if (!due.length) return;
      for (const d of due) {
        fired.push(`${d.key}@${day}`);
        const id = `med:${d.med.id}@${day}@${d.time}`;
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          navigator.serviceWorker?.getRegistration().then(reg => reg?.showNotification(`Time to take ${d.med.name}`, {
            body: doseLine(d.med) + (d.med.note ? ` · ${d.med.note}` : ''), tag: id, icon: '/icons/192', badge: '/icons/192', requireInteraction: true,
            data: { url: '/today', id, kind: 'med', text: `${d.med.name} · ${doseLine(d.med)}` },
            actions: [{ action: 'taken', title: 'Taken' }, { action: 'snooze', title: 'Snooze 10 min' }],
          } as NotificationOptions)).catch(() => {});
        }
        showToast(`Time to take ${d.med.name} (${doseLine(d.med)})`, { label: 'Taken', run: () => logDose(day, d.med.id, d.time, 'taken') });
      }
      ringChime();
      try { localStorage.setItem(FIRED, JSON.stringify(fired.slice(-300))); } catch {}
    };
    check();
    const iv = setInterval(check, 20_000);
    return () => clearInterval(iv);
  }, [showToast]);

  return null;
}
