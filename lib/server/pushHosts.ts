import 'server-only';

/**
 * The push services browsers actually use. The server only ever sends to these, so a made-up
 * "subscription" can't point it at some other address (internal or not).
 */
const SUFFIXES = ['fcm.googleapis.com', 'push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];

export function isPushEndpoint(endpoint: string) {
  try {
    const u = new URL(endpoint);
    if (u.protocol !== 'https:' || u.port || u.username || u.password) return false;
    const h = u.hostname.toLowerCase().replace(/\.$/, '');
    return SUFFIXES.some(s => h === s || h.endsWith('.' + s));
  } catch {
    return false;
  }
}
