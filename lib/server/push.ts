import 'server-only';
import * as webpush from 'web-push';
import { db } from './db';
import { origin, vapidKeys } from './auth';
import { isPushEndpoint } from './pushHosts';

/*
 * Sends reminders as web push notifications, so they arrive with MyPaperDay closed.
 * Runs every minute inside the server (see instrumentation.ts) and from a cron call to /api/push/tick.
 */

let last = Date.now() - 5 * 60_000;
let busy = false;

export async function sendDue(now = Date.now()) {
  if (busy) return 0;
  busy = true;
  try {
    const { publicKey, privateKey } = vapidKeys();
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || origin(), publicKey, privateKey);
    // look back up to 15 minutes, so a server restart doesn't drop a reminder
    const from = Math.max(last, now - 15 * 60_000) - 60_000;
    const due = await db().due(from, now);
    const sent = new Map<number, string[]>();
    for (const { user, r, subs } of due) {
      const med = /^(snz:)?med:/.test(r.id);
      const [name, ...rest] = r.text.split(' · ');
      const payload = JSON.stringify(med
        ? { title: `Time to take ${name}`, body: rest.join(' · ') || 'Medicine reminder', tag: r.id.replace(/^snz:/, ''), url: '/today', id: r.id, kind: 'med', text: r.text }
        : { title: r.text, body: 'Reminder from MyPaperDay', tag: r.id, url: '/today' });
      // checked again here, in case a row got in some other way
      await Promise.all(subs.filter(s => isPushEndpoint(s.endpoint)).map(s =>
        webpush.sendNotification(JSON.parse(s.sub), payload, { TTL: 3600, urgency: 'high' }).catch(e => {
          // the browser dropped this subscription: forget it
          if (e?.statusCode === 404 || e?.statusCode === 410) return db().deleteSub(s.endpoint, null);
        })));
      sent.set(user, [...(sent.get(user) ?? []), r.id]);
    }
    for (const [user, ids] of sent) await db().markSent(user, ids);
    last = now;
    return due.length;
  } finally {
    busy = false;
  }
}
