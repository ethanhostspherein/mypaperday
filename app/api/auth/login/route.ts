import { startSession } from '@/lib/server/auth';
import { db } from '@/lib/server/db';
import { checkPassword, cleanEmail, cleared, clientKey, failed, tooMany } from '@/lib/server/password';

/** Sign in with an email and password. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = cleanEmail(b.email);
  const password = typeof b.password === 'string' ? b.password.slice(0, 200) : '';
  const keys = [clientKey(req), 'email:' + email];
  if (tooMany(...keys)) return Response.json({ error: 'Too many tries. Please wait 15 minutes.' }, { status: 429 });
  const user = email ? await db().findByEmail(email) : null;
  if (!(await checkPassword(password, user?.pass ?? null)) || !user) {
    failed(...keys);
    return Response.json({ error: 'That email and password don’t match.' }, { status: 401 });
  }
  cleared(...keys);
  await startSession(user.id);
  return Response.json({ ok: true });
}
