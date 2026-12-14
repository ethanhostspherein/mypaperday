/**
 * Assert-based tests for the sync merge, reminder times and .ics reading.
 * Run: npx tsx lib/sync.test.ts
 */
import assert from 'node:assert/strict';
import { mergeValues, upcomingReminders } from './sync';
import { parseIcs } from './ics';

// lists with ids join; the account wins a tie; this device's samples are left out
const merged = mergeValues(
  [{ id: 'a', text: 'local A' }, { id: 'b', text: 'local only' }, { id: 's0', text: 'sample', sample: true }],
  [{ id: 'a', text: 'remote A' }, { id: 'c', text: 'remote only' }],
) as { id: string; text: string }[];
assert.deepEqual(merged.map(n => n.id).sort(), ['a', 'b', 'c']);
assert.equal(merged.find(n => n.id === 'a')!.text, 'remote A');

// records by day join day by day, and one level down
assert.deepEqual(mergeValues({ goal: 8, glasses: { d1: 2 } }, { glasses: { d2: 3 } }), { goal: 8, glasses: { d1: 2, d2: 3 } });

// reminders: a one-off at its time, a daily series each day, ticked-off days skipped
const from = new Date(2026, 11, 14, 8, 0);
const day = (n: number) => `2026-12-${String(14 + n).padStart(2, '0')}`;
const list = upcomingReminders([
  { id: 'one', text: 'Call', date: day(1), time: '09:30', remind: true },
  { id: 'daily', text: 'Pill', date: day(0), time: '21:00', remind: true, repeat: 'daily', doneOn: [day(2)] },
  { id: 'off', text: 'No reminder', date: day(1), time: '10:00' },
], from).filter(r => r.at > from.getTime() || true);
assert.ok(list.some(r => r.id === `one@${day(1)}` && r.at === new Date(2026, 11, 15, 9, 30).getTime()));
assert.ok(!list.some(r => r.id === `daily@${day(2)}`));
assert.equal(list.filter(r => r.id.startsWith('daily@')).length >= 12, true);
assert.ok(!list.some(r => r.id.startsWith('off')));

// .ics: UTC times move to local, dates stay, old one-offs are dropped, weekly weekdays become “weekdays”
const ics = parseIcs([
  'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:20261231', 'SUMMARY:Party\\, at home', 'END:VEVENT',
  'BEGIN:VEVENT', 'DTSTART:20250101T100000Z', 'SUMMARY:Old', 'END:VEVENT',
  'BEGIN:VEVENT', 'DTSTART;TZID=Asia/Kolkata:20260105T100000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', 'SUMMARY:Stand-up', 'END:VEVENT',
].join('\r\n'), '2026-12-13');
assert.deepEqual(ics.map(e => e.title), ['Stand-up', 'Party, at home']);
assert.equal(ics[0].repeat, 'weekdays');
assert.equal(ics[1].time, '');

console.log('sync tests passed');
