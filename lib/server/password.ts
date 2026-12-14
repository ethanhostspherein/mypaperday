import 'server-only';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/*
 * Passwords are stored only as scrypt hashes (salted, deliberately slow). The recovery code is a long
 * random code shown once at sign-up; it stands in for “forgot password” emails, so no mail service is needed.
 */

const N = 32768, R = 8, P = 1, LEN = 64;

const run = (pw: string, salt: Buffer, n = N, r = R, p = P) =>
  new Promise<Buffer>((res, rej) => scrypt(pw.normalize('NFKC'), salt, LEN, { N: n, r, p, maxmem: 128 * n * r * 2 }, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64url')}$${(await run(pw, salt)).toString('base64url')}`;
}

export async function checkPassword(pw: string, stored: string | null) {
  // with no account, still spend the same time, so the answer doesn't reveal which emails exist
  if (!stored) { await run(pw, randomBytes(16)); return false; }
  const [kind, n, r, p, salt, hash] = stored.split('$');
  if (kind !== 'scrypt') return false;
  const got = await run(pw, Buffer.from(salt, 'base64url'), +n, +r, +p);
  const want = Buffer.from(hash, 'base64url');
  return got.length === want.length && timingSafeEqual(got, want);
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I to misread
export function newRecoveryCode() {
  const b = randomBytes(16);
  const s = Array.from(b, x => ALPHABET[x % 32]).join('');
  return s.match(/.{4}/g)!.join('-');
}
const norm = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const hashRecovery = (code: string) => createHash('sha256').update('mpd-recovery:' + norm(code)).digest('base64url');
export function checkRecovery(code: string, stored: string | null) {
  if (!stored) return false;
  const a = Buffer.from(hashRecovery(code)), b = Buffer.from(stored);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ---------- a simple brake on guessing: 8 tries per email and per address in 15 minutes ---------- */

const tries = new Map<string, { n: number; until: number }>();
export function tooMany(...keys: string[]) {
  const now = Date.now();
  return keys.some(k => { const t = tries.get(k); return !!t && t.until > now && t.n >= 8; });
}
export function failed(...keys: string[]) {
  const now = Date.now();
  for (const k of keys) {
    const t = tries.get(k);
    tries.set(k, t && t.until > now ? { n: t.n + 1, until: t.until } : { n: 1, until: now + 15 * 60_000 });
  }
  if (tries.size > 5000) for (const [k, v] of tries) if (v.until < now) tries.delete(k);
}
export const cleared = (...keys: string[]) => keys.forEach(k => tries.delete(k));

export const cleanEmail = (e: unknown) => (typeof e === 'string' ? e.trim().toLowerCase().slice(0, 190) : '');
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
/**
 * The caller's address as the hosting's own proxy saw it: the last X-Forwarded-For entry, which that proxy appends
 * (earlier entries come from the caller and can be made up). X-Real-IP is used only when TRUST_X_REAL_IP=1 confirms
 * the proxy overwrites it. The per-email limit applies whatever the address.
 */
export const clientKey = (req: Request) => {
  const real = process.env.TRUST_X_REAL_IP === '1' ? req.headers.get('x-real-ip')?.trim() : '';
  return 'ip:' + (real || req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'local');
};
