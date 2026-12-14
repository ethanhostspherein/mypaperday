import { startSession } from '@/lib/server/auth';
import { db } from '@/lib/server/db';
import { checkRecovery, cleanEmail, cleared, clientKey, failed, hashPassword, hashRecovery, newRecoveryCode, tooMany } from '@/lib/server/password';

/** Forgot the password: the recovery code sets a new one, and a fresh code replaces the used one. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; recovery?: string; password?: string };
  const email = cleanEmail(b.email);
  const password = typeof b.password === 'string' ? b.password : '';
  const keys = [clientKey(req), 'email:' + email];
  if (tooMany(...keys)) return Response.json({ error: 'Too many tries. Please wait 15 minutes.' }, { status: 429 });
  if (password.length < 8 || password.length > 200) return Response.json({ error: 'Use at least 8 characters for the new password.' }, { status: 400 });
  const user = email ? await db().findByEmail(email) : null;
  if (!user || !checkRecovery(String(b.recovery ?? ''), user.recovery)) {
    failed(...keys);
    return Response.json({ error: 'That email and recovery code don’t match.' }, { status: 401 });
  }
  cleared(...keys);
  const recovery = newRecoveryCode();
  await db().setPassword(user.id, await hashPassword(password), hashRecovery(recovery));
  await startSession(user.id);
  return Response.json({ ok: true, recovery });
}
