import { sessionUser } from '@/lib/server/auth';
import { db } from '@/lib/server/db';
import { isPushEndpoint } from '@/lib/server/pushHosts';

/** Save (POST) or drop (DELETE) this browser's push subscription. */
export async function POST(req: Request) {
  const id = await sessionUser();
  if (!id) return Response.json({ error: 'Signed out' }, { status: 401 });
  const sub = (await req.json().catch(() => null)) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  if (!sub?.endpoint || !isPushEndpoint(sub.endpoint) || !sub.keys?.p256dh || !sub.keys.auth || sub.endpoint.length > 512)
    return Response.json({ error: 'Bad subscription' }, { status: 400 });
  await db().saveSub(id, sub.endpoint, JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }));
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const id = await sessionUser();
  if (!id) return Response.json({ error: 'Signed out' }, { status: 401 });
  const { endpoint } = ((await req.json().catch(() => null)) ?? {}) as { endpoint?: string };
  if (endpoint) await db().deleteSub(endpoint, id);
  return Response.json({ ok: true });
}
