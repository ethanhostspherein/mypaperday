/**
 * Minimal assert-based tests for lib/tools.ts (the pure helpers, not the stores): every rule in the
 * Tools sync contract. Run: npx tsx lib/tools.test.ts
 */
import assert from 'node:assert/strict';
import {
  addInboxItem, addList, addListItem, addMealEntry, addMemory, addPerson, addPersonDate, addProject, addWish, careDays, checklists, clearDone,
  dayOf, defaultSort, drawingList, drawingNoteText, featuredMemory, guessCat, guessMeal, guessPaise, inboxItems, inboxMealEntry, keepsakes,
  memoryList, monthlyTotal, moveListItem, nextDay, onThisDay, packPoints, peopleList, projectNameProblem, projectsFrom, putDrawing,
  removeDrawing, removeInboxItem, removeMealEntry, removeMemory, renameList, renameProject, renameProjectNotes, restoreAt, setProject,
  showKeepsake, showMemory, shownKeepsake, simplify, strokePath, toggleListItem, upcomingDates, updateInboxText, updateWish, wishes,
  wishProgress, withoutAmount, isSubscription, MAX_DRAWING_CHARS, MAX_STORE_CHARS, type NoteLike, type Stroke,
} from './tools';
import type { Bill, Goal } from './money';

let pass = 0;
const failures: string[] = [];
function test(name: string, f: () => void) {
  try { f(); pass++; } catch (e) { failures.push(`✗ ${name}\n    ${(e as Error).message.split('\n').join('\n    ')}`); }
}
const N = (p: Partial<NoteLike> & { id: string }): NoteLike => ({ text: 'x', date: '', done: false, ...p });

// ---- Inbox ------------------------------------------------------------------------------------
test('inbox: add trims, caps at 500 and ignores blank words', () => {
  let l = addInboxItem([], '  ₹450 lunch  ', 1000, 'a');
  assert.deepEqual(l, [{ id: 'a', text: '₹450 lunch', createdAt: 1000 }]);
  l = addInboxItem(l, 'x'.repeat(600), 2000, 'b');
  assert.equal((l[1] as { text: string }).text.length, 500);
  assert.equal(addInboxItem(l, '   ', 3000).length, 2);
});
test('inbox: invalid items skipped but kept; unknown fields kept', () => {
  const saved = [
    { id: 'p', text: '', createdAt: 1, hasPhoto: true, fromPhone: 'yes' }, // empty words, but a photo: fine
    { id: 'e', text: '   ', createdAt: 2 }, // empty without a photo: skipped
    { text: 'no id' }, 'junk', null,
    { id: 'ok', text: 'milk', createdAt: 3 },
  ];
  assert.deepEqual(inboxItems(saved).map(i => [i.id, i.hasPhoto]), [['p', true], ['ok', false]]);
  const added = addInboxItem(saved, 'new', 9, 'n');
  assert.equal(added.length, 7);
  assert.deepEqual(added.slice(0, 6), saved);
  const removed = removeInboxItem(added, 'ok');
  assert.equal(removed.length, 6);
  assert.ok(removed.includes('junk') && removed.includes(null));
  const edited = updateInboxText(saved, 'p', 'receipt');
  assert.deepEqual(edited[0], { id: 'p', text: 'receipt', createdAt: 1, hasPhoto: true, fromPhone: 'yes' });
  // put back where it was (Undo)
  const back = restoreAt(removed, saved[5], 5);
  assert.deepEqual(back.slice(0, 6), saved);
  assert.equal(restoreAt(back, saved[5], 0).length, back.length); // already there: unchanged
});
test('inbox: guessing amount, category and meal', () => {
  assert.equal(guessPaise('₹450 for lunch'), 45000);
  assert.equal(guessPaise('lunch 450 rs'), 45000);
  assert.equal(guessPaise('Rs. 1,250.50 groceries'), 125050);
  assert.equal(guessPaise('2 coffees 180'), 18000); // the largest bare number
  assert.equal(guessPaise('call at 10:30'), null);
  assert.equal(guessPaise('call mum'), null);
  const cats = ['Food', 'Groceries', 'Travel', 'Other'];
  assert.equal(guessCat('Swiggy dinner 320', cats), 'Food');
  assert.equal(guessCat('uber home', cats), 'Travel');
  assert.equal(guessCat('new shoes', cats), null); // Shopping isn't one of theirs
  assert.equal(guessMeal('dinner with Asha', 0), 'dinner');
  assert.equal(guessMeal('poha', new Date(2026, 11, 16, 8).getTime()), 'breakfast');
  assert.equal(guessMeal('poha', new Date(2026, 11, 16, 13).getTime()), 'lunch');
  assert.equal(guessMeal('poha', new Date(2026, 11, 16, 17).getTime()), 'snack');
  assert.equal(guessMeal('poha', new Date(2026, 11, 16, 20).getTime()), 'dinner');
  assert.equal(withoutAmount('₹450 for lunch'), 'for lunch');
  assert.equal(withoutAmount('lunch 450 rs'), 'lunch');
  assert.equal(defaultSort({ text: 'chai 20' }), 'expense');
  assert.equal(defaultSort({ text: 'call mum' }), 'note');
  assert.equal(defaultSort({ text: '' }), 'expense');
});
test('inbox: a sorted meal has kcal 0 and keeps the meal log as it was', () => {
  const at = new Date(2026, 11, 16, 13, 5).getTime();
  const e = inboxMealEntry({ text: 'Rajma chawal ₹120', createdAt: at }, at + 5, 'm1');
  assert.deepEqual(e, { id: 'm1', food: 'Rajma chawal', portion: 1, kcal: 0, protein: 0, carbs: 0, fat: 0, meal: 'lunch', at: at + 5 });
  const log = { goal: { kcal: 1800 }, days: { '2026-12-15': [{ id: 'old' }] }, extra: 1 };
  const next = addMealEntry(log, dayOf(at), e);
  assert.deepEqual((next.days as Record<string, unknown[]>)['2026-12-16'], [e]);
  assert.deepEqual((next.days as Record<string, unknown[]>)['2026-12-15'], [{ id: 'old' }]);
  assert.equal(next.extra, 1);
  const undone = removeMealEntry(next, '2026-12-16', 'm1');
  assert.deepEqual(undone, log);
});

// ---- Lists ------------------------------------------------------------------------------------
test('lists: name ≤60, items ≤120, tick, clear ticked, reorder', () => {
  let l = addList([], 'n'.repeat(70), 5, 'L');
  assert.equal(checklists(l)[0].name.length, 60);
  assert.equal(addList(l, '  ', 6).length, 1);
  l = addListItem(l, 'L', 'i'.repeat(130), 'a');
  l = addListItem(l, 'L', 'Bread', 'b');
  l = addListItem(l, 'L', 'Eggs', 'c');
  assert.equal(checklists(l)[0].items[0].text.length, 120);
  l = toggleListItem(l, 'L', 'b');
  assert.deepEqual(checklists(l)[0].items.map(i => i.done), [false, true, false]);
  l = moveListItem(l, 'L', 'c', -1);
  assert.deepEqual(checklists(l)[0].items.map(i => i.id), ['a', 'c', 'b']);
  assert.deepEqual(moveListItem(l, 'L', 'a', -1), l); // already first
  l = clearDone(l, 'L');
  assert.deepEqual(checklists(l)[0].items.map(i => i.id), ['a', 'c']);
  assert.equal(checklists(renameList(l, 'L', 'Market'))[0].name, 'Market');
  assert.equal(checklists(renameList(l, 'L', ' '))[0].name.length, 60);
});
test('lists: invalid lists and items skipped, kept, unknown fields kept', () => {
  const saved = [{ id: 'L', name: 'Errands', createdAt: 1, colour: 'red', items: [{ id: 'a', text: 'Bank', done: false, by: 'phone' }, { id: 'z', text: '' }, 'junk'] }, { id: 'bad' }];
  const c = checklists(saved);
  assert.equal(c.length, 1);
  assert.deepEqual(c[0].items.map(i => i.id), ['a']);
  const next = toggleListItem(saved, 'L', 'a') as typeof saved;
  assert.equal(next[1], saved[1]);
  assert.equal((next[0] as { colour: string }).colour, 'red');
  assert.deepEqual(next[0].items, [{ id: 'a', text: 'Bank', done: true, by: 'phone' }, { id: 'z', text: '' }, 'junk']);
  // reorder around a hidden item: it keeps its place
  const moved = moveListItem([{ id: 'L', name: 'x', items: [{ id: 'a', text: 'A' }, 'junk', { id: 'b', text: 'B' }] }], 'L', 'b', -1) as { items: unknown[] }[];
  assert.deepEqual(moved[0].items, [{ id: 'b', text: 'B' }, 'junk', { id: 'a', text: 'A' }]);
});

// ---- Projects ---------------------------------------------------------------------------------
const notes: NoteLike[] = [
  N({ id: '1', text: 'Book hall', project: 'Wedding', done: true, date: '2026-12-20' }),
  N({ id: '2', text: 'Cards', project: ' wedding ', done: false }),
  N({ id: '3', text: 'Caterer', project: 'WEDDING', done: true, date: '2026-12-18', time: '10:00' }),
  N({ id: '4', text: '   ', project: 'Wedding', done: true }), // blank: not counted
  N({ id: '5', text: 'Sample', project: 'Wedding', done: true, sample: true }), // sample: not counted
  N({ id: '6', text: 'Copy', project: 'Wedding', done: true, occ: '2026-12-19' }), // a series copy: not counted
  N({ id: '7', text: 'Paint', project: 'Home', done: false }),
  N({ id: '8', text: 'Launch', project: 'Launch', done: true, sample: true }), // only samples: no project
];
test('projects: milestones match by name, ignoring case and outer spaces; progress excludes blank, sample and series copies', () => {
  const saved = [{ id: 'w', name: 'Wedding', color: 'coral', createdAt: 1, theme: 'x' }, { id: 'bad', name: '' }];
  const ps = projectsFrom(saved, notes);
  assert.deepEqual(ps.map(p => p.name), ['Wedding', 'Home']);
  const w = ps[0];
  assert.equal(w.color, 'coral');
  assert.deepEqual([w.done, w.total], [2, 3]);
  assert.ok(Math.abs(w.frac - 2 / 3) < 1e-9);
  assert.deepEqual(w.notes.map(n => n.id), ['3', '1', '2']); // dated by date and time, then undated
  assert.equal(ps[1].color, 'gold'); // a project known only from notes
  assert.equal(ps[1].meta, null);
  assert.equal(projectsFrom([], []).length, 0);
  assert.deepEqual(projectsFrom([{ id: 'e', name: 'Empty', color: 'teal' }], []).map(p => [p.total, p.frac]), [[0, 0]]);
});
test('projects: add, colour, archive, rename (notes too), name problems', () => {
  let s = addProject([], 'Garden', 'green', 5, 'g');
  assert.equal(addProject(s, ' garden ', 'teal', 6).length, 1);
  assert.equal(addProject(s, 'x'.repeat(50), 'teal', 6, 'y').length, 2);
  s = setProject(s, 'Garden', { archived: true }, 7);
  assert.equal(projectsFrom(s, [])[0].archived, true);
  s = setProject(s, 'Garden', { archived: false, color: 'purple' }, 7);
  assert.deepEqual(s, [{ id: 'g', name: 'Garden', color: 'purple', createdAt: 5 }]);
  // a notes-only project gets an entry when coloured
  s = setProject(s, 'Home', { color: 'teal' }, 8);
  assert.equal(projectsFrom(s, notes).find(p => p.name === 'Home')?.color, 'teal');
  // rename rewrites `project` on every note of it
  const saved = [{ id: 'w', name: 'Wedding', color: 'coral', createdAt: 1 }];
  const renamed = renameProject(saved, 'wedding', 'Shaadi');
  assert.deepEqual(renamed, [{ id: 'w', name: 'Shaadi', color: 'coral', createdAt: 1 }]);
  const patches = renameProjectNotes(notes, 'Wedding', '  Shaadi ');
  assert.deepEqual(patches.map(p => p.id), ['1', '2', '3', '4', '5', '6']);
  assert.ok(patches.every(p => p.project === 'Shaadi'));
  const after = notes.map(n => ({ ...n, ...(patches.find(p => p.id === n.id) ?? {}) }));
  assert.deepEqual(projectsFrom(renamed, after).map(p => [p.name, p.done, p.total]), [['Shaadi', 2, 3], ['Home', 0, 1]]);
  assert.equal(projectNameProblem(saved, notes, ' ', 'Wedding'), 'blank');
  assert.equal(projectNameProblem(saved, notes, 'home', 'Wedding'), 'taken');
  assert.equal(projectNameProblem(saved, notes, 'WEDDING', 'Wedding'), null); // same project, new case
});

// ---- People -----------------------------------------------------------------------------------
test('people: 29 February shows on 28 February in other years', () => {
  const d = { date: '2000-02-29', yearly: true };
  assert.equal(nextDay(d, '2026-12-16'), '2027-02-28');
  assert.equal(nextDay(d, '2027-03-01'), '2028-02-29');
  assert.equal(nextDay(d, '2027-02-28'), '2027-02-28'); // today counts
});
test('people: coming up, soonest first; past plans drop off; kinds and invalid dates', () => {
  let s = addPerson([], 'Asha', 1, 'a');
  s = addPerson(s, '  ', 1);
  assert.equal(s.length, 1);
  s = addPersonDate(s, 'a', { kind: 'birthday', date: '1990-12-20' }, 'b');
  s = addPersonDate(s, 'a', { kind: 'plan', date: '2026-12-10', label: 'Lunch' }, 'p1'); // passed
  s = addPersonDate(s, 'a', { kind: 'plan', date: '2026-12-20', label: 'Call', time: '09:30' }, 'p2');
  s = addPersonDate(s, 'a', { kind: 'birthday', date: 'not a day' }, 'x');
  s = addPerson(s, 'Ravi', 2, 'r');
  s = addPersonDate(s, 'r', { kind: 'anniversary', date: '2015-01-02' }, 'an');
  const raw = [...s, { id: 'q', name: 'Bad dates', dates: [{ id: 'd', kind: 'odd', date: '2026-12-25' }, { id: 'e', date: 'soon' }] }];
  const up = upcomingDates(raw, '2026-12-16');
  assert.deepEqual(up.map(u => [u.person.name, u.date.id, u.day, u.days]), [
    ['Asha', 'p2', '2026-12-20', 4], ['Asha', 'b', '2026-12-20', 4], ['Bad dates', 'd', '2026-12-25', 9], ['Ravi', 'an', '2027-01-02', 17],
  ]);
  assert.equal(peopleList(raw)[2].dates[0].kind, 'plan'); // an unknown kind reads as a plan
  assert.equal(peopleList(raw)[2].dates.length, 1);
});

// ---- Wishlist ---------------------------------------------------------------------------------
test('wishlist: progress against the price in rupees × 100, else the jar target', () => {
  const goals: Goal[] = [{ id: 'j', name: 'Phone jar', target: 3_000_000, saved: 1_500_000, adds: [] }];
  const w = wishes([{ id: 'w', name: 'Phone', amt: 20000, jar: 'j' }, { id: 'v', name: 'Trip', jar: 'j' }, { id: 'g', name: 'Gone', jar: 'nope' }, { id: 'n', name: '' }]);
  assert.equal(w.length, 3);
  assert.deepEqual(wishProgress(w[0], { goals }), { saved: 1_500_000, of: 2_000_000, frac: 0.75, jarName: 'Phone jar' });
  assert.equal(wishProgress(w[1], { goals })?.frac, 0.5);
  assert.equal(wishProgress(w[2], { goals }), null);
  assert.equal(wishProgress({ jar: 'j', amt: 10000 }, { goals })?.frac, 1); // capped
  assert.equal(wishProgress({ jar: null, amt: 5 }, { goals }), null);
});
test('wishlist: add, got it, remove a price, unknown kept', () => {
  let s = addWish([{ id: 'old', name: 'Book', note: 'from phone' }], { name: 'Kettle', amt: 1499, cat: 'Home' }, 3, 'k');
  assert.deepEqual(s[1], { id: 'k', name: 'Kettle', createdAt: 3, amt: 1499, cat: 'Home' });
  s = updateWish(s, 'k', { got: true, amt: 0 });
  assert.deepEqual(s[1], { id: 'k', name: 'Kettle', createdAt: 3, cat: 'Home', got: true });
  s = updateWish(s, 'old', { got: false, jar: '' });
  assert.deepEqual(s[0], { id: 'old', name: 'Book', note: 'from phone' });
});

// ---- Subscriptions ----------------------------------------------------------------------------
test('subscriptions: monthly + yearly ÷ 12, worked out', () => {
  const bills: Bill[] = [
    { id: 'a', name: 'Netflix', amt: 64900, due: 5, paid: [], every: 'month', tag: 'subscription' },
    { id: 'b', name: 'Prime', amt: 149900, due: 1, paid: [], every: 'year', month: 3, tag: 'subscription' },
    { id: 'c', name: 'Rent', amt: 2_000_000, due: 1, paid: [] },
  ];
  const subs = bills.filter(isSubscription);
  assert.equal(subs.length, 2);
  assert.equal(monthlyTotal(subs), Math.round(64900 + 149900 / 12)); // 77392
  assert.equal(monthlyTotal(subs), 77392);
  assert.equal(monthlyTotal([]), 0);
});

// ---- Rewards ----------------------------------------------------------------------------------
test('rewards: each keepsake from the data', () => {
  const none = keepsakes({});
  assert.ok(none.every(k => !k.earned));
  assert.equal(shownKeepsake({ show: 'bookworm' }, none), null);
  const k = keepsakes({
    notes: [N({ id: 's', date: '2026-12-01', sample: true }), N({ id: 'u', date: '' }), N({ id: 'd', date: '2026-12-02' })],
    health: { days: { a: { pages: 10 }, b: { pages: 0 }, c: { pages: 4 }, d: {}, e: { pages: 2 }, f: { pages: 1 }, g: { pages: 9 } } },
    routines: { morning: [{ id: 'm1' }, { id: 'm2' }], done: { '2026-12-01': ['m1'], '2026-12-02': ['m2', 'm1'] } },
    journal: { '2026-12-01': 'a', '2026-12-02': ' ' },
    pages: { '2026-12-01': 'same day', '2026-12-03': 'b' },
    careDays: 12,
  });
  assert.deepEqual(k.map(x => [x.id, x.have, x.earned]), [
    ['firstseed', 1, true], ['bookworm', 5, true], ['earlybird', 1, true], ['storyteller', 2, false], ['firstbloom', 12, true],
  ]);
  assert.equal(keepsakes({ notes: [N({ id: 's', date: '2026-12-01', sample: true })] })[0].earned, false);
  assert.equal(keepsakes({ routines: { morning: [], done: { x: [] } } })[2].earned, false);
  assert.equal(keepsakes({ careDays: 11 })[4].earned, false);
  assert.equal(shownKeepsake({ show: 'bookworm' }, k)?.id, 'bookworm');
  assert.equal(shownKeepsake({ show: 'storyteller' }, k)?.id, 'firstbloom'); // not earned: the latest earned instead
  assert.deepEqual(showKeepsake({ other: 1 }, 'earlybird'), { other: 1, show: 'earlybird' });
});
test('rewards: ten journal days, and desk-plant care days', () => {
  const journal = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`2026-11-${String(i + 1).padStart(2, '0')}`, 'line']));
  assert.equal(keepsakes({ journal })[3].earned, true);
  const c = careDays('2026-12-16', {
    journal: { '2026-12-01': 'x', '2026-10-01': 'too old' },
    notes: [N({ id: 'a', date: '2026-12-02', done: true }), N({ id: 's', date: '2026-12-03', done: true, sample: true }), N({ id: 'r', date: '2026-11-01', repeat: { every: 'day' }, done: true, doneOn: ['2026-12-04', '2026-12-01'] })],
    habits: { list: [{ id: 'h' }], ticks: { '2026-12-05': ['h'], '2026-12-06': ['gone'] } },
  });
  assert.equal(c, 4); // 1, 2, 4, 5 December
});

// ---- Memories ---------------------------------------------------------------------------------
test('memories: add ≤300, feature one, on this day from the journal stores', () => {
  let s = addMemory({ extra: true }, 'x'.repeat(400), '2024-12-16', 10, 'm1');
  assert.equal(memoryList(s)[0].text.length, 300);
  assert.equal(s.extra, true);
  s = addMemory(s, 'Diwali at home', '2025-12-16', 11, 'm2');
  s = addMemory(s, 'bad', 'soon', 12);
  s = addMemory(s, ' ', '2025-12-16', 12);
  assert.equal(memoryList(s).length, 2);
  s = { ...s, list: [...(s.list as unknown[]), { id: 'p', text: '', date: '2023-05-01', hasPhoto: true, createdAt: 1 }, { id: 'z' }] };
  assert.equal(featuredMemory(s)?.id, 'p'); // nothing chosen: the newest with a photo
  assert.equal(featuredMemory(showMemory(s, 'm1'))?.id, 'm1');
  const r = removeMemory(showMemory(s, 'm1'), 'm1');
  assert.equal(r.show, undefined);
  assert.equal((r.list as unknown[]).length, 3); // the invalid one stays
  const otd = onThisDay('2026-12-16', {
    journal: { '2025-12-16': 'Snow!', '2026-12-16': 'today itself', '2024-12-15': 'other day' },
    pages: { '2024-12-16': ' A long page ' },
    memories: s,
  });
  assert.deepEqual(otd.map(o => [o.kind, o.date, o.text]), [
    ['line', '2025-12-16', 'Snow!'], ['memory', '2025-12-16', 'Diwali at home'], ['page', '2024-12-16', 'A long page'], ['memory', '2024-12-16', 'x'.repeat(300)],
  ]);
});
test('memories: a photo memory is featured before a newer one without', () => {
  const s = { list: [{ id: 'a', text: 'a', date: '2026-01-01', createdAt: 1 }, { id: 'b', text: '', date: '2025-01-01', hasPhoto: true, createdAt: 1 }] };
  assert.equal(featuredMemory(s)?.id, 'b');
  assert.equal(featuredMemory({}), null);
});

// ---- Drawings ---------------------------------------------------------------------------------
test('drawings: simplified straight segments, whole points, no repeats', () => {
  const line = Array.from({ length: 50 }, (_, i) => [i, i * 0.5] as [number, number]);
  assert.deepEqual(simplify(line), [[0, 0], [49, 24.5]]);
  assert.deepEqual(packPoints([[1.2, 1.4], [1.4, 1.2], [10, 1]]), [1, 1, 10, 1]);
  assert.deepEqual(packPoints([[3.3, 4.6]]), [3, 5]);
  assert.equal(strokePath([1, 2, 3, 4, 5, 6]), 'M1 2L3 4L5 6');
  assert.equal(strokePath([1, 2]), 'M1 2l0 0');
});
test('drawings: save keeps unknown fields and the note, reads skip bad strokes', () => {
  const saved = { list: [{ id: 'd', title: 'Old', w: 360, h: 440, strokes: [], note: 'n1', createdAt: 5, updatedAt: 5, fromPhone: 1 }, { nope: 1 }], ver: 2 };
  const st: Stroke[] = [{ c: 'teal', s: 4, p: [1, 2, 3, 4] }];
  const r = putDrawing(saved, { id: 'd', title: ' Cat ', w: 360.4, h: 440, strokes: st }, 9);
  assert.ok(r.value);
  const v = r.value as { list: Record<string, unknown>[]; ver: number };
  assert.equal(v.ver, 2);
  assert.deepEqual(v.list[0], { id: 'd', title: 'Cat', w: 360, h: 440, strokes: [{ c: 'teal', s: 4, p: [1, 2, 3, 4] }], note: 'n1', createdAt: 5, updatedAt: 9, fromPhone: 1 });
  assert.deepEqual(v.list[1], { nope: 1 });
  const list = drawingList({ list: [...v.list, { id: 'e', strokes: [{ c: 'gold', s: 99, p: [1, 2] }, { c: 'pen', p: [] }, 'x'], updatedAt: 20 }] });
  assert.deepEqual(list.map(d => d.id), ['e', 'd']);
  assert.deepEqual(list[0].strokes, [{ c: 'pen', s: 24, p: [1, 2] }]); // unknown ink → pen, width capped
  assert.deepEqual([list[0].w, list[0].h], [360, 440]);
  const gone = removeDrawing(v, 'd');
  assert.deepEqual(gone, { list: [{ nope: 1 }], ver: 2 });
  assert.equal(drawingNoteText(' Cat '), '✎ Cat');
  assert.equal(drawingNoteText('  ', 'एक चित्र'), '✎ एक चित्र');
});
test('drawings: size caps (120,000 a drawing, 1,500,000 the store)', () => {
  const big: Stroke[] = [{ c: 'pen', s: 3, p: Array.from({ length: 40000 }, (_, i) => i % 300) }];
  const r = putDrawing({ list: [] }, { id: 'b', title: 'Big', w: 360, h: 440, strokes: big }, 1);
  assert.equal(r.tooBig, 'drawing');
  assert.ok(JSON.stringify(big).length > MAX_DRAWING_CHARS);
  // a store already near full refuses one more modest drawing
  const one = (k: string) => ({ id: k, title: '', w: 360, h: 440, strokes: [{ c: 'pen', s: 3, p: Array.from({ length: 30000 }, (_, i) => i % 100) }], createdAt: 1, updatedAt: 1 });
  const filler: ReturnType<typeof one>[] = [];
  while (JSON.stringify({ list: [...filler, one('x')] }).length < MAX_STORE_CHARS) filler.push(one(`f${filler.length}`));
  assert.ok(JSON.stringify({ list: filler }).length < MAX_STORE_CHARS);
  const near = { list: filler };
  const r2 = putDrawing(near, { id: 'n', title: 'One more', w: 360, h: 440, strokes: one('n').strokes as Stroke[] }, 2);
  assert.equal(r2.tooBig, 'store');
  const ok = putDrawing({ list: [] }, { id: 's', title: 'Small', w: 360, h: 440, strokes: [{ c: 'coral', s: 8, p: [0, 0, 10, 10] }] }, 3);
  assert.equal(ok.tooBig, null);
});

if (failures.length) {
  console.error(failures.join('\n'));
  console.error(`\n${pass} passed, ${failures.length} failed`);
  process.exit(1);
}
console.log(`tools: all ${pass} tests passed`);
