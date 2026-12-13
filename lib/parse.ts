/**
 * Natural-language quick-add parser.
 *
 *   parseQuick('Dentist fri at 3 #blue', now)
 *   → { text: 'Dentist', date: '2026-12-18', time: '15:00', color: 'blue', tokens: [...] }
 *
 * All dates are LOCAL `YYYY-MM-DD` keys (see lib/dates.ts); weeks are Monday-first.
 *
 * Rules chosen for ambiguous input:
 *  - Plain weekday ("fri", "friday", "this fri"): the next occurrence, and TODAY counts
 *    (typing "sun" on a Sunday means today).
 *  - "next <weekday>": that weekday in NEXT calendar week (Monday-first), i.e.
 *    startOfWeek(today) + 7 + weekday. So on Wed 16 Dec "fri" = Fri 18 and "next fri" = Fri 25,
 *    while on Sun 13 Dec both "fri" and "next fri" = Fri 18 (the coming Friday is already in next week).
 *  - "this weekend"/"the weekend": Saturday; if today is Saturday or Sunday, today.
 *  - "next week": Monday of next week.
 *  - Numeric dates are DAY/MONTH ("24/12", "24/12/2027", "24/12/27"). Without a year, this year
 *    unless already passed, then next year. Same for "dec 24" / "24 december".
 *  - "the 18th"/"18th": next such day of month; this month if not passed (today counts), else the
 *    next month that has that day.
 *  - Times without am/pm: hour 1–6 written without a leading zero is read as pm ("at 3", "3:30" → 15:xx);
 *    "03:00" stays 03:00. With tonight/afternoon/evening, a bare hour < 12 is moved to pm ("tonight at 9" → 21:00).
 *  - Repeat with no date → today. Exception: "every weekday" on a Saturday/Sunday → next Monday.
 *  - Month names only count as dates next to a day number ("may the force" is plain text).
 *  - Weekday words that are common English ("sun", "sat", "wed") only count with a lead-in
 *    (on/by/for/this/next/every), at the end of the input, or right before a time.
 *  - Only the first date and first time found are used; a later weekday word stays in the text if a
 *    stronger date (explicit date, today/tomorrow, etc.) was found.
 */
import { addDays, dateKey, dowIndex, MONTHS, pad, parseKey, shortDate, startOfWeek } from './dates';

export type Repeat = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly';
export type Color = 'yellow' | 'pink' | 'blue' | 'green' | 'orange';
export type Parsed = {
  text: string;
  date?: string;
  time?: string;
  repeat?: Repeat;
  color?: Color;
  remind?: boolean;
  tokens: { kind: 'date' | 'time' | 'repeat' | 'color' | 'remind'; label: string }[];
};

const WD_FULL = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
// Longest alternatives first so the regex prefers "thurs" over "thu".
const WD_RE =
  '(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tues|thurs|thur|mon|tue|wed|thu|fri|sat|sun)';
const MONTH_RE =
  '(january|february|march|april|may|june|july|august|september|october|november|december|sept|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)';
const LEAD = '(?:(?:on|by|for|due)\\s+)?';
const NUM_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};
const REPEAT_LABEL: Record<Repeat, string> = {
  daily: 'Every day',
  weekdays: 'Every weekday',
  weekly: 'Every week',
  monthly: 'Every month',
  yearly: 'Every year',
};

const wdIndex = (w: string): number => {
  const l = w.toLowerCase();
  return WD_FULL.findIndex((f) => f.startsWith(l.slice(0, 3)));
};
const monthIndex = (w: string): number => {
  const l = w.toLowerCase().slice(0, 3);
  return MONTHS.findIndex((m) => m.toLowerCase().startsWith(l));
};
const isValid = (y: number, m: number, d: number) => {
  const x = new Date(y, m, d);
  return x.getFullYear() === y && x.getMonth() === m && x.getDate() === d;
};
/** Next occurrence of weekday `idx` (0 = Mon), today included. */
const nextWeekday = (today: Date, idx: number) => addDays(today, (idx - dowIndex(today) + 7) % 7);
/** Next date with day-of-month `d`, today included. */
const nextDayOfMonth = (today: Date, d: number): Date | undefined => {
  for (let i = 0; i < 13; i++) {
    const y = today.getFullYear() + Math.floor((today.getMonth() + i) / 12);
    const m = (today.getMonth() + i) % 12;
    if (!isValid(y, m, d)) continue;
    const c = new Date(y, m, d);
    if (c >= today) return c;
  }
  return undefined;
};
/** Month/day with optional year; no year → this year unless passed, then the next valid year. */
const monthDay = (today: Date, m: number, d: number, yearStr?: string): Date | undefined => {
  if (yearStr) {
    let y = Number(yearStr);
    if (yearStr.length === 2) y += 2000;
    return isValid(y, m, d) ? new Date(y, m, d) : undefined;
  }
  for (let y = today.getFullYear(); y < today.getFullYear() + 8; y++) {
    if (!isValid(y, m, d)) continue;
    const c = new Date(y, m, d);
    if (c >= today) return c;
  }
  return undefined;
};

export function parseQuick(input: string, now: Date = new Date()): Parsed {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let s = input;
  const out: Parsed = { text: '', tokens: [] };

  /**
   * Find the first match of `re` in the working string that `fn` accepts, blank it out
   * (so later patterns can't reuse those words) and return true.
   */
  const take = (re: RegExp, fn: (m: RegExpExecArray) => boolean): boolean => {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m: RegExpExecArray | null;
    while ((m = g.exec(s))) {
      if (m[0].length === 0) {
        g.lastIndex++;
        continue;
      }
      if (fn(m)) {
        s = s.slice(0, m.index) + ' '.repeat(m[0].length) + s.slice(m.index + m[0].length);
        return true;
      }
    }
    return false;
  };

  // ---- colour --------------------------------------------------------------------------
  let colorRaw: string | undefined;
  take(/(^|\s)#(yellow|pink|blue|green|orange)\b/i, (m) => {
    out.color = m[2].toLowerCase() as Color;
    colorRaw = m[0];
    return true;
  });

  // ---- reminder ------------------------------------------------------------------------
  const remindRes = [/\bremind\s+me\b/i, /\bremind\s*$/i, /(^|\s)!remind\b/i, /!+\s*$/];
  for (const re of remindRes) if (take(re, () => true)) out.remind = true;

  // ---- repeat --------------------------------------------------------------------------
  let date: Date | undefined;
  const setRepeat = (r: Repeat) => () => {
    out.repeat = r;
    return true;
  };
  let repeatLabel: string | undefined;
  if (!take(/\b(?:every\s+weekday|weekdays)\b/i, setRepeat('weekdays'))) {
    const everyWd = take(new RegExp(`\\b(?:on\\s+)?every\\s+${WD_RE}s?\\b`, 'i'), (m) => {
      const idx = wdIndex(m[1]);
      out.repeat = 'weekly';
      date = nextWeekday(today, idx);
      repeatLabel = `Every ${WD_FULL[idx][0].toUpperCase()}${WD_FULL[idx].slice(1)}`;
      return true;
    });
    if (!everyWd) {
      take(/\b(?:every\s+day|daily)\b/i, setRepeat('daily')) ||
        take(/\b(?:every\s+week|weekly)\b/i, setRepeat('weekly')) ||
        take(/\b(?:every\s+month|monthly)\b/i, setRepeat('monthly')) ||
        take(/\b(?:every\s+year|yearly|annually)\b/i, setRepeat('yearly'));
    }
  }

  // ---- date (first rule that matches wins) ------------------------------------------------
  let tonight = false;
  const dateRules: [RegExp, (m: RegExpExecArray) => Date | undefined][] = [
    // ISO 2027-01-05
    [new RegExp(`\\b${LEAD}(\\d{4})-(\\d{2})-(\\d{2})\\b`, 'i'), (m) => {
      const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
      return isValid(y, mo, d) ? new Date(y, mo, d) : undefined;
    }],
    // numeric day/month(/year)
    [new RegExp(`(?<![\\w/:.-])${LEAD}(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\d/])`, 'i'), (m) =>
      monthDay(today, Number(m[2]) - 1, Number(m[1]), m[3])],
    // 24 dec, 24th of december 2027
    [new RegExp(`(?<![\\w:/.'’])${LEAD}(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+${MONTH_RE}\\b(?:,?\\s+(\\d{4})\\b)?`, 'i'), (m) =>
      monthDay(today, monthIndex(m[2]), Number(m[1]), m[3])],
    // dec 24, december 24th, 2027
    [new RegExp(`\\b${LEAD}${MONTH_RE}\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?:[:.]\\d|am\\b|pm\\b))(?:,?\\s+(\\d{4})\\b)?`, 'i'), (m) =>
      monthDay(today, monthIndex(m[1]), Number(m[2]), m[3])],
    [new RegExp(`\\b${LEAD}(?:the\\s+)?day\\s+after\\s+(?:tomorrow|tmrw|tmr)\\b`, 'i'), () => addDays(today, 2)],
    [/\btonight\b/i, () => { tonight = true; return today; }],
    [new RegExp(`\\b${LEAD}today\\b`, 'i'), () => today],
    [new RegExp(`\\b${LEAD}(?:tomorrow|tmrw|tmr)\\b`, 'i'), () => addDays(today, 1)],
    [new RegExp(`\\b${LEAD}(?:(?:on|at)\\s+)?(?:this|the)\\s+weekend\\b`, 'i'), () =>
      dowIndex(today) >= 5 ? today : nextWeekday(today, 5)],
    [new RegExp(`\\b${LEAD}next\\s+week\\b`, 'i'), () => addDays(startOfWeek(today), 7)],
    [/\bin\s+(\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten)\s+(days?|weeks?)\b/i, (m) => {
      const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUM_WORDS[m[1].toLowerCase()];
      return addDays(today, n * (m[2].toLowerCase().startsWith('w') ? 7 : 1));
    }],
    // next friday → Friday of next calendar week
    [new RegExp(`\\b${LEAD}next\\s+${WD_RE}\\b`, 'i'), (m) => addDays(startOfWeek(today), 7 + wdIndex(m[1]))],
    // the 18th
    [new RegExp(`(?<![\\w:/.'’])${LEAD}(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)\\b`, 'i'), (m) => {
      const d = Number(m[1]);
      return d >= 1 && d <= 31 ? nextDayOfMonth(today, d) : undefined;
    }],
    // plain weekday
    [new RegExp(`(?<!['’])\\b((?:on|by|for|due|this)\\s+)?${WD_RE}\\b`, 'i'), (m) => {
      const word = m[2].toLowerCase();
      if (!m[1] && (word === 'sun' || word === 'sat' || word === 'wed')) {
        const after = s.slice(m.index + m[0].length);
        if (!/^\s*($|at\b|@|\d)/i.test(after)) return undefined;
      }
      return nextWeekday(today, wdIndex(word));
    }],
  ];
  if (!date) {
    for (const [re, fn] of dateRules) {
      const hit = { d: undefined as Date | undefined };
      if (take(re, (m) => (hit.d = fn(m)) !== undefined)) {
        date = hit.d;
        break;
      }
    }
  }

  // ---- time ----------------------------------------------------------------------------
  let hour: number | undefined;
  let minute = 0;
  let ambiguous = false; // no am/pm given
  const AT = '(?:(?:at|@|by)\\s*)?';
  take(new RegExp(`(?<![\\w:/.])${AT}(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)(?!\\w)`, 'i'), (m) => {
    let h = Number(m[1]);
    const mi = m[2] ? Number(m[2]) : 0;
    if (h < 1 || h > 12 || mi > 59) return false;
    const pm = m[3].toLowerCase().startsWith('p');
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
    hour = h;
    minute = mi;
    return true;
  }) ||
    take(new RegExp(`(?<![\\w:/.-])${AT}(\\d{1,2})[:.](\\d{2})(?![\\w:/.])`, 'i'), (m) => {
      const h = Number(m[1]);
      const mi = Number(m[2]);
      if (h > 23 || mi > 59) return false;
      hour = h;
      minute = mi;
      ambiguous = h < 12 && !m[1].startsWith('0');
      return true;
    }) ||
    take(/(?<![\w:/.])(?:at|@)\s*(\d{1,2})\b(?!\s*(?:[:/.]\d|st\b|nd\b|rd\b|th\b|%|days?\b|weeks?\b))/i, (m) => {
      const h = Number(m[1]);
      if (h > 23) return false;
      hour = h;
      minute = 0;
      ambiguous = h < 12;
      return true;
    });
  if (hour !== undefined && ambiguous && hour >= 1 && hour <= 6) hour += 12;
  if (hour === undefined) {
    take(/\b(?:at\s+)?(noon|midday|midnight)\b/i, (m) => {
      hour = m[1].toLowerCase() === 'midnight' ? 0 : 12;
      return true;
    });
  }
  // period words: set a default time, or push an ambiguous bare hour into pm
  let period: 'morning' | 'afternoon' | 'evening' | undefined;
  take(/\b(?:(?:in\s+the|this|on|at)\s+)?(morning|afternoon|evening)\b/i, (m) => {
    period = m[1].toLowerCase() as typeof period;
    return true;
  });
  const lateish = period === 'afternoon' || period === 'evening' || tonight;
  if (hour !== undefined) {
    if (ambiguous && lateish && hour < 12) hour += 12;
  } else if (period) {
    hour = period === 'morning' ? 9 : period === 'afternoon' ? 15 : 19;
  } else if (tonight) {
    hour = 20;
  }
  if (hour !== undefined) out.time = `${pad(hour)}:${pad(minute)}`;

  // ---- defaults ------------------------------------------------------------------------
  if (out.repeat && !date) {
    date = out.repeat === 'weekdays' && dowIndex(today) >= 5 ? nextWeekday(today, 0) : today;
  }
  if (date) out.date = dateKey(date);

  // ---- text ----------------------------------------------------------------------------
  let text = s.replace(/\s+/g, ' ').trim();
  for (let prev = ''; prev !== text; ) {
    prev = text;
    text = text
      .replace(/\s+([,;:.!?])/g, '$1')
      .replace(/([,;:])(?=[,;:.!?])/g, '')
      .replace(/(?:^|\s)(?:at|on|by|for|due|@)$/i, '')
      .replace(/^(?:at|on|by|@)(?:\s|$)/i, '')
      .replace(/[\s,;:\-–—/@&+]+$/, '')
      .replace(/^[\s,;:\-–—/@&+.!?]+/, '')
      .trim();
  }
  if (!text && /\w/.test(input.replace(colorRaw ?? '', ''))) {
    text = (colorRaw ? input.replace(colorRaw, ' ') : input).replace(/\s+/g, ' ').trim();
  }
  out.text = text;

  // ---- chips ---------------------------------------------------------------------------
  if (out.date) {
    const label = shortDate(out.date);
    const y = parseKey(out.date).getFullYear();
    out.tokens.push({ kind: 'date', label: y === today.getFullYear() ? label : `${label} ${y}` });
  }
  if (out.time) out.tokens.push({ kind: 'time', label: out.time });
  if (out.repeat) out.tokens.push({ kind: 'repeat', label: repeatLabel ?? REPEAT_LABEL[out.repeat] });
  if (out.color) out.tokens.push({ kind: 'color', label: `#${out.color}` });
  if (out.remind) out.tokens.push({ kind: 'remind', label: 'Remind me' });
  return out;
}
