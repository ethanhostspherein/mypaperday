import type { Place } from '@/lib/sources';
import { fetchText, json } from '@/lib/server/fetchText';

/** City search for the weather (Open-Meteo geocoding, free, no key). */
export async function GET(req: Request) {
  const name = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 80);
  if (name.length < 2) return json([], 0);
  const raw = await fetchText(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=6&language=en&format=json`, 86400);
  if (!raw) return json({ error: 'Search unavailable' }, 30, 502);
  try {
    type R = { name: string; admin1?: string; country?: string; country_code?: string; latitude: number; longitude: number };
    const places: Place[] = ((JSON.parse(raw).results ?? []) as R[]).map(r => ({
      name: r.name, region: r.admin1, country: r.country_code?.toUpperCase(), lat: r.latitude, lon: r.longitude,
    }));
    return json(places, 86400);
  } catch {
    return json([], 30);
  }
}
