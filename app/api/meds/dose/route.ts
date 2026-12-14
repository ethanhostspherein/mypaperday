import { sessionUser } from '@/lib/server/auth';
import { db } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

const KEY = 'mypaperday.meds.v1';
// med:<medId>@<YYYY-MM-DD>@<HH:MM>, as made by upcomingMedReminders (lib/meds.ts); a snooze adds snz: in front
const ID = /^(?:snz:)?med:([a-z0-9]{1,16})@(\d{4}-\d{2}-\d{2})@(\d{2}:\d{2})/;

/**
 * Buttons on a medicine notification, pressed with MyPaperDay closed (the service worker calls this).
 * taken: records the dose in the synced medicine log, so every device shows it.
 * snooze: reminds again in 10 minutes.
 */
export async function POST(req: Request) {
  const user = await sessionUser();
  if (!user) return Response.json({ error: 'Signed out' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { id?: string; action?: string; text?: string } | null;
  const m = typeof body?.id === 'string' ? ID.exec(body.id) : null;
  if (!m || (body!.action !== 'taken' && body!.action !== 'snooze')) return Response.json({ error: 'Bad request' }, { status: 400 });
  const [, medId, day, time] = m;

  // only a dose of one of this person's own medicines, from the last two days
  const age = Date.now() - new Date(`${day}T${time}:00`).getTime();
  if (!(age > -36 * 3600_000 && age < 48 * 3600_000)) return Response.json({ error: 'Too old' }, { status: 400 });
  const item = await db().getItem(user, KEY);
  let v: { list?: { id: string; name?: string }[]; log?: Record<string, Record<string, unknown>> } = {};
  try { v = item ? JSON.parse(item.v) : {}; } catch { return Response.json({ error: 'Unreadable' }, { status: 409 }); }
  const med = v.list?.find(x => x.id === medId);
  if (!med) return Response.json({ error: 'No such medicine' }, { status: 404 });

  if (body!.action === 'snooze') {
    // the text comes from the saved medicine, not from the request
    const text = `${String(med.name ?? 'Medicine').slice(0, 60)} · snoozed`;
    await db().addReminder(user, { id: `snz:med:${medId}@${day}@${time}`.slice(0, 64), at: Date.now() + 10 * 60_000, text });
    return Response.json({ ok: true });
  }

  const log = v.log ?? {};
  log[day] = { ...(log[day] ?? {}), [`${medId}@${time}`]: { s: 'taken', at: Date.now() } };
  // stamped a moment after the stored copy, so it wins over it but not over a newer change from a device
  await db().putItems(user, [{ k: KEY, v: JSON.stringify({ ...v, log }), t: Math.max(Date.now(), (item?.t ?? 0) + 1) }]);
  return Response.json({ ok: true });
}
