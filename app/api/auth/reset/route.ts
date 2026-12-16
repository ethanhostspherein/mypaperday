import { startSession } from '@/lib/server/auth';
import { recoveryReset } from '@/lib/server/accounts';

/** Forgot the password: the recovery code sets a new one, and a fresh code replaces the used one. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; recovery?: string; password?: string };
  const r = await recoveryReset(req, b);
  if (r instanceof Response) return r;
  await startSession(r.id);
  return Response.json({ ok: true, recovery: r.recovery });
}
