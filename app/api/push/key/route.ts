import { vapidKeys } from '@/lib/server/auth';

/** The public key browsers need to subscribe to this site's push messages. */
export async function GET() {
  return Response.json({ key: vapidKeys().publicKey }, { headers: { 'cache-control': 'public, max-age=3600' } });
}
