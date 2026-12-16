import { startSession } from '@/lib/server/auth';
import { passwordSignup } from '@/lib/server/accounts';

/** Create an account with an email and password. Returns the recovery code, shown once. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string; name?: string };
  const r = await passwordSignup(req, b);
  if (r instanceof Response) return r;
  await startSession(r.id);
  return Response.json({ ok: true, recovery: r.recovery });
}
