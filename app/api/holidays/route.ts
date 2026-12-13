import { HOLIDAY_COUNTRIES, isCountry, type Holiday } from '@/lib/sources';
import { fetchText, json } from '@/lib/server/fetchText';

/** Public holidays and observances for one country and year, from Google's public holiday calendars. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const c = (q.get('c') || '').toUpperCase();
  const year = Number(q.get('y'));
  if (!isCountry(c) || !(year >= 2000 && year <= 2100)) return json({ error: 'Bad country or year' }, 0, 400);

  const id = encodeURIComponent(`${HOLIDAY_COUNTRIES[c][1]}#holiday@group.v.calendar.google.com`);
  const ics = await fetchText(`https://calendar.google.com/calendar/ical/${id}/public/basic.ics`, 86400 * 3, 12000);
  if (!ics) return json({ error: 'Holidays unavailable' }, 300, 502);

  const out: Holiday[] = [];
  const seen = new Set<string>();
  // unfold folded lines first (RFC 5545: a line starting with a space continues the previous one)
  for (const ev of ics.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1)) {
    const start = /DTSTART(?:;VALUE=DATE)?:(\d{4})(\d{2})(\d{2})/.exec(ev);
    const name = /\nSUMMARY[^:]*:(.*)/.exec(ev)?.[1]?.trim().replace(/\\([,;\\])/g, '$1');
    if (!start || !name || Number(start[1]) !== year) continue;
    const day = `${start[1]}-${start[2]}-${start[3]}`;
    const key = day + name;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ day, name, public: /DESCRIPTION:Public holiday/i.test(ev) });
  }
  out.sort((a, b) => a.day.localeCompare(b.day) || Number(b.public) - Number(a.public));
  return json(out, 86400);
}
