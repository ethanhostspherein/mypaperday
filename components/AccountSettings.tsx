'use client';

import { useEffect, useRef, useState } from 'react';
import { PopGroup } from './Popover';
import { Button } from './ui';
import { usePlanner } from './PlannerProvider';
import { enablePush, passwordAuth, signIn, signOut, useAccount } from '@/lib/sync';

const HINT = 'mt-2 mb-0 text-[13px] leading-snug text-mute text-pretty';
const FIELD = 'min-h-10 w-full rounded-[10px] border border-line bg-panel px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-150 focus:border-acc focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_20%,transparent)]';

type Mode = 'login' | 'signup' | 'reset';

/** Email and password, with a recovery code instead of reset emails. */
function EmailSignIn({ onCode }: { onCode: (code: string) => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (mode !== 'login' && f.password !== f.confirm) return setError('The two passwords don’t match.');
    setBusy(true); setError('');
    const r = await passwordAuth(mode, f);
    setBusy(false);
    if (r.error) return setError(r.error);
    if (r.recovery) onCode(r.recovery);
  };
  const pick = (m: Mode) => { setMode(m); setError(''); };
  return (
    <form onSubmit={submit} className="grid gap-2" key={mode}>
      {mode === 'signup' && <input name="name" placeholder="Your name (optional)" autoComplete="name" maxLength={80} className={FIELD} aria-label="Your name" />}
      <input name="email" type="email" required placeholder="Email" autoComplete="email" className={FIELD} aria-label="Email" />
      {mode === 'reset' && <input name="recovery" required placeholder="Recovery code (XXXX-XXXX-…)" autoComplete="off" spellCheck={false} className={FIELD + ' font-mono uppercase'} aria-label="Recovery code" />}
      <input name="password" type="password" required minLength={mode === 'login' ? 1 : 8} placeholder={mode === 'reset' ? 'New password' : 'Password'}
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className={FIELD} aria-label={mode === 'reset' ? 'New password' : 'Password'} />
      {mode !== 'login' && <input name="confirm" type="password" required minLength={8} placeholder="Type it again" autoComplete="new-password" className={FIELD} aria-label="Confirm password" />}
      {error && <p role="alert" className="m-0 text-[13px] text-[#b3412e]">{error}</p>}
      <Button variant="primary" type="submit" disabled={busy}>
        {busy ? 'One moment…' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Set new password'}
      </Button>
      <p className="m-0 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-mute">
        {mode !== 'login' && <Button variant="link" type="button" className="text-[13px]!" onClick={() => pick('login')}>I have an account</Button>}
        {mode !== 'signup' && <Button variant="link" type="button" className="text-[13px]!" onClick={() => pick('signup')}>Create an account</Button>}
        {mode !== 'reset' && <Button variant="link" type="button" className="text-[13px]!" onClick={() => pick('reset')}>Forgot password?</Button>}
      </p>
    </form>
  );
}

/** The recovery code, printed on a perforated paper slip to copy or write down. */
function RecoverySlip({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-2.5">
      <div className="relative rotate-[-0.6deg] rounded-[3px] bg-[#fbf7ec] px-4 pt-3 pb-3.5 text-[#3b3226] shadow-[0_1px_0_#0000000d,0_6px_14px_-6px_#5a462a59] [background-image:repeating-linear-gradient(0deg,transparent_0_21px,#c9bfa833_21px_22px)]">
        <span aria-hidden className="absolute inset-x-0 -top-[5px] h-[10px] [background:radial-gradient(circle_at_5px_0,transparent_4px,#fbf7ec_4.5px)_0_0/10px_10px_repeat-x]" />
        <small className="block font-sans text-[10px] font-semibold tracking-[0.14em] text-[#8a7a5f] uppercase">MyPaperDay · recovery code</small>
        <code className="mt-1.5 block font-mono text-[17px] font-semibold tracking-[0.06em] break-all select-all">{code}</code>
        <small className="mt-1.5 block text-[11.5px] text-[#7a6c55]">Keep it somewhere safe. It's the only way back in if you forget your password.</small>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied(true); } catch {} }}>{copied ? 'Copied' : 'Copy code'}</Button>
        <Button variant="primary" onClick={onDone}>I’ve saved it</Button>
      </div>
      <p className={HINT}>This code is shown only once. A new one replaces it each time you reset your password.</p>
    </div>
  );
}

/** Google's own four-colour G, as their sign-in guidelines ask. */
const GoogleG = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

function ago(t: number) {
  const s = Math.round((Date.now() - t) / 1000);
  return s < 45 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
}

export function AccountSettings() {
  const a = useAccount();
  const { enableReminders, showToast } = usePlanner();
  const file = useRef<HTMLInputElement>(null);
  const [, tick] = useState(0);
  const [confirmErase, setConfirmErase] = useState(false);
  const [code, setCode] = useState('');
  useEffect(() => { const iv = setInterval(() => tick(n => n + 1), 30_000); return () => clearInterval(iv); }, []);

  const pushOn = async () => {
    if (!(await enableReminders())) return showToast('Notifications are blocked in this browser’s site settings.');
    showToast((await enablePush()) ? 'Reminders will reach this device even with MyPaperDay closed.' : 'This browser can’t receive push reminders.');
  };

  return (
    <>
      <PopGroup legend="Account">
        {code ? (
          <RecoverySlip code={code} onDone={() => setCode('')} />
        ) : a.user === undefined ? (
          <p className={HINT}>Checking…</p>
        ) : a.user ? (
          <div className="grid gap-2.5">
            <div className="flex items-center gap-3">
              {a.user.picture
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={a.user.picture} alt="" referrerPolicy="no-referrer" className="size-9 rounded-full ring-1 ring-line" />
                : <span className="grid size-9 place-items-center rounded-full bg-acc font-semibold text-acc-ink">{(a.user.name || a.user.email)[0]?.toUpperCase()}</span>}
              <span className="grid min-w-0 leading-tight">
                <b className="truncate text-sm">{a.user.name || a.user.email}</b>
                <small className="truncate text-xs text-mute">{a.user.email}</small>
              </span>
            </div>
            <p className="m-0 flex items-center gap-1.5 text-[13px] text-mute">
              <i className={`size-2 rounded-full ${a.status === 'error' ? 'bg-[#c0392b]' : a.status === 'offline' ? 'bg-mute' : 'bg-[#3f9d63]'}`} />
              {a.status === 'syncing' ? 'Syncing…' : a.status === 'offline' ? 'Offline, will sync when back' : a.status === 'error' ? 'Sync hit a problem, retrying' : a.lastSync ? `Synced ${ago(a.lastSync)}` : 'Synced'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => signOut()}>Sign out</Button>
              {!confirmErase
                ? <Button variant="link" className="text-[13px]!" onClick={() => setConfirmErase(true)}>Delete account…</Button>
                : <Button className="border-[#c0392b]! text-[#c0392b]!" onClick={async () => { await signOut(true); setConfirmErase(false); showToast('Account deleted. Your notes stay on this device.'); }}>Delete account and synced data</Button>}
            </div>
          </div>
        ) : (
          <div className="grid gap-2">
            <h3 className="m-0 text-[15px] leading-snug font-semibold text-ink">Save to the cloud (optional)</h3>
            <p className="m-0 mb-1 text-[13px] leading-snug text-mute text-pretty">Sign in to keep your notes, journal and trackers on all your devices. Without an account everything stays on this one.</p>
            {a.google && (
              <>
                <button type="button" onClick={signIn}
                  className="flex min-h-10 cursor-pointer items-center justify-center gap-3 rounded-full border border-[#747775] bg-white px-4 text-sm font-medium text-[#1f1f1f] transition-colors hover:bg-[#f2f2f2]">
                  <GoogleG />Sign in with Google
                </button>
                <p className="m-0 text-center text-[12px] text-mute">or with email</p>
              </>
            )}
            <EmailSignIn onCode={setCode} />
            {/* the server only offers it outside production (devLoginAllowed); the build checks again so a
                production page can never show it, whatever the server says */}
            {a.dev && process.env.NODE_ENV !== 'production' && <Button variant="link" className="justify-self-start text-[12px]!" onClick={() => { location.href = '/api/auth/dev'; }}>Test account (this computer only)</Button>}
          </div>
        )}
      </PopGroup>

      {a.user && (
        <PopGroup legend="Reminders on your phone">
          {a.push
            ? <p className={HINT}>On. Notes with “Remind me” arrive on this device even when MyPaperDay is closed.</p>
            : <><Button variant="ghost" onClick={pushOn}>Send reminders to this device</Button>
              <p className={HINT}>Reminders arrive like a message, even with MyPaperDay closed.</p></>}
        </PopGroup>
      )}

      <PopGroup legend="Import a calendar">
        <div className="grid gap-2">
          {a.google && <Button variant="ghost" onClick={() => { location.href = '/api/calendar/google'; }}><GoogleG />From Google Calendar</Button>}
          <Button variant="ghost" onClick={() => file.current?.click()}>From a calendar file (.ics)</Button>
          <input ref={file} type="file" accept=".ics,text/calendar" hidden onChange={async e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            if (f.size > 5_000_000) return showToast('That file is too big (over 5 MB).');
            dispatchEvent(new CustomEvent('mypaperday:ics', { detail: await f.text() }));
          }} />
        </div>
        <p className={HINT}>{a.google ? 'Google is read once for the next 90 days; MyPaperDay keeps no access afterwards.' : 'Export an .ics file from Google, Apple or Outlook Calendar and pick it here.'}</p>
      </PopGroup>
    </>
  );
}
