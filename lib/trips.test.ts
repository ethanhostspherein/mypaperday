/**
 * Minimal assert-based tests for lib/trips.ts (the pure helpers, not the store).
 * Run: npx tsx lib/trips.test.ts
 */
import assert from 'node:assert/strict';
import {
  TEMPLATES, addDay, bandSegments, checkTrip, cleanTrips, dayOfTrip, daysUntil, insertByTime, mergeTemplate, moveItem, nextTrip,
  TRIPS, deleteTrip, packKey, packingProgress, pickPlace, relinkTripSpends, shiftPlan, unlinkTripSpends, weatherQuery, sortedBookings, splitTrips, tripDays, tripLength, tripMoney, tripSpends, tripSpent, tripStatus, tripsOn,
  type Booking, type PackItem, type Trip,
} from './trips';
import { MONEY, type Spend } from './money';

let pass = 0;
const failures: string[] = [];
function test(name: string, f: () => void) {
  try { f(); pass++; } catch (e) { failures.push(`✗ ${name}\n    ${(e as Error).message.split('\n').join('\n    ')}`); }
}

const trip = (id: string, start: string, end: string, more: Partial<Trip> = {}): Trip =>
  ({ id, name: id, place: id, start, end, plan: {}, packing: [], bookings: [], ...more });
const counter = () => { let n = 0; return () => `n${++n}`; };

// ---- days ---------------------------------------------------------------------------------
test('addDay crosses months, years and leap days', () => {
  assert.equal(addDay('2026-01-31', 1), '2026-02-01');
  assert.equal(addDay('2026-12-31', 1), '2027-01-01');
  assert.equal(addDay('2028-02-28', 1), '2028-02-29');
  assert.equal(addDay('2026-03-01', -1), '2026-02-28');
});
test('tripDays lists every day, first to last', () => {
  assert.deepEqual(tripDays({ start: '2026-12-30', end: '2027-01-02' }), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.deepEqual(tripDays({ start: '2026-05-05', end: '2026-05-05' }), ['2026-05-05']);
  assert.deepEqual(tripDays({ start: '2026-05-05', end: '2026-05-01' }), []);
  assert.equal(tripDays({ start: '2026-01-01', end: '2026-12-31' }).length, 60, 'capped');
  assert.equal(tripLength({ start: '2026-01-10', end: '2026-01-14' }), 5);
});
test('status: upcoming, now (both ends included), past', () => {
  const t = { start: '2026-01-10', end: '2026-01-14' };
  assert.equal(tripStatus(t, '2026-01-09'), 'upcoming');
  assert.equal(tripStatus(t, '2026-01-10'), 'now');
  assert.equal(tripStatus(t, '2026-01-14'), 'now');
  assert.equal(tripStatus(t, '2026-01-15'), 'past');
});
test('daysUntil and dayOfTrip', () => {
  const t = { start: '2026-01-10', end: '2026-01-14' };
  assert.equal(daysUntil(t, '2025-12-29'), 12);
  assert.equal(daysUntil(t, '2026-01-10'), 0);
  assert.equal(daysUntil(t, '2026-01-12'), -2);
  assert.equal(dayOfTrip(t, '2026-01-11'), 2);
  assert.equal(dayOfTrip(t, '2026-01-14'), 5);
  assert.equal(dayOfTrip(t, '2026-01-09'), null);
  assert.equal(dayOfTrip(t, '2026-01-15'), null);
});
test('splitTrips and nextTrip: on now first, then soonest; past latest first', () => {
  const a = trip('goa', '2027-01-10', '2027-01-14'), b = trip('ooty', '2026-12-20', '2026-12-24'),
    c = trip('pune', '2026-12-10', '2026-12-16'), d = trip('agra', '2026-11-01', '2026-11-03');
  const s = splitTrips([a, b, c, d], '2026-12-15');
  assert.deepEqual(s.ahead.map(t => t.id), ['pune', 'ooty', 'goa']);
  assert.deepEqual(s.past.map(t => t.id), ['agra']);
  assert.equal(nextTrip([a, b, c, d], '2026-12-15')?.id, 'pune');
  assert.equal(nextTrip([a, b, d], '2026-12-15')?.id, 'ooty');
  assert.equal(nextTrip([d], '2026-12-15'), null);
  assert.equal(nextTrip([], '2026-12-15'), null);
  assert.deepEqual(tripsOn([a, b, c], '2026-12-16').map(t => t.id), ['pune']);
});
test('checkTrip: place, dates, order, length', () => {
  assert.equal(checkTrip('Goa', '2026-01-10', '2026-01-14'), null);
  assert.equal(checkTrip('Goa', '2026-01-10', '2026-01-10'), null);
  assert.equal(checkTrip('  ', '2026-01-10', '2026-01-14'), 'place');
  assert.equal(checkTrip('Goa', '', '2026-01-14'), 'dates');
  assert.equal(checkTrip('Goa', '2026-01-14', '2026-01-10'), 'order');
  assert.equal(checkTrip('Goa', '2026-01-01', '2026-06-01'), 'long');
});

// ---- the calendar band --------------------------------------------------------------------
test('bandSegments: columns, ends and lanes across a week row', () => {
  const row = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null];
  const goa = trip('goa', '2026-12-30', '2027-01-03');
  const ooty = trip('ooty', '2026-12-20', '2026-12-29');
  const pune = trip('pune', '2026-12-29', '2026-12-30');
  const segs = bandSegments([goa, ooty, pune], row);
  const by = Object.fromEntries(segs.map(s => [s.trip.id, s]));
  assert.deepEqual([by.ooty.from, by.ooty.to, by.ooty.first, by.ooty.last, by.ooty.lane], [0, 1, false, true, 0]);
  assert.deepEqual([by.pune.from, by.pune.to, by.pune.first, by.pune.last, by.pune.lane], [1, 2, true, true, 1]);
  assert.deepEqual([by.goa.from, by.goa.to, by.goa.first, by.goa.last, by.goa.lane], [2, 3, true, false, 0]);
  assert.equal(bandSegments([trip('x', '2027-02-01', '2027-02-02')], row).length, 0);
});

// ---- packing ------------------------------------------------------------------------------
test('packing progress', () => {
  const packing: PackItem[] = [{ id: '1', text: 'a', done: true }, { id: '2', text: 'b', done: false }];
  assert.deepEqual(packingProgress({ packing }), { done: 1, total: 2, frac: 0.5, all: false });
  assert.deepEqual(packingProgress({ packing: [] }), { done: 0, total: 0, frac: 0, all: false });
  assert.equal(packingProgress({ packing: packing.map(p => ({ ...p, done: true })) }).all, true);
});
test('templates merge without doubles, keeping ticks and order', () => {
  const id = counter();
  const start: PackItem[] = [{ id: 'x', text: 'Phone  charger', done: true }];
  const one = mergeTemplate(start, TEMPLATES.beach, id);
  assert.equal(one[0], start[0], 'existing item kept as it was');
  assert.equal(one.filter(p => packKey(p.text) === 'phone charger').length, 1);
  assert.equal(one.length, TEMPLATES.beach.length, 'beach has a charger, already there');
  const two = mergeTemplate(one, TEMPLATES.hills, id);
  const keys = two.map(p => packKey(p.text));
  assert.equal(new Set(keys).size, keys.length, 'no doubles after a second template');
  assert.ok(keys.includes('sunscreen') && keys.filter(k => k === 'sunscreen').length === 1, 'shared item once');
  assert.deepEqual(mergeTemplate(two, TEMPLATES.hills, id), two, 'adding the same template again changes nothing');
  assert.equal(mergeTemplate([], ['  Towel ', 'towel', '', 'TOWEL'], id).length, 1);
  assert.ok(two.slice(one.length).every(p => !p.done), 'new items start unticked');
});
test('every template is itself free of doubles', () => {
  for (const [k, list] of Object.entries(TEMPLATES)) assert.equal(new Set(list.map(packKey)).size, list.length, k);
});

// ---- money --------------------------------------------------------------------------------
test('trip spends and budget', () => {
  const sp = (id: string, amt: number, trip?: string, day = '2027-01-10', at = 1): Spend => ({ id, day, amt, cat: 'Travel', at, ...(trip ? { trip } : {}) });
  const spends = [sp('1', 150000, 'goa'), sp('2', 50000), sp('3', 25050, 'goa', '2027-01-12'), sp('4', 9900, 'ooty')];
  assert.equal(tripSpent(spends, 'goa'), 175050);
  assert.equal(tripSpent(spends, 'none'), 0);
  assert.deepEqual(tripSpends(spends, 'goa').map(s => s.id), ['3', '1']);
  assert.equal(tripMoney({ id: 'goa' }, spends).state, 'none');
  assert.equal(tripMoney({ id: 'goa', budget: 1_000_000 }, spends).state, 'ok');
  assert.equal(tripMoney({ id: 'goa', budget: 200_000 }, spends).state, 'near');
  const over = tripMoney({ id: 'goa', budget: 100_000 }, spends);
  assert.equal(over.state, 'over');
  assert.equal(over.left, -75050);
});

// ---- plan ---------------------------------------------------------------------------------
test('moveItem', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  const same = ['a', 'b'];
  assert.equal(moveItem(same, 0, 5), same);
  assert.equal(moveItem(same, -1, 0), same);
});
test('insertByTime keeps a day in time order', () => {
  const items = [{ id: '1', text: 'breakfast', time: '08:00' }, { id: '2', text: 'beach', time: '11:00' }, { id: '3', text: 'souvenirs' }];
  assert.deepEqual(insertByTime(items, { id: '4', text: 'fort', time: '09:30' }).map(i => i.id), ['1', '4', '2', '3']);
  assert.deepEqual(insertByTime(items, { id: '5', text: 'dinner', time: '20:00' }).map(i => i.id), ['1', '2', '3', '5']);
  assert.deepEqual(insertByTime(items, { id: '6', text: 'swim' }).map(i => i.id), ['1', '2', '3', '6']);
});
test('shiftPlan moves every day with the trip', () => {
  const plan = { '2026-12-30': [{ id: 'a', text: 'x' }], '2027-01-01': [{ id: 'b', text: 'y' }] };
  assert.deepEqual(Object.keys(shiftPlan(plan, 3)), ['2027-01-02', '2027-01-04']);
  assert.equal(shiftPlan(plan, 0), plan);
  assert.equal(shiftPlan(plan, -2)['2026-12-28'][0].id, 'a');
});
test('bookings sort by time, untimed last', () => {
  const b = (id: string, when?: string): Booking => ({ id, kind: 'train', title: id, ...(when ? { when } : {}) });
  assert.deepEqual(sortedBookings([b('a'), b('b', '2027-01-10T18:00'), b('c', '2027-01-10T06:30'), b('d')]).map(x => x.id), ['c', 'b', 'a', 'd']);
});

// ---- weather place ------------------------------------------------------------------------
test('weatherQuery turns regions into a town, leaves towns alone', () => {
  assert.equal(weatherQuery('Goa'), 'Panjim');
  assert.equal(weatherQuery('  north  GOA '), 'Mapusa');
  assert.equal(weatherQuery('Ladakh'), 'Leh');
  assert.equal(weatherQuery('Manali'), 'Manali');
});
test('pickPlace prefers India, then the same name', () => {
  const list = [{ name: 'Genoa', country: 'IT' }, { name: 'Panaji', country: 'IN' }, { name: 'Goa', country: 'PH' }];
  assert.equal(pickPlace(list, 'Panaji')?.name, 'Panaji');
  assert.equal(pickPlace([{ name: 'Ooty', country: 'US' }, { name: 'Udhagamandalam', country: 'IN' }], 'Ooty')?.name, 'Udhagamandalam');
  assert.equal(pickPlace([{ name: 'Paris', country: 'US' }, { name: 'Paris', country: 'FR' }, { name: 'Parisot', country: 'FR' }], 'Paris, France')?.country, 'US');
  assert.equal(pickPlace([{ name: 'Lyon', country: 'FR' }], 'Lyon')?.name, 'Lyon');
  assert.equal(pickPlace([], 'x'), undefined);
});

// ---- cleaning -----------------------------------------------------------------------------
test('clean: keeps good trips and every field, mends the rest', () => {
  const raw = {
    trips: [
      { id: 'goa', name: 'Goa', place: 'Goa', start: '2027-01-10', end: '2027-01-14', budget: 2_000_000, notes: 'hi',
        plan: { '2027-01-10': [{ id: 'p', text: 'Beach', time: '10:00', done: true }, { text: '' }], nope: [{ text: 'x' }] },
        packing: [{ id: 'k', text: 'Towel', done: 1 }, null], bookings: [{ id: 'b', kind: 'rocket', title: 'Konkan Kanya', ref: '4521873190' }] },
      { place: 'Ooty', start: '2027-02-05', end: '2027-02-01' },
      { place: 'bad', start: 'soon', end: '2027-02-01' },
      null,
    ],
  };
  const c = cleanTrips(raw as never);
  assert.equal(c.trips.length, 2);
  const [goa, ooty] = c.trips;
  assert.equal(goa.budget, 2_000_000);
  assert.equal(goa.notes, 'hi');
  assert.deepEqual(Object.keys(goa.plan), ['2027-01-10']);
  assert.deepEqual(goa.plan['2027-01-10'], [{ id: 'p', text: 'Beach', time: '10:00', done: true }]);
  assert.deepEqual(goa.packing, [{ id: 'k', text: 'Towel', done: true }]);
  assert.equal(goa.bookings[0].kind, 'other');
  assert.equal(goa.bookings[0].ref, '4521873190');
  assert.equal(ooty.name, 'Ooty');
  assert.deepEqual([ooty.start, ooty.end], ['2027-02-01', '2027-02-05'], 'swapped dates put right');
  assert.ok(ooty.id, 'an id is given');
  assert.deepEqual(cleanTrips(null), { trips: [] });
  assert.deepEqual(cleanTrips({ trips: 'x' } as never).trips, []);
});
test('clean: the saved shape is exactly the shared one', () => {
  const t = trip('goa', '2027-01-10', '2027-01-12', { budget: 500000 });
  const c = cleanTrips(JSON.parse(JSON.stringify({ trips: [t] })));
  assert.deepEqual(Object.keys(c.trips[0]).sort(), ['bookings', 'budget', 'end', 'id', 'name', 'packing', 'place', 'plan', 'start']);
});

// ---- deleting a trip ------------------------------------------------------------------------
test('unlink/relink: only that trip\'s spends lose and regain the tag', () => {
  const spends: Spend[] = [
    { id: 'a', day: '2027-01-10', amt: 100, cat: 'Food', at: 1, trip: 'goa' },
    { id: 'b', day: '2027-01-10', amt: 200, cat: 'Food', at: 2 },
    { id: 'c', day: '2027-01-11', amt: 300, cat: 'Travel', at: 3, trip: 'ooty' },
  ];
  const r = unlinkTripSpends(spends, 'goa');
  assert.deepEqual(r.ids, ['a']);
  assert.equal('trip' in r.spends[0], false, 'the tag is gone, not set to undefined');
  assert.equal(r.spends[2].trip, 'ooty', 'another trip keeps its spends');
  assert.equal(unlinkTripSpends(spends, 'none').spends, spends, 'nothing to change: the same list');
  assert.deepEqual(relinkTripSpends(r.spends, r.ids, 'goa'), spends);
});
test('deleteTrip clears the trip on its spends, and Undo puts back both', () => {
  TRIPS.set({ trips: [trip('goa', '2027-01-10', '2027-01-12'), trip('ooty', '2027-02-01', '2027-02-03')] });
  MONEY.set({ cats: ['Food'], spends: [
    { id: 'a', day: '2027-01-10', amt: 100, cat: 'Food', at: 1, trip: 'goa' },
    { id: 'b', day: '2027-01-11', amt: 200, cat: 'Food', at: 2, trip: 'ooty' },
    { id: 'c', day: '2027-01-11', amt: 300, cat: 'Food', at: 3 },
  ], bills: [], goals: [] });
  const undo = deleteTrip('goa');
  assert.ok(undo);
  assert.deepEqual(TRIPS.get().trips.map(t => t.id), ['ooty']);
  assert.deepEqual(MONEY.get().spends.map(s => [s.id, s.trip]), [['a', undefined], ['b', 'ooty'], ['c', undefined]]);
  assert.equal(MONEY.get().spends.length, 3, 'the spends themselves stay in Money');
  undo!();
  assert.deepEqual(TRIPS.get().trips.map(t => t.id), ['goa', 'ooty'], 'the trip is back where it was');
  assert.deepEqual(MONEY.get().spends.map(s => [s.id, s.trip]), [['a', 'goa'], ['b', 'ooty'], ['c', undefined]]);
  assert.equal(deleteTrip('nope'), null);
});

if (failures.length) {
  console.error(failures.join('\n'));
  console.error(`\n${failures.length} failed, ${pass} passed`);
  process.exit(1);
}
console.log(`trips: ${pass} passed`);
