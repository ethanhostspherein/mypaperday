import 'server-only';
import { createECDH, createHmac, randomBytes } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import { db } from './db';
import { appTokenUser, bearer } from './appTokens';

/*
 * Accounts: Google sign-in, a signed session cookie, and the keys for web push.
 *
 * The session and push keys come from SESSION_SECRET / VAPID_* when those are set. Otherwise they are
 * derived from the database password the hosting panel already holds, so nothing secret has to be
 * copied around by hand. (Changing the database password signs everyone out and needs push re-enabled.)
 */

const SESSION = 'mpd_session';
const DEV_SEED = 'mypaperday-local-development-only';

function seed() {
  const s = process.env.SESSION_SECRET || process.env.DB_PASSWORD || (process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).password : '');
  if (s) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('No secret available: set SESSION_SECRET or DATABASE_URL');
  return DEV_SEED;
}
const derive = (label: string) => createHmac('sha256', seed()).update(label).digest();

export const origin = () => (process.env.APP_ORIGIN || (process.env.NODE_ENV === 'production' ? 'https://mypaperday.com' : 'http://localhost:3210')).replace(/\/$/, '');

export const googleConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const devLoginAllowed = () => process.env.NODE_ENV !== 'production';

/* ---------- session ---------- */

export async function startSession(userId: number) {
  const v = (await db().sessionVersion(userId)) ?? 0;
  const token = await new SignJWT({ uid: userId, v }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('180d').sign(derive('session'));
  (await cookies()).set(SESSION, token, {
    httpOnly: true, sameSite: 'lax', secure: origin().startsWith('https'), path: '/', maxAge: 180 * 86400,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION);
}

/** The signed-in user's id, or null. The phone app signs in with `Authorization: Bearer <token>`; when that header is sent, only it counts. */
export async function sessionUser(): Promise<number | null> {
  const auth = (await headers()).get('authorization');
  if (auth) return appTokenUser(bearer(auth));
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, derive('session'), { algorithms: ['HS256'] });
    if (typeof payload.uid !== 'number') return null;
    // a password reset or account change since this session began ends it
    const v = await db().sessionVersion(payload.uid);
    return v != null && v === (payload.v ?? 0) ? payload.uid : null;
  } catch {
    return null;
  }
}

/* ---------- OAuth state (a short-lived signed cookie, against forged callbacks) ---------- */

export async function newState(purpose: string, next: string) {
  const nonce = randomBytes(16).toString('base64url');
  const token = await new SignJWT({ nonce, purpose, next }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('10m').sign(derive('state'));
  (await cookies()).set('mpd_oauth', token, { httpOnly: true, sameSite: 'lax', secure: origin().startsWith('https'), path: '/api', maxAge: 600 });
  return nonce;
}

export async function checkState(purpose: string, nonce: string | null): Promise<{ next: string } | null> {
  const jar = await cookies();
  const token = jar.get('mpd_oauth')?.value;
  jar.delete('mpd_oauth');
  if (!token || !nonce) return null;
  try {
    const { payload } = await jwtVerify(token, derive('state'), { algorithms: ['HS256'] });
    if (payload.nonce !== nonce || payload.purpose !== purpose) return null;
    const next = String(payload.next || '/today');
    // only ever send people back to a page on this site
    return { next: next.startsWith('/') && !next.startsWith('//') ? next : '/today' };
  } catch {
    return null;
  }
}

/* ---------- web push keys ---------- */

let vapid: { publicKey: string; privateKey: string } | null = null;
export function vapidKeys() {
  if (vapid) return vapid;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return (vapid = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY });
  // a P-256 key pair grown from the secret: any 32 bytes below the curve order make a valid private key
  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(derive('vapid'));
  return (vapid = { publicKey: ecdh.getPublicKey().toString('base64url'), privateKey: ecdh.getPrivateKey().toString('base64url') });
}

