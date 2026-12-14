import { checkState, origin } from '@/lib/server/auth';
import { exchange } from '@/lib/server/google';
import { hold, type CalEvent } from '@/lib/server/calendarHold';

type GEvent = { summary?: string; status?: string; start?: { date?: string; dateTime?: string } };

/**
 * Back from Google: read the next 90 days of the primary calendar with the one-time access token,
 * then forget the token. Nothing is stored that could read the calendar again.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const back = (path: string) => Response.redirect(origin() + path, 302);
  const ok = await checkState('calendar', q.get('state'));
  if (!ok || !q.get('code')) return back('/month?calendar=failed');
  const tokens = await exchange(q.get('code')!, '/api/calendar/callback');
  if (!tokens?.access_token) return back('/month?calendar=failed');

  const now = new Date();
  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  url.search = new URLSearchParams({
    timeMin: new Date(now.getTime() - 86400_000).toISOString(),
    timeMax: new Date(now.getTime() + 90 * 86400_000).toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  }).toString();
  const res = await fetch(url, { headers: { authorization: `Bearer ${tokens.access_token}` }, signal: AbortSignal.timeout(10000) }).catch(() => null);
  // let go of the access right away
  fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokens.access_token)}`, { method: 'POST' }).catch(() => {});
  if (!res?.ok) return back('/month?calendar=failed');

  const items = ((await res.json()) as { items?: GEvent[] }).items ?? [];
  const events: CalEvent[] = items
    .filter(e => e.status !== 'cancelled' && e.summary && (e.start?.date || e.start?.dateTime))
    .map(e => ({ title: e.summary!.slice(0, 120), start: (e.start!.dateTime ?? e.start!.date)!, allDay: !e.start!.dateTime }));
  return back(`/month?calendar=${hold(events)}`);
}
