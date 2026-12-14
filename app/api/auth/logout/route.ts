import { endSession, sessionUser } from '@/lib/server/auth';
import { db } from '@/lib/server/db';

/** Sign out. With ?delete=1, also erase the account and everything synced to it. */
export async function POST(req: Request) {
  const id = await sessionUser();
  if (id && new URL(req.url).searchParams.get('delete') === '1') await db().deleteUser(id);
  await endSession();
  return Response.json({ ok: true });
}
