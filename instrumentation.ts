/** Starts the reminder sender when the server boots (Node only, not the edge runtime). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { sendDue } = await import('./lib/server/push');
  setInterval(() => { sendDue().catch(() => {}); }, 60_000).unref?.();
}
