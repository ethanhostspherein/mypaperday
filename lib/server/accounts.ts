import 'server-only';
import { db } from './db';
import { checkPassword, checkRecovery, cleanEmail, cleared, clientKey, failed, hashPassword, hashRecovery, newRecoveryCode, tooMany, validEmail } from './password';

/*
 * The email-and-password checks, shared by the website (which then sets its cookie) and the phone app
 * (which then gets a token), so both follow exactly the same rules and the same brake on guessing.
 * Each returns the account, or the error answer to send back.
 */

type Ok = { id: number; recovery?: string };
const no = (error: string, status: number) => Response.json({ error }, { status });
const TOO_MANY = 'Too many tries. Please wait 15 minutes.';

export async function passwordLogin(req: Request, b: { email?: unknown; password?: unknown }): Promise<Ok | Response> {
  const email = cleanEmail(b.email);
  const password = typeof b.password === 'string' ? b.password.slice(0, 200) : '';
  const keys = [clientKey(req), 'email:' + email];
  if (tooMany(...keys)) return no(TOO_MANY, 429);
  const user = email ? await db().findByEmail(email) : null;
  if (!(await checkPassword(password, user?.pass ?? null)) || !user) {
    failed(...keys);
    return no('That email and password don’t match.', 401);
  }
  cleared(...keys);
  return { id: user.id };
}

/** A new account. Its recovery code comes back once, to be shown to the person. */
export async function passwordSignup(req: Request, b: { email?: unknown; password?: unknown; name?: unknown }): Promise<Ok | Response> {
  const email = cleanEmail(b.email);
  const password = typeof b.password === 'string' ? b.password : '';
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 80) : '';
  if (tooMany(clientKey(req))) return no(TOO_MANY, 429);
  if (!validEmail(email)) return no('Please enter a real email address.', 400);
  if (password.length < 8 || password.length > 200) return no('Use at least 8 characters for the password.', 400);
  const recovery = newRecoveryCode();
  const id = await db().createLocalUser(email, name, await hashPassword(password), hashRecovery(recovery));
  if (id == null) {
    failed(clientKey(req));
    return no('That email already has an account. Sign in instead.', 409);
  }
  return { id, recovery };
}

/** Forgot the password: the recovery code sets a new one, and a fresh code replaces the used one. Other sign-ins end. */
export async function recoveryReset(req: Request, b: { email?: unknown; recovery?: unknown; password?: unknown }): Promise<Ok | Response> {
  const email = cleanEmail(b.email);
  const password = typeof b.password === 'string' ? b.password : '';
  const keys = [clientKey(req), 'email:' + email];
  if (tooMany(...keys)) return no(TOO_MANY, 429);
  if (password.length < 8 || password.length > 200) return no('Use at least 8 characters for the new password.', 400);
  const user = email ? await db().findByEmail(email) : null;
  if (!user || !checkRecovery(String(b.recovery ?? ''), user.recovery)) {
    failed(...keys);
    return no('That email and recovery code don’t match.', 401);
  }
  cleared(...keys);
  const recovery = newRecoveryCode();
  await db().setPassword(user.id, await hashPassword(password), hashRecovery(recovery));
  return { id: user.id, recovery };
}
