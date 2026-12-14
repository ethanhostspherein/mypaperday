import 'server-only';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { origin } from './auth';

/* Google OAuth: the consent link, swapping the code for tokens, and checking the ID token. */

const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export function consentUrl(redirectPath: string, scope: string, state: string, extra: Record<string, string> = {}) {
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: origin() + redirectPath,
    response_type: 'code',
    scope,
    state,
    ...extra,
  }).toString();
  return u.toString();
}

export async function exchange(code: string, redirectPath: string): Promise<{ id_token?: string; access_token?: string; scope?: string } | null> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: origin() + redirectPath,
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  return res?.ok ? res.json() : null;
}

export async function verifyIdToken(token: string) {
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: process.env.GOOGLE_CLIENT_ID!,
  });
  if (!payload.sub || !payload.email || payload.email_verified === false) throw new Error('Unverified account');
  return { sub: String(payload.sub), email: String(payload.email), name: String(payload.name ?? ''), picture: String(payload.picture ?? '') };
}
