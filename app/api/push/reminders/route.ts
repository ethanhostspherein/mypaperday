import { sessionUser } from '@/lib/server/auth';
import { db, type Reminder } from '@/lib/server/db';

/** The device's upcoming reminders (the next two weeks), replacing what was there. */
export async function POST(req: Request) {
  const id = await sessionUser();
  if (!id) return Response.json({ error: 'Signed out' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { list?: Reminder[] } | null;
  const now = Date.now();
  const list = (body?.list ?? [])
    .filter(r => r && typeof r.id === 'string' && r.id.length <= 64 && !r.id.startsWith('snz:') && typeof r.text === 'string' && Number.isFinite(r.at) && r.at > now - 3600_000 && r.at < now + 15 * 86400_000)
    .slice(0, 500);
  await db().setReminders(id, list);
  return Response.json({ ok: true, count: list.length });
}
