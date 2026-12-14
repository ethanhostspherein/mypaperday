import { googleConfigured, newState } from '@/lib/server/auth';
import { consentUrl } from '@/lib/server/google';

/** Ask Google for read-only access to the calendar, once, to copy upcoming events in. */
export async function GET() {
  if (!googleConfigured()) return new Response('Google is not set up yet.', { status: 503 });
  const state = await newState('calendar', '/month');
  return Response.redirect(consentUrl('/api/calendar/callback', 'https://www.googleapis.com/auth/calendar.readonly', state, { include_granted_scopes: 'true' }), 302);
}
