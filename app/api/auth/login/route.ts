import { startSession } from '@/lib/server/auth';
import { passwordLogin } from '@/lib/server/accounts';

/** Sign in with an email and password. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const r = await passwordLogin(req, b);
  if (r instanceof Response) return r;
  await startSession(r.id);
  return Response.json({ ok: true });
}
