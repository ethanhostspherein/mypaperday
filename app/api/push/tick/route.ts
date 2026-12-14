import { sendDue } from '@/lib/server/push';

export const dynamic = 'force-dynamic';

let last = 0;

/**
 * Called by a cron job every few minutes, as a backstop for the in-server timer (and to wake the app if the
 * hosting has paused it). Needs no secret: it only sends reminders that are due and not yet sent, two runs
 * never overlap, and it runs at most every 30 seconds however often it's called.
 */
export async function POST() {
  const now = Date.now();
  if (now - last < 30_000) return Response.json({ sent: 0, skipped: true });
  last = now;
  return Response.json({ sent: await sendDue(now) });
}
