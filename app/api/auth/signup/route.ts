import { startSession } from '@/lib/server/auth';
import { db } from '@/lib/server/db';
import { cleanEmail, clientKey, failed, hashPassword, hashRecovery, newRecoveryCode, tooMany, validEmail } from '@/lib/server/password';

/** Create an account with an email and password. Returns the recovery code, shown once. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string; name?: string };
  const email = cleanEmail(b.email);
  const password = typeof b.password === 'string' ? b.password : '';
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 80) : '';
  if (tooMany(clientKey(req))) return Response.json({ error: 'Too many tries. Please wait 15 minutes.' }, { status: 429 });
  if (!validEmail(email)) return Response.json({ error: 'Please enter a real email address.' }, { status: 400 });
  if (password.length < 8 || password.length > 200) return Response.json({ error: 'Use at least 8 characters for the password.' }, { status: 400 });
  const recovery = newRecoveryCode();
  const id = await db().createLocalUser(email, name, await hashPassword(password), hashRecovery(recovery));
  if (id == null) {
    failed(clientKey(req));
    return Response.json({ error: 'That email already has an account. Sign in instead.' }, { status: 409 });
  }
  await startSession(id);
  return Response.json({ ok: true, recovery });
}
