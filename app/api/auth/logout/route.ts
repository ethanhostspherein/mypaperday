import { endSession, sessionUser } from '@/lib/server/auth';
import { bearer, revokeAppToken } from '@/lib/server/appTokens';
import { db } from '@/lib/server/db';

/** Sign out (the website's cookie, or the phone app's token). With ?delete=1, also erase the account and everything synced to it. */
export async function POST(req: Request) {
  const id = await sessionUser();
  if (id && new URL(req.url).searchParams.get('delete') === '1') await db().deleteUser(id);
  const token = bearer(req.headers.get('authorization'));
  if (token) await revokeAppToken(token);
  else await endSession();
  return Response.json({ ok: true });
}
