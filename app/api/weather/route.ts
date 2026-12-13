import type { Forecast } from '@/lib/sources';
import { fetchText, json } from '@/lib/server/fetchText';

/** 16-day forecast from Open-Meteo (free, no key). Coordinates are rounded so nearby users share a cache entry. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const lat = Number(q.get('lat')), lon = Number(q.get('lon'));
  const unit = q.get('u') === 'f' ? 'fahrenheit' : 'celsius';
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json({ error: 'Bad coordinates' }, 0, 400);

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}`
    + `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&current=temperature_2m,weather_code,is_day,apparent_temperature,wind_speed_10m`
    + `&timezone=auto&forecast_days=16&temperature_unit=${unit}`;
  const raw = await fetchText(url, 1800);
  if (!raw) return json({ error: 'Weather unavailable' }, 60, 502);
  try {
    const d = JSON.parse(raw);
    const out: Forecast = {
      fetched: Date.now(),
      tz: d.timezone,
      now: d.current ? {
        temp: Math.round(d.current.temperature_2m), code: d.current.weather_code, day: d.current.is_day !== 0,
        feels: d.current.apparent_temperature == null ? undefined : Math.round(d.current.apparent_temperature),
        wind: d.current.wind_speed_10m ?? undefined,
      } : undefined,
      days: (d.daily.time as string[]).map((day, i) => ({
        day,
        code: d.daily.weather_code[i],
        hi: Math.round(d.daily.temperature_2m_max[i]),
        lo: Math.round(d.daily.temperature_2m_min[i]),
        rain: d.daily.precipitation_probability_max?.[i] ?? 0,
        sunrise: d.daily.sunrise?.[i]?.slice(11, 16), sunset: d.daily.sunset?.[i]?.slice(11, 16),
      }))
        // the last day often comes back without temperatures
        .filter((_, i) => d.daily.temperature_2m_max[i] != null && d.daily.temperature_2m_min[i] != null && d.daily.weather_code[i] != null),
    };
    return json(out, 1800);
  } catch {
    return json({ error: 'Weather unavailable' }, 60, 502);
  }
}
