import { googleConfigured, newState } from '@/lib/server/auth';
import { consentUrl } from '@/lib/server/google';

/** Start “Sign in with Google”. */
export async function GET(req: Request) {
  if (!googleConfigured()) return new Response('Sign-in is not set up yet.', { status: 503 });
  const next = new URL(req.url).searchParams.get('next') || '/today';
  const state = await newState('login', next);
  return Response.redirect(consentUrl('/api/auth/callback', 'openid email profile', state, { prompt: 'select_account' }), 302);
}
