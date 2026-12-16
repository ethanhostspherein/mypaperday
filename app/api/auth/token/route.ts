import { passwordLogin, passwordSignup, recoveryReset } from '@/lib/server/accounts';
import { appTokenUser, bearer, newAppToken, revokeAppToken } from '@/lib/server/appTokens';
import { db } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

/*
 * Sign-in for the phone app: the same accounts, password rules, recovery codes and brake on guessing as
 * the website, but the answer is a long-lived token (sent back as `Authorization: Bearer …`) instead of a cookie.
 *
 * POST { mode: 'login' | 'signup' | 'reset', email, password, recovery?, name?, device? }
 *   → { token, user, recovery? }   (recovery: the new code after sign-up or a reset, shown once)
 * DELETE with the token → signs that phone out.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const mode = b.mode ?? 'login';
  const r = mode === 'signup' ? await passwordSignup(req, b) : mode === 'reset' ? await recoveryReset(req, b) : mode === 'login' ? await passwordLogin(req, b) : null;
  if (!r) return Response.json({ error: 'Unknown sign-in kind.' }, { status: 400 });
  if (r instanceof Response) return r;
  const token = await newAppToken(r.id, typeof b.device === 'string' ? b.device.slice(0, 80) : '');
  const user = await db().getUser(r.id);
  return Response.json({ token, user, ...(r.recovery ? { recovery: r.recovery } : {}) }, { headers: { 'cache-control': 'no-store' } });
}

export async function DELETE(req: Request) {
  const token = bearer(req.headers.get('authorization'));
  if (!(await appTokenUser(token))) return Response.json({ error: 'Signed out' }, { status: 401 });
  await revokeAppToken(token);
  return Response.json({ ok: true });
}
