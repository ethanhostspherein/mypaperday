import { take } from '@/lib/server/calendarHold';

export const dynamic = 'force-dynamic';

/** Hand the held events to the page, once. */
export async function GET(req: Request) {
  const events = take(new URL(req.url).searchParams.get('id') || '');
  return events ? Response.json({ events }, { headers: { 'cache-control': 'no-store' } }) : Response.json({ error: 'Expired' }, { status: 404 });
}
