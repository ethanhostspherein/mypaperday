/**
 * Assert-based tests for the phone app's sign-in: token login, bearer tokens, sign-out and reset.
 * Uses the development file store in a temporary folder, never a real database.
 * Run: npx tsx --conditions=react-server lib/server/appTokens.test.ts
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

delete process.env.DATABASE_URL;
const dir = mkdtempSync(path.join(tmpdir(), 'mpd-token-test-'));
process.chdir(dir);

async function main() {

const { appTokenUser, bearer, newAppToken, revokeAppToken } = await import('./appTokens');
const { passwordLogin, passwordSignup, recoveryReset } = await import('./accounts');
const { db } = await import('./db');

let ip = 0;
// each call from its own address, so the brake on guessing only counts what a test means it to
const req = () => new Request('http://localhost/api/auth/token', { method: 'POST', headers: { 'x-forwarded-for': `10.0.0.${++ip}` } });
const ok = <T,>(r: T | Response): T => { assert.ok(!(r instanceof Response), 'expected success'); return r as T; };
const status = (r: unknown) => (r instanceof Response ? r.status : 200);

try {
  // bearer header parsing
  assert.equal(bearer('Bearer abc'), 'abc');
  assert.equal(bearer('bearer  abc '), 'abc');
  assert.equal(bearer('Basic abc'), null);
  assert.equal(bearer(null), null);

  // the same rules as the website: sign-up checks, then login
  assert.equal(status(await passwordSignup(req(), { email: 'not-an-email', password: 'longenough' })), 400);
  assert.equal(status(await passwordSignup(req(), { email: 'a@example.com', password: 'short' })), 400);
  const made = ok(await passwordSignup(req(), { email: 'A@Example.com ', password: 'correct horse', name: 'Ann' }));
  assert.match(made.recovery!, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
  assert.equal(status(await passwordSignup(req(), { email: 'a@example.com', password: 'another one' })), 409);
  assert.equal(status(await passwordLogin(req(), { email: 'a@example.com', password: 'wrong password' })), 401);
  const id = ok(await passwordLogin(req(), { email: 'a@example.com', password: 'correct horse' })).id;
  assert.equal(id, made.id);

  // a token signs in that account; unknown or malformed ones don't
  const token = await newAppToken(id, 'Pixel 9 <script>');
  assert.match(token, /^mpd_[A-Za-z0-9_-]{43}$/);
  assert.equal(await appTokenUser(token), id);
  assert.equal(await appTokenUser('mpd_' + 'x'.repeat(43)), null);
  assert.equal(await appTokenUser('nonsense'), null);
  assert.equal(await appTokenUser(null), null);

  // the token itself is never stored, only its hash
  const { readFileSync } = await import('node:fs');
  const raw = readFileSync(path.join(dir, '.data', 'dev-db.json'), 'utf8');
  assert.ok(!raw.includes(token.slice(4)));
  assert.ok(!raw.includes('<script>'));

  // two phones: signing one out leaves the other signed in
  const second = await newAppToken(id, 'iPhone');
  await revokeAppToken(token);
  assert.equal(await appTokenUser(token), null);
  assert.equal(await appTokenUser(second), id);

  // a reset with the recovery code ends every phone's sign-in and gives a fresh code
  assert.equal(status(await recoveryReset(req(), { email: 'a@example.com', recovery: 'AAAA-BBBB-CCCC-DDDD', password: 'new password' })), 401);
  const reset = ok(await recoveryReset(req(), { email: 'a@example.com', recovery: made.recovery!.toLowerCase(), password: 'new password' }));
  assert.notEqual(reset.recovery, made.recovery);
  assert.equal(await appTokenUser(second), null);
  assert.equal(status(await passwordLogin(req(), { email: 'a@example.com', password: 'correct horse' })), 401);
  const after = await newAppToken(ok(await passwordLogin(req(), { email: 'a@example.com', password: 'new password' })).id);
  assert.equal(await appTokenUser(after), id);

  // the brake on guessing applies per email, whatever the address
  for (let i = 0; i < 8; i++) await passwordLogin(req(), { email: 'a@example.com', password: 'guess ' + i });
  assert.equal(status(await passwordLogin(req(), { email: 'a@example.com', password: 'new password' })), 429);

  // at most 20 tokens per account, the oldest go first
  const many: string[] = [];
  for (let i = 0; i < 21; i++) { many.push(await newAppToken(id, 'phone ' + i)); await new Promise(r => setTimeout(r, 2)); }
  assert.equal(await appTokenUser(many[0]), null);
  assert.equal(await appTokenUser(many[20]), id);

  // deleting the account ends its tokens
  await db().deleteUser(id);
  assert.equal(await appTokenUser(many[20]), null);

  console.log('app token tests passed');
} finally {
  process.chdir(tmpdir());
  rmSync(dir, { recursive: true, force: true });
}
}

main().catch(e => { console.error(e); process.exit(1); });
