import { sessionUser } from '@/lib/server/auth';
import { db } from '@/lib/server/db';
import { ASKS, DAILY_LIMIT, askCoach, coachConfigured, type Ask } from '@/lib/server/coach';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// the day's allowance resets at midnight India time, where most people using MyPaperDay are
const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

/** Whether the coach is on, and how many questions are left today. */
export async function GET() {
  const user = await sessionUser();
  const left = user ? DAILY_LIMIT - (await db().coachUsed(user, today())) : 0;
  return Response.json({ configured: coachConfigured(), signedIn: !!user, left: Math.max(0, left), limit: DAILY_LIMIT }, { headers: { 'cache-control': 'no-store' } });
}

/** Ask the coach. Signed-in accounts only, a few questions a day each. */
export async function POST(req: Request) {
  if (!coachConfigured()) return Response.json({ error: 'The coach isn’t switched on yet.' }, { status: 503 });
  const user = await sessionUser();
  if (!user) return Response.json({ error: 'Sign in to use the coach.' }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { ask?: string; text?: unknown; context?: unknown; lang?: string };
  const ask = (b.ask && b.ask in ASKS ? b.ask : 'free') as Ask;
  const text = typeof b.text === 'string' ? b.text.trim().slice(0, 500) : '';
  if (ask === 'free' && !text) return Response.json({ error: 'Type a question first.' }, { status: 400 });
  const context = JSON.stringify(b.context ?? {});
  if (context.length > 16_000) return Response.json({ error: 'Your planner is too big to send in one go.' }, { status: 413 });

  const day = today();
  const left = await db().takeCoach(user, day, DAILY_LIMIT);
  if (left == null) return Response.json({ error: `That’s all ${DAILY_LIMIT} questions for today. The coach is back tomorrow.`, left: 0 }, { status: 429 });
  const r = await askCoach(ask, text, context, b.lang === 'hi' ? 'hi' : 'en');
  if (!r.ok) {
    if (r.refund) await db().giveBackCoach(user, day);
    const now = DAILY_LIMIT - (await db().coachUsed(user, day));
    return Response.json({ error: r.error, left: Math.max(0, now) }, { status: 502 });
  }
  return Response.json({ ...r.answer, left });
}
