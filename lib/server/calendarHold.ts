import 'server-only';
import { randomBytes } from 'node:crypto';

/** Calendar events fetched from Google, held for a few minutes until the page picks them up. */
export type CalEvent = { title: string; start: string; allDay: boolean };
const held = new Map<string, { at: number; events: CalEvent[] }>();

export function hold(events: CalEvent[]) {
  const now = Date.now();
  for (const [k, v] of held) if (now - v.at > 10 * 60_000) held.delete(k);
  const id = randomBytes(12).toString('base64url');
  held.set(id, { at: now, events });
  return id;
}

export function take(id: string) {
  const v = held.get(id);
  held.delete(id);
  return v && Date.now() - v.at < 10 * 60_000 ? v.events : null;
}
