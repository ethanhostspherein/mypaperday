import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { db } from './db';

/*
 * Sign-in for the phone app. The website keeps a signed cookie; the app can't share it, so after the same
 * email-and-password check it gets a long random token, which it keeps in the phone's Keychain / Keystore
 * and sends as `Authorization: Bearer <token>`. Only a hash of the token is stored, so a copy of the
 * database can't be used to sign in. A token ends when the phone signs out, when the password is reset
 * (the account's session version moves on, as for cookies) and when the account is deleted.
 */

const PREFIX = 'mpd_';
const hash = (token: string) => createHash('sha256').update('mpd-app-token:' + token).digest('base64url');

/** A new token for this account. Shown to the app once; never stored as it is. */
export async function newAppToken(userId: number, label = '') {
  const token = PREFIX + randomBytes(32).toString('base64url');
  const ver = (await db().sessionVersion(userId)) ?? 0;
  await db().addAppToken(userId, hash(token), ver, label.replace(/[^\p{L}\p{N} ._'()-]/gu, '').trim());
  return token;
}

/** The account a token signs in, or null when it is unknown, revoked or older than the last password change. */
export async function appTokenUser(token: string | null): Promise<number | null> {
  if (!token || !token.startsWith(PREFIX) || token.length > 100) return null;
  const t = await db().appToken(hash(token));
  if (!t) return null;
  const v = await db().sessionVersion(t.user);
  return v != null && v === t.ver ? t.user : null;
}

export async function revokeAppToken(token: string | null) {
  if (token && token.startsWith(PREFIX) && token.length <= 100) await db().deleteAppToken(hash(token));
}

/** The token from an `Authorization: Bearer …` header; null when there is none. */
export function bearer(header: string | null | undefined): string | null {
  const m = /^Bearer\s+(\S+)\s*$/i.exec(header ?? '');
  return m ? m[1] : null;
}
