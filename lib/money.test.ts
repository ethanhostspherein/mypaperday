/**
 * Minimal assert-based tests for lib/money.ts (the pure helpers, not the store).
 * Run: npx tsx lib/money.test.ts
 */
import assert from 'node:assert/strict';
import {
  billsDue, byCategory, byDay, clean, compareMonths, dayTotal, dueDateIn, formatRupees, goalProgress, groupIN, leftThisMonth, monthTotal,
  mergeBill, nextDue, parseRupees, shiftMonth, tagBill, zeroOrLess, type Bill, type Spend,
} from './money';
import { isSubscription, monthlyTotal } from './tools';

let pass = 0;
const failures: string[] = [];
function test(name: string, f: () => void) {
  try { f(); pass++; } catch (e) { failures.push(`✗ ${name}\n    ${(e as Error).message.split('\n').join('\n    ')}`); }
}

// ---- parsing ------------------------------------------------------------------------------
test('parse: plain and grouped amounts', () => {
  assert.equal(parseRupees('1,250.50'), 125050);
  assert.equal(parseRupees('1250.5'), 125050);
  assert.equal(parseRupees('99'), 9900);
  assert.equal(parseRupees('₹ 99'), 9900);
  assert.equal(parseRupees('₹1,00,000'), 10_000_000);
  assert.equal(parseRupees('Rs. 1,00,000'), 10_000_000);
  assert.equal(parseRupees('rs 45'), 4500);
  assert.equal(parseRupees('  12.05 '), 1205);
  assert.equal(parseRupees('.5'), 50);
  // zero and below get their own message
  assert.equal(zeroOrLess('0'), true);
  assert.equal(zeroOrLess('₹ 0.00'), true);
  assert.equal(zeroOrLess('-50'), true);
  assert.equal(zeroOrLess('−1,000'), true);
  assert.equal(zeroOrLess('50'), false);
  assert.equal(zeroOrLess('abc'), false);
  assert.equal(zeroOrLess(''), false);
  assert.equal(parseRupees('7.'), 700);
  assert.equal(parseRupees('1 250'), 125000);
});
test('parse: rejects negatives and nonsense', () => {
  for (const bad of ['', '   ', '-5', '−5', '0', '0.00', '1.234', 'abc', '12a', '1..2', '1,,0', ',100', '100,', '1.2.3', '₹', 'NaN', 'Infinity', '1e5', '999999999999'])
    assert.equal(parseRupees(bad), null, `"${bad}" should be rejected`);
});
test('format: en-IN grouping, no paise when whole', () => {
  assert.equal(groupIN(1234567), '12,34,567');
  assert.equal(groupIN(100000), '1,00,000');
  assert.equal(groupIN(999), '999');
  assert.equal(formatRupees(125050), '₹1,250.50');
  assert.equal(formatRupees(120000), '₹1,200');
  assert.equal(formatRupees(10_000_000), '₹1,00,000');
  assert.equal(formatRupees(5), '₹0.05');
  assert.equal(formatRupees(0), '₹0');
  assert.equal(formatRupees(-42000), '−₹420');
  assert.equal(formatRupees(4200, { sign: true }), '+₹42');
});
test('parse ↔ format round trip', () => {
  for (const p of [1, 99, 100, 125050, 10_000_000, 123_456_789]) assert.equal(parseRupees(formatRupees(p)), p);
});

// ---- totals -------------------------------------------------------------------------------
const S = (day: string, amt: number, cat = 'Food', at = 0): Spend => ({ id: `${day}-${amt}-${cat}`, day, amt, cat, at });
const spends = [
  S('2026-11-30', 50000, 'Bills'),
  S('2026-12-01', 25000, 'Food', 1), S('2026-12-01', 120000, 'Groceries', 2),
  S('2026-12-15', 4550, 'Food', 3), S('2026-12-15', 30000, 'Travel', 4),
  S('2026-12-31', 1, 'Fun', 5),
  S('2027-01-01', 99900, 'Food'),
];
test('month totals stay within their month', () => {
  assert.equal(monthTotal(spends, '2026-12'), 25000 + 120000 + 4550 + 30000 + 1);
  assert.equal(monthTotal(spends, '2026-11'), 50000);
  assert.equal(monthTotal(spends, '2027-01'), 99900);
  assert.equal(monthTotal(spends, '2026-10'), 0);
  assert.equal(dayTotal(spends, '2026-12-15'), 34550);
});
test('paise sums have no floating-point drift', () => {
  const tiny = Array.from({ length: 1000 }, (_, i) => S('2026-12-02', 10, 'Food', i)); // 1000 × ₹0.10
  assert.equal(monthTotal(tiny, '2026-12'), 10000);
  assert.equal(formatRupees(monthTotal(tiny, '2026-12')), '₹100');
});
test('by category, biggest first, with shares', () => {
  const c = byCategory(spends, '2026-12');
  assert.deepEqual(c.map(x => x.cat), ['Groceries', 'Travel', 'Food', 'Fun']);
  assert.equal(c[2].amt, 29550);
  assert.ok(Math.abs(c.reduce((t, x) => t + x.share, 0) - 1) < 1e-9);
  assert.deepEqual(byCategory(spends, '2026-10'), []);
});
test('by day, newest first', () => {
  const d = byDay(spends, '2026-12');
  assert.deepEqual(d.map(x => x.day), ['2026-12-31', '2026-12-15', '2026-12-01']);
  assert.equal(d[1].total, 34550);
  assert.equal(d[2].items[0].cat, 'Groceries'); // added later → listed first
});
test('left this month: ok, amber at 80%, red when over', () => {
  const dec = spends.filter(s => s.day.startsWith('2026-12'));
  const spent = monthTotal(dec, '2026-12'); // 179551
  const ok = leftThisMonth({ budget: 1_000_000, spends: dec }, '2026-12-15');
  assert.equal(ok.state, 'ok'); assert.equal(ok.left, 1_000_000 - spent); assert.equal(ok.daysLeft, 17);
  assert.equal(leftThisMonth({ budget: 220_000, spends: dec }, '2026-12-15').state, 'near'); // 81.6%
  assert.equal(leftThisMonth({ budget: 100_000, spends: [S('2026-12-02', 80_000)] }, '2026-12-15').state, 'near'); // exactly 80%
  assert.equal(leftThisMonth({ budget: 100_000, spends: [S('2026-12-02', 100_000)] }, '2026-12-15').state, 'near'); // all used, not over
  assert.equal(leftThisMonth({ budget: 225_000, spends: dec }, '2026-12-15').state, 'ok');   // 79.8%
  const over = leftThisMonth({ budget: 100_000, spends: dec }, '2026-12-31');
  assert.equal(over.state, 'over'); assert.equal(over.left, 100_000 - spent); assert.equal(over.daysLeft, 1);
  assert.equal(leftThisMonth({ spends: dec }, '2026-12-15').state, 'none');
  assert.equal(leftThisMonth({ budget: 100, spends: [] }, '2027-02-01').daysLeft, 28);
  assert.equal(leftThisMonth({ budget: 100, spends: [] }, '2028-02-01').daysLeft, 29);
});

// ---- bills --------------------------------------------------------------------------------
const B = (p: Partial<Bill>): Bill => ({ id: p.name ?? 'b', name: 'Bill', amt: 100000, due: 1, paid: [], ...p });
test('due date falls on the last day in shorter months', () => {
  const rent = B({ name: 'Rent', due: 31 });
  assert.equal(dueDateIn(rent, '2027-02'), '2027-02-28');
  assert.equal(dueDateIn(rent, '2028-02'), '2028-02-29'); // leap year
  assert.equal(dueDateIn(rent, '2026-04'), '2026-04-30');
  assert.equal(dueDateIn(rent, '2026-12'), '2026-12-31');
  assert.equal(dueDateIn(B({ due: 30 }), '2027-02'), '2027-02-28');
  assert.equal(dueDateIn(B({ due: 29 }), '2027-02'), '2027-02-28');
  assert.equal(dueDateIn(B({ due: 29 }), '2028-02'), '2028-02-29');
  assert.equal(dueDateIn(B({ due: 15 }), '2027-02'), '2027-02-15');
});
test('next due: this month, then the next once paid, across February', () => {
  const rent = B({ name: 'Rent', due: 31 });
  assert.deepEqual(nextDue(rent, '2027-02-10'), { date: '2027-02-28', month: '2027-02', days: 18 });
  assert.deepEqual(nextDue({ ...rent, paid: ['2027-02'] }, '2027-02-10'), { date: '2027-03-31', month: '2027-03', days: 49 });
  assert.deepEqual(nextDue({ ...rent, paid: ['2027-01'] }, '2027-01-31'), { date: '2027-02-28', month: '2027-02', days: 28 });
  // unpaid and past this month's date: late
  assert.deepEqual(nextDue(B({ due: 5 }), '2026-12-15'), { date: '2026-12-05', month: '2026-12', days: -10 });
  // due today
  assert.equal(nextDue(B({ due: 15 }), '2026-12-15').days, 0);
  // year change
  assert.deepEqual(nextDue(B({ due: 3, paid: ['2026-12'] }), '2026-12-20'), { date: '2027-01-03', month: '2027-01', days: 14 });
});
test('yearly bills come round once a year', () => {
  const ins = B({ name: 'Car insurance', due: 31, every: 'year', month: 2 });
  assert.equal(dueDateIn(ins, '2027-01'), null);
  assert.equal(dueDateIn(ins, '2027-02'), '2027-02-28');
  assert.deepEqual(nextDue(ins, '2026-12-15'), { date: '2027-02-28', month: '2027-02', days: 75 });
  assert.deepEqual(nextDue({ ...ins, paid: ['2027-02'] }, '2027-02-01'), { date: '2028-02-29', month: '2028-02', days: 393 });
  // this year's month has gone by: next year
  assert.equal(nextDue(B({ due: 10, every: 'year', month: 3 }), '2026-12-15').date, '2027-03-10');
  // in its month and unpaid after the date: late
  assert.equal(nextDue(B({ due: 1, every: 'year', month: 12 }), '2026-12-15').days, -14);
});
test('bills due: the next n, soonest first', () => {
  const list = [
    B({ name: 'Phone', due: 20 }), B({ name: 'Rent', due: 31 }), B({ name: 'Electricity', due: 18 }),
    B({ name: 'Water', due: 10 }), B({ name: 'Netflix', due: 16, paid: ['2026-12'] }),
    B({ name: 'Insurance', due: 1, every: 'year', month: 1 }),
  ];
  const due = billsDue(list, '2026-12-15', 3);
  assert.deepEqual(due.map(d => d.bill.name), ['Water', 'Electricity', 'Phone']);
  assert.equal(due[0].days, -5);
  assert.equal(billsDue(list, '2026-12-15', 10).length, 6);
  assert.equal(billsDue([], '2026-12-15', 3).length, 0);
});
test('shift month across years', () => {
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(shiftMonth('2026-05', 14), '2027-07');
});

// ---- goals and stored data ---------------------------------------------------------------
test('goal progress', () => {
  const g = { id: 'g', name: 'Goa trip', target: 3_000_000, saved: 1_200_000, adds: [] };
  assert.deepEqual(goalProgress(g), { saved: 1_200_000, target: 3_000_000, left: 1_800_000, frac: 0.4, done: false });
  assert.equal(goalProgress({ ...g, saved: 3_500_000 }).frac, 1);
  assert.equal(goalProgress({ ...g, saved: 3_000_000 }).done, true);
  assert.equal(goalProgress({ ...g, target: 0 }).done, false);
});
test('clean: defaults and bad records', () => {
  const c = clean({ spends: [{ id: 'a', day: 'bad', amt: 5, cat: 'x', at: 0 }, { id: 'b', day: '2026-12-01', amt: 12.6, cat: '', at: 1 }] } as never);
  assert.equal(c.cats.length, 9);
  assert.equal(c.budget, undefined);
  assert.deepEqual(c.spends.map(s => [s.id, s.amt, s.cat]), [['b', 13, 'Other']]);
  assert.deepEqual(clean(null), { cats: c.cats, spends: [], bills: [], goals: [] });
});

test('compare months: totals and per-category change', () => {
  const sp = [S('2026-11-05', 800000, 'Food'), S('2026-11-20', 100000, 'Travel'), S('2026-12-02', 480000, 'Food'), S('2026-12-09', 100000, 'Travel'), S('2026-12-10', 50000, 'Fun')];
  const c = compareMonths(sp, '2026-12');
  assert.equal(c.prevYm, '2026-11');
  assert.deepEqual(c.total, { now: 630000, before: 900000, diff: -270000 });
  assert.deepEqual(c.cats.map(x => [x.cat, x.diff]), [['Food', -320000], ['Fun', 50000]]); // Travel unchanged, left out
  assert.equal(compareMonths(sp, '2027-01').prevYm, '2026-12');
});
test('clean keeps a spend\'s trip', () => {
  const c = clean({ spends: [{ id: 't', day: '2026-12-01', amt: 100, cat: 'Travel', at: 1, trip: 'goa-2027' }] } as never);
  assert.equal(c.spends[0].trip, 'goa-2027');
});

// ---- bills tagged as subscriptions (Tools) ---------------------------------------------------
test('editing a bill keeps its subscription tag and unknown fields', () => {
  const saved = { id: 'n', name: 'Netflix', amt: 64900, due: 5, paid: ['2026-11'], every: 'month', tag: 'subscription', phoneOnly: 7 } as Bill & { phoneOnly: number };
  const edited: Bill = { id: 'n', name: 'Netflix HD', amt: 49900, due: 6, paid: [], every: 'month' };
  const m = mergeBill(saved, edited) as Bill & { phoneOnly?: number };
  assert.equal(m.tag, 'subscription');
  assert.equal(m.phoneOnly, 7);
  assert.equal(m.name, 'Netflix HD');
  assert.deepEqual(m.paid, ['2026-11']); // paid months kept unless given
  // yearly → monthly drops the month, as before
  const y = mergeBill({ ...saved, every: 'year', month: 3 }, edited);
  assert.equal(y.month, undefined);
  assert.equal(mergeBill(saved, { ...edited, every: 'year', month: 4 }).month, 4);
});
test('tagging a bill on and off keeps the rest', () => {
  const b: Bill = { id: 'b', name: 'Gym', amt: 100000, due: 1, paid: ['2026-12'] };
  const on = tagBill(b, true);
  assert.equal(on.tag, 'subscription');
  assert.deepEqual(tagBill(on, false), b);
  assert.equal('tag' in tagBill(on, false), false);
});

test('clean keeps a bill’s subscription tag and the phone’s own fields', () => {
  const m = clean({ bills: [{ id: 'b', name: 'Netflix', amt: 64900, due: 5, paid: [], tag: 'subscription', phoneOnly: 7 } as Bill] });
  const b = m.bills[0] as Bill & { phoneOnly?: number };
  assert.equal(b.tag, 'subscription');
  assert.equal(b.phoneOnly, 7);
});
test('subscriptions: the monthly total counts only tagged bills, yearly ones as a twelfth', () => {
  const bills: Bill[] = [
    { id: 'a', name: 'Netflix', amt: 64900, due: 5, paid: [], tag: 'subscription' },
    { id: 'b', name: 'Newspaper', amt: 120000, due: 1, every: 'year', month: 4, paid: [], tag: 'subscription' },
    { id: 'c', name: 'Electricity', amt: 180000, due: 10, paid: [] },
  ];
  const subs = bills.filter(isSubscription);
  assert.deepEqual(subs.map(b => b.id), ['a', 'b']);
  assert.equal(monthlyTotal(subs), 64900 + 10000);
  assert.equal(monthlyTotal([]), 0);
});

if (failures.length) {
  console.error(failures.join('\n'));
  console.error(`\n${pass} passed, ${failures.length} failed`);
  process.exit(1);
}
console.log(`money: all ${pass} tests passed`);
