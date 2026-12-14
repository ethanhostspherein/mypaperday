import { devLoginAllowed, googleConfigured, sessionUser } from '@/lib/server/auth';
import { db } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

/** Who is signed in, and whether sign-in is available at all. */
export async function GET() {
  const id = await sessionUser();
  const user = id ? await db().getUser(id).catch(() => null) : null;
  return Response.json(
    { user, google: googleConfigured(), dev: devLoginAllowed(), password: true },
    { headers: { 'cache-control': 'no-store' } },
  );
}
