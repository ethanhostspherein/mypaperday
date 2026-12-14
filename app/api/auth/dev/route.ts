import { devLoginAllowed, origin, startSession } from '@/lib/server/auth';
import { db } from '@/lib/server/db';

/** Local development only: sign in as a test account without Google. Never available in production. */
export async function GET() {
  if (!devLoginAllowed()) return new Response('Not found', { status: 404 });
  const id = await db().upsertUser('dev-test-user', 'test@localhost', 'Test account', '');
  await startSession(id);
  return Response.redirect(origin() + '/today?signin=ok', 302);
}
