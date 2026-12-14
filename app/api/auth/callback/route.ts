import { checkState, origin, startSession } from '@/lib/server/auth';
import { exchange, verifyIdToken } from '@/lib/server/google';
import { db } from '@/lib/server/db';

/** Google sends people back here after they pick an account. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const back = (path: string) => Response.redirect(origin() + path, 302);
  const ok = await checkState('login', q.get('state'));
  if (!ok || !q.get('code')) return back('/today?signin=failed');
  const tokens = await exchange(q.get('code')!, '/api/auth/callback');
  if (!tokens?.id_token) return back('/today?signin=failed');
  try {
    const g = await verifyIdToken(tokens.id_token);
    const id = await db().upsertUser(g.sub, g.email, g.name, g.picture);
    await startSession(id);
    return back(ok.next + (ok.next.includes('?') ? '&' : '?') + 'signin=ok');
  } catch {
    return back('/today?signin=failed');
  }
}
