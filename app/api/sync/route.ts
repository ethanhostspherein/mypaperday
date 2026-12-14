import { sessionUser } from '@/lib/server/auth';
import { db, type Item } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

const KEY = /^(tackday|mypaperday)\.[a-z0-9.]{1,60}$/i;
const MAX = 2_000_000; // per value, in characters

/** Changes since `since` (a server time in ms). */
export async function GET(req: Request) {
  const id = await sessionUser();
  if (!id) return Response.json({ error: 'Signed out' }, { status: 401 });
  const since = Number(new URL(req.url).searchParams.get('since')) || 0;
  const items = await db().getItems(id, since);
  // a little overlap, so a change saved while this ran is not skipped (already-seen ones are ignored by the device)
  return Response.json({ items, now: Date.now() - 5000 }, { headers: { 'cache-control': 'no-store' } });
}

/** This device's changes: [{ k, v, t }]. */
export async function POST(req: Request) {
  const id = await sessionUser();
  if (!id) return Response.json({ error: 'Signed out' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { items?: Item[] } | null;
  const now = Date.now();
  const items = (body?.items ?? [])
    .filter(i => i && typeof i.k === 'string' && KEY.test(i.k) && typeof i.v === 'string' && i.v.length <= MAX && Number.isFinite(i.t))
    // a device with a wrong clock can't claim a time far in the future
    .map(i => ({ k: i.k, v: i.v, t: Math.min(Number(i.t), now + 60_000) }))
    .slice(0, 200);
  await db().putItems(id, items);
  return Response.json({ ok: true, now });
}
