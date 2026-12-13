/**
 * Minimal assert-based tests for lib/parse.ts.
 * Run: npx tsx lib/parse.test.ts
 */
import { parseQuick, type Parsed } from './parse';

// Fixed clock: Sunday 13 Dec 2026, 10:00 local.
const SUN = new Date(2026, 11, 13, 10, 0);
// A mid-week clock for the "next <weekday>" rule: Wednesday 16 Dec 2026.
const WED = new Date(2026, 11, 16, 10, 0);
// A Saturday for weekend / weekday-repeat rules.
const SAT = new Date(2026, 11, 19, 10, 0);

type Expect = Partial<Omit<Parsed, 'tokens'>> & { tokens?: Parsed['tokens'] };
const FIELDS = ['text', 'date', 'time', 'repeat', 'color', 'remind'] as const;

let pass = 0;
const failures: string[] = [];

function t(input: string, exp: Expect, now: Date = SUN) {
  const got = parseQuick(input, now);
  const errs: string[] = [];
  for (const f of FIELDS) {
    // Every field not listed in the expectation must be absent.
    if (got[f] !== exp[f]) errs.push(`${f}: expected ${JSON.stringify(exp[f])}, got ${JSON.stringify(got[f])}`);
  }
  if (exp.tokens && JSON.stringify(got.tokens) !== JSON.stringify(exp.tokens)) {
    errs.push(`tokens: expected ${JSON.stringify(exp.tokens)}, got ${JSON.stringify(got.tokens)}`);
  }
  if (errs.length) failures.push(`✗ "${input}"\n    ${errs.join('\n    ')}`);
  else pass++;
}

// ---- the brief's tricky cases -----------------------------------------------------------
t('Call mum tomorrow 5pm', { text: 'Call mum', date: '2026-12-14', time: '17:00' });
t('Dentist fri at 3', { text: 'Dentist', date: '2026-12-18', time: '15:00' });
t('Pay rent every month on the 1st #orange', { text: 'Pay rent', date: '2027-01-01', repeat: 'monthly', color: 'orange' });
t('Standup every weekday 9:30', { text: 'Standup', date: '2026-12-14', time: '09:30', repeat: 'weekdays' });
t('Read 20 pages', { text: 'Read 20 pages' });
t('March 3 dentist', { text: 'dentist', date: '2027-03-03' });
t('may the force', { text: 'may the force' });
t('Lunch with May on 24/12', { text: 'Lunch with May', date: '2026-12-24' });
t('Gym every monday 7am remind me', { text: 'Gym', date: '2026-12-14', time: '07:00', repeat: 'weekly', remind: true });
t('Book flights next week', { text: 'Book flights', date: '2026-12-14' });
t('Birthday 24 december yearly', { text: 'Birthday', date: '2026-12-24', repeat: 'yearly' });

// ---- dates ------------------------------------------------------------------------------
t('Water plants today', { text: 'Water plants', date: '2026-12-13' });
t('Movie tonight', { text: 'Movie', date: '2026-12-13', time: '20:00' });
t('Movie tonight at 9', { text: 'Movie', date: '2026-12-13', time: '21:00' });
t('Bins tmrw', { text: 'Bins', date: '2026-12-14' });
t('Bins tmr', { text: 'Bins', date: '2026-12-14' });
t('Party the day after tomorrow', { text: 'Party', date: '2026-12-15' });
t('Call bank on Tuesday', { text: 'Call bank', date: '2026-12-15' });
t('Gym thurs', { text: 'Gym', date: '2026-12-17' });
t('Church sun', { text: 'Church', date: '2026-12-13' }); // today's weekday → today
t('Sit in the sun for a bit', { text: 'Sit in the sun for a bit' }); // "sun" mid-sentence is not a date
t('Monday meeting notes', { text: 'meeting notes', date: '2026-12-14' });
t('Monday meeting notes on 24/12', { text: 'Monday meeting notes', date: '2026-12-24' });
t('Clean garage this weekend', { text: 'Clean garage', date: '2026-12-13' }); // Sunday → today
t('Clean garage this weekend', { text: 'Clean garage', date: '2026-12-19' }, WED);
t('Haircut in 3 days', { text: 'Haircut', date: '2026-12-16' });
t('Review in 2 weeks', { text: 'Review', date: '2026-12-27' });
t('Review in a week', { text: 'Review', date: '2026-12-20' });
t('Invoice due on the 18th', { text: 'Invoice', date: '2026-12-18' });
t('Invoice the 5th', { text: 'Invoice', date: '2027-01-05' }); // 5th passed → next month
t('Renew 13th', { text: 'Renew', date: '2026-12-13' }); // today counts
t('Xmas dinner dec 24', { text: 'Xmas dinner', date: '2026-12-24' });
t('Party 24 dec', { text: 'Party', date: '2026-12-24' });
t('Party december 24th', { text: 'Party', date: '2026-12-24' });
t('Wedding 24 december 2027', { text: 'Wedding', date: '2027-12-24' });
t('Exam 10 dec', { text: 'Exam', date: '2027-12-10' }); // passed → next year
t('Trip 24/12/2027', { text: 'Trip', date: '2027-12-24' });
t('Trip 5/1', { text: 'Trip', date: '2027-01-05' });
t('Taxes 2027-01-05', { text: 'Taxes', date: '2027-01-05' });

// ---- next <weekday> rule ------------------------------------------------------------------
t('Demo fri', { text: 'Demo', date: '2026-12-18' }, WED);
t('Demo next fri', { text: 'Demo', date: '2026-12-25' }, WED);
t('Demo next monday', { text: 'Demo', date: '2026-12-21' }, WED);
t('Demo next fri', { text: 'Demo', date: '2026-12-18' }); // Sunday: coming Fri is already next week
t('Demo wed', { text: 'Demo', date: '2026-12-16' }, WED); // today

// ---- times ------------------------------------------------------------------------------
t('Call 5 pm', { text: 'Call', time: '17:00' });
t('Call at 5:30pm', { text: 'Call', time: '17:30' });
t('Call 17:00', { text: 'Call', time: '17:00' });
t('Call at 9', { text: 'Call', time: '09:00' });
t('Call 12am', { text: 'Call', time: '00:00' });
t('Lunch at noon', { text: 'Lunch', time: '12:00' });
t('Lunch midday', { text: 'Lunch', time: '12:00' });
t('Deploy at midnight', { text: 'Deploy', time: '00:00' });
t('Run tomorrow morning', { text: 'Run', date: '2026-12-14', time: '09:00' });
t('Nap this afternoon', { text: 'Nap', time: '15:00' });
t('Dinner fri evening', { text: 'Dinner', date: '2026-12-18', time: '19:00' });
t('Dinner fri at 7 in the evening', { text: 'Dinner', date: '2026-12-18', time: '19:00' });

// ---- repeat / colour / remind ---------------------------------------------------------------
t('Meds daily 8am', { text: 'Meds', date: '2026-12-13', time: '08:00', repeat: 'daily' });
t('Floss every day', { text: 'Floss', date: '2026-12-13', repeat: 'daily' });
t('Timesheet weekly', { text: 'Timesheet', date: '2026-12-13', repeat: 'weekly' });
t('Backup annually', { text: 'Backup', date: '2026-12-13', repeat: 'yearly' });
t('Standup weekdays', { text: 'Standup', date: '2026-12-21', repeat: 'weekdays' }, SAT);
t('Idea #pink', { text: 'Idea', color: 'pink' });
t('Call dad!', { text: 'Call dad', remind: true });
t('Call dad !remind tomorrow', { text: 'Call dad', date: '2026-12-14', remind: true });

// ---- fallback + tokens --------------------------------------------------------------------
t('tomorrow #green', { text: 'tomorrow', date: '2026-12-14', color: 'green' });
t('Dentist fri at 3 #blue', {
  text: 'Dentist', date: '2026-12-18', time: '15:00', color: 'blue',
  tokens: [
    { kind: 'date', label: 'Fri 18 Dec' },
    { kind: 'time', label: '15:00' },
    { kind: 'color', label: '#blue' },
  ],
});
t('Gym every monday remind me', {
  text: 'Gym', date: '2026-12-14', repeat: 'weekly', remind: true,
  tokens: [
    { kind: 'date', label: 'Mon 14 Dec' },
    { kind: 'repeat', label: 'Every Monday' },
    { kind: 'remind', label: 'Remind me' },
  ],
});
t('Taxes 2027-01-05', { text: 'Taxes', date: '2027-01-05', tokens: [{ kind: 'date', label: 'Tue 5 Jan 2027' }] });

for (const f of failures) console.log(f);
console.log(`\n${pass} passed, ${failures.length} failed (${pass + failures.length} total)`);
if (failures.length) process.exit(1);
