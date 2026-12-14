import { tickToken } from '@/lib/server/auth';
import { sendDue } from '@/lib/server/push';

export const dynamic = 'force-dynamic';

/** Called by a cron job every few minutes as a backstop for the in-server timer. */
export async function POST(req: Request) {
  if (req.headers.get('x-tick-token') !== tickToken()) return new Response('Forbidden', { status: 403 });
  return Response.json({ sent: await sendDue() });
}
