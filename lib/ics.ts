import type { Repeat } from './repeat';

/** One event read from a calendar, ready to become a note. */
export type CalItem = { title: string; date: string; time: string; repeat?: Repeat };

const pad = (n: number) => String(n).padStart(2, '0');
const local = (d: Date) => ({ date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` });

/** A Google event start (an ISO date-time with offset, or a plain date) in this device's time. */
export function fromStart(start: string, allDay: boolean): { date: string; time: string } {
  if (allDay) return { date: start.slice(0, 10), time: '' };
  return local(new Date(start));
}

/** Read the events from an .ics file (Google, Apple, Outlook all export these). */
export function parseIcs(text: string, notBefore: string): CalItem[] {
  const out: CalItem[] = [];
  const body = text.replace(/\r?\n[ \t]/g, '');
  for (const ev of body.split('BEGIN:VEVENT').slice(1)) {
    const block = ev.split('END:VEVENT')[0];
    const line = (name: string) => new RegExp(`^${name}(;[^:\\n]*)?:(.*)$`, 'm').exec(block);
    const s = line('DTSTART');
    const summary = line('SUMMARY')?.[2]?.trim().replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ');
    if (!s || !summary || /^STATUS:CANCELLED/m.test(block)) continue;
    const v = s[2].trim();
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/.exec(v);
    if (!m) continue;
    let when: { date: string; time: string };
    if (!m[4]) when = { date: `${m[1]}-${m[2]}-${m[3]}`, time: '' };
    else if (m[7]) when = local(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])));
    // a named time zone: taken as this device's local time, which is right for most people's own calendars
    else when = { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}` };

    const rule = line('RRULE')?.[2] ?? '';
    const freq = /FREQ=(\w+)/.exec(rule)?.[1];
    const weekdays = /BYDAY=MO,TU,WE,TH,FR(;|$)/.test(rule);
    const repeat: Repeat | undefined = freq === 'DAILY' ? 'daily' : freq === 'WEEKLY' ? (weekdays ? 'weekdays' : 'weekly') : freq === 'MONTHLY' ? 'monthly' : freq === 'YEARLY' ? 'yearly' : undefined;
    const until = /UNTIL=(\d{8})/.exec(rule)?.[1];
    if (repeat && until && `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}` < notBefore) continue;
    if (!repeat && when.date < notBefore) continue;
    out.push({ title: summary.slice(0, 120), ...when, repeat });
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 500);
}
