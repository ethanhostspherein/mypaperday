/**
 * Minimal assert-based tests for lib/meals.ts and lib/indianFoods.ts (the pure helpers, not the store).
 * Run: npx tsx lib/meals.test.ts
 */
import assert from 'node:assert/strict';
import {
  aisleOf, copyWeek, eatenEntry, groceryText, groupGroceries, isFastingDay, itemKey, logEntryFor, mergeGroceries, neededFor,
  recentMeals, searchFoods, shiftDay, slotMeals, tidyDays, weekDays, weekStart, type DayPlan, type Grocery, type MealPlan,
} from './meals';
import { AISLE_OF, INDIAN_FOODS, SLOTS, foodById } from './indianFoods';

let pass = 0;
const failures: string[] = [];
function test(name: string, f: () => void) {
  try { f(); pass++; } catch (e) { failures.push(`✗ ${name}\n    ${(e as Error).message.split('\n').join('\n    ')}`); }
}
const ids = () => { let n = 0; return () => `n${++n}`; };

// ---- weeks ---------------------------------------------------------------------------------
test('weekDays: Monday to Sunday, from any day of the week', () => {
  const wk = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
  assert.deepEqual(weekDays('2026-12-15'), wk);
  assert.deepEqual(weekDays('2026-12-14'), wk);
  assert.deepEqual(weekDays('2026-12-20'), wk);
  assert.equal(weekStart('2026-12-20'), '2026-12-14');
});
test('weekDays: across a month and a year', () => {
  assert.deepEqual(weekDays('2027-01-01'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(shiftDay('2028-02-28', 1), '2028-02-29');
  assert.equal(shiftDay('2026-03-01', -1), '2026-02-28');
});

// ---- copying a week ----------------------------------------------------------------------
test('copyWeek: copies planned days onto the same weekday, with new ids', () => {
  const days: Record<string, DayPlan> = {
    '2026-12-07': { breakfast: [{ id: 'a', name: 'Poha', foodId: 'poha' }] },
    '2026-12-09': { dinner: [{ id: 'b', name: 'Khichdi', foodId: 'khichdi', note: 'less salt' }], lunch: [] },
    '2026-12-16': { lunch: [{ id: 'keep', name: 'Already here' }] },
    '2026-12-15': { lunch: [{ id: 'x', name: 'Replaced' }] },
  };
  const r = copyWeek(days, '2026-12-07', '2026-12-14', ids());
  assert.equal(r.copied, 2);
  assert.deepEqual(r.days['2026-12-14'], { breakfast: [{ id: 'n1', name: 'Poha', foodId: 'poha' }] });
  assert.deepEqual(r.days['2026-12-16'], { dinner: [{ id: 'n2', name: 'Khichdi', foodId: 'khichdi', note: 'less salt' }] });
  // a day with nothing in last week stays as it was
  assert.deepEqual(r.days['2026-12-15'], days['2026-12-15']);
  // the source week is untouched
  assert.equal(r.days['2026-12-07'].breakfast![0].id, 'a');
  assert.equal(days['2026-12-14'], undefined, 'input not changed');
});
test('copyWeek: nothing last week copies nothing', () => {
  const r = copyWeek({}, '2026-12-07', '2026-12-14');
  assert.equal(r.copied, 0);
  assert.deepEqual(r.days, {});
});

// ---- days ------------------------------------------------------------------------------------
test('fasting: marked by a meal noted "fast", and not shown as food', () => {
  const p: DayPlan = { breakfast: [{ id: 'f', name: 'Fasting', note: 'fast' }, { id: 's', name: 'Sabudana khichdi', foodId: 'sabudana-khichdi' }] };
  assert.equal(isFastingDay(p), true);
  assert.equal(isFastingDay({ lunch: [{ id: 'x', name: 'Fasting' }] }), false);
  assert.equal(isFastingDay(undefined), false);
  assert.deepEqual(slotMeals(p, 'breakfast').map(m => m.id), ['s']);
});
test('tidyDays: drops empty slots and empty days', () => {
  assert.deepEqual(tidyDays({ a: {} }, 'd', { lunch: [], dinner: [{ id: '1', name: 'Roti' }] }), { a: {}, d: { dinner: [{ id: '1', name: 'Roti' }] } });
  assert.deepEqual(tidyDays({ d: { lunch: [{ id: '1', name: 'x' }] } }, 'd', { lunch: [] }), {});
});
test('recentMeals: newest first, no repeats, no fasting marker', () => {
  const days: Record<string, DayPlan> = {
    '2026-12-01': { lunch: [{ id: '1', name: 'Rajma chawal' }, { id: '2', name: 'Old one' }] },
    '2026-12-10': { breakfast: [{ id: 'f', name: 'Fasting', note: 'fast' }], lunch: [{ id: '3', name: 'rajma chawal' }] },
    '2026-12-12': { dinner: [{ id: '4', name: 'Dosa' }] },
  };
  assert.deepEqual(recentMeals(days).map(m => m.name), ['Dosa', 'rajma chawal', 'Old one']);
  assert.equal(recentMeals(days, 1).length, 1);
});

// ---- groceries -------------------------------------------------------------------------------
test('itemKey: case, spaces and plurals', () => {
  assert.equal(itemKey('  Tomatoes '), 'tomato');
  assert.equal(itemKey('Onions'), 'onion');
  assert.equal(itemKey('green   chilli'), 'green chilli');
  assert.equal(itemKey('curry leaves'), 'curry leaves');
  assert.equal(itemKey('mustard seeds'), 'mustard seeds');
  assert.equal(itemKey('rice'), 'rice');
});
test('aisleOf: known items, words people type, else Other', () => {
  assert.equal(aisleOf('Onion'), 'veg');
  assert.equal(aisleOf('tomatoes'), 'veg');
  assert.equal(aisleOf('toor dal'), 'grains');
  assert.equal(aisleOf('Amul butter'), 'dairy');
  assert.equal(aisleOf('Moong dal 1 kg'), 'grains');
  assert.equal(aisleOf('kitchen king masala'), 'spices');
  assert.equal(aisleOf('palak'), 'veg');
  assert.equal(aisleOf('dish soap'), 'other');
  assert.equal(aisleOf('oil'), 'other');
});
test('neededFor: built-in foods and your dishes, once each, first dish named', () => {
  const plan: Pick<MealPlan, 'days' | 'dishes'> = {
    dishes: [{ id: 'd1', name: 'Mom’s sambar', ingredients: ['Toor dal', 'Tomatoes', 'drumstick', 'sambar powder'] }],
    days: {
      '2026-12-14': { breakfast: [{ id: '1', name: 'Poha', foodId: 'poha' }], lunch: [{ id: '2', name: 'Mom’s sambar', dishId: 'd1' }] },
      '2026-12-15': { dinner: [{ id: '3', name: 'Chole', foodId: 'chole' }], snack: [{ id: '4', name: 'Something typed' }] },
      '2026-12-22': { lunch: [{ id: '5', name: 'Paneer', foodId: 'palak-paneer' }] }, // next week: not included
    },
  };
  const need = neededFor(plan, weekDays('2026-12-14'));
  const names = need.map(n => n.name.toLowerCase());
  assert.equal(new Set(need.map(n => itemKey(n.name))).size, need.length, 'no duplicates');
  assert.ok(names.includes('poha') && names.includes('kabuli chana') && names.includes('toor dal'));
  assert.ok(!names.includes('paneer'), 'next week left out');
  // onion is in poha and chole: listed once, from poha
  assert.deepEqual(need.filter(n => itemKey(n.name) === 'onion').map(n => n.from), ['Poha']);
  // tomato from the dish and from chole: once
  assert.equal(need.filter(n => itemKey(n.name) === 'tomato').length, 1);
  assert.equal(need.find(n => n.name === 'Toor dal')!.cat, 'grains');
});
test('neededFor: a fasting marker and a dish that was deleted need nothing', () => {
  const plan = { dishes: [], days: { '2026-12-14': { breakfast: [{ id: 'f', name: 'Fasting', note: 'fast' }], lunch: [{ id: 'x', name: 'Gone', dishId: 'zzz' }] } } };
  assert.deepEqual(neededFor(plan, ['2026-12-14']), []);
});
test('mergeGroceries: adds new, leaves what is there, un-ticks what is needed again', () => {
  const list: Grocery[] = [
    { id: 'g1', name: 'Onions', cat: 'veg', done: false, qty: '1 kg' },
    { id: 'g2', name: 'rice', cat: 'grains', done: true },
    { id: 'g3', name: 'Soap', done: true },
  ];
  const r = mergeGroceries(list, [
    { name: 'onion', cat: 'veg', from: 'Poha' }, { name: 'Rice', cat: 'grains', from: 'Khichdi' }, { name: 'curd', cat: 'dairy', from: 'Lassi' },
  ], ids());
  assert.equal(r.added, 1);
  assert.equal(r.again, 1);
  assert.deepEqual(r.list.map(g => [g.id, g.name, g.done]), [['g1', 'Onions', false], ['g2', 'rice', false], ['g3', 'Soap', true], ['n1', 'Curd', false]]);
  assert.equal(r.list[0].qty, '1 kg', 'quantity kept');
  assert.deepEqual(r.list[3], { id: 'n1', name: 'Curd', cat: 'dairy', done: false, from: 'Lassi' });
  assert.equal(list[1].done, true, 'input not changed');
});
test('mergeGroceries: the same thing twice in what is needed is added once', () => {
  const r = mergeGroceries([], [{ name: 'Tomato', cat: 'veg', from: 'a' }, { name: 'tomatoes', cat: 'veg', from: 'b' }], ids());
  assert.equal(r.added, 1);
  assert.equal(r.list.length, 1);
});
test('groupGroceries: aisle order, empty aisles left out, missing cat worked out', () => {
  const list: Grocery[] = [
    { id: '1', name: 'Garam masala', cat: 'spices', done: false },
    { id: '2', name: 'Paneer', done: false },
    { id: '3', name: 'Onion', cat: 'veg', done: true },
    { id: '4', name: 'Batteries', cat: 'whatever', done: false },
    { id: '5', name: 'Tomato', cat: 'veg', done: false },
  ];
  const g = groupGroceries(list);
  assert.deepEqual(g.map(x => x.aisle), ['veg', 'dairy', 'spices', 'other']);
  assert.deepEqual(g[0].items.map(i => i.id), ['3', '5']);
});
test('groceryText: only what is left to buy, by aisle, with quantities', () => {
  const list: Grocery[] = [
    { id: '1', name: 'Onion', cat: 'veg', done: false, qty: '2 kg' },
    { id: '2', name: 'Milk', cat: 'dairy', done: true },
    { id: '3', name: 'Toor dal', cat: 'grains', done: false },
  ];
  assert.equal(groceryText(list, 'Shopping list', a => a.toUpperCase()), 'Shopping list\n\nVEG\n- Onion (2 kg)\n\nGRAINS\n- Toor dal');
});

// ---- search --------------------------------------------------------------------------------
test('searchFoods: English, Hindi, other spellings; start-of-word first', () => {
  assert.equal(searchFoods(INDIAN_FOODS, 'poha')[0].id, 'poha');
  assert.equal(searchFoods(INDIAN_FOODS, 'पोहा')[0].id, 'poha');
  assert.ok(searchFoods(INDIAN_FOODS, 'चाय').some(f => f.id === 'chai'));
  assert.ok(searchFoods(INDIAN_FOODS, 'दाल').some(f => f.id === 'dal-chawal'));
  assert.ok(searchFoods(INDIAN_FOODS, 'buttermilk').some(f => f.id === 'chaas'));
  assert.ok(searchFoods(INDIAN_FOODS, 'Rajma').some(f => f.id === 'rajma-chawal'));
  assert.equal(searchFoods(INDIAN_FOODS, 'zzzz').length, 0);
  assert.equal(searchFoods(INDIAN_FOODS, '  ').length, INDIAN_FOODS.length);
});

// ---- the meal log ----------------------------------------------------------------------------
test('logEntryFor: the shape the phone keeps, nutrients 0', () => {
  assert.deepEqual(logEntryFor({ id: 'm', name: 'Poha', foodId: 'poha' }, 'breakfast', 1000, 'e1'),
    { id: 'e1', food: 'Poha', foodId: 'poha', portion: 1, kcal: 0, protein: 0, carbs: 0, fat: 0, meal: 'breakfast', at: 1000 });
  assert.equal('foodId' in logEntryFor({ id: 'm', name: 'Mom’s dal' }, 'lunch', 1, 'e2'), false);
});
test('eatenEntry: matched by day, meal and food', () => {
  const log = { days: { '2026-12-15': [logEntryFor({ id: 'm', name: 'Poha', foodId: 'poha' }, 'breakfast', 1, 'e1'), logEntryFor({ id: 'q', name: 'Mom’s dal' }, 'lunch', 2, 'e2')] } };
  assert.equal(eatenEntry(log, '2026-12-15', 'breakfast', { id: 'x', name: 'Poha!', foodId: 'poha' })?.id, 'e1');
  assert.equal(eatenEntry(log, '2026-12-15', 'lunch', { id: 'x', name: 'mom’s dal ' })?.id, 'e2');
  assert.equal(eatenEntry(log, '2026-12-15', 'dinner', { id: 'x', name: 'Poha', foodId: 'poha' }), undefined);
  assert.equal(eatenEntry(log, '2026-12-16', 'breakfast', { id: 'x', name: 'Poha', foodId: 'poha' }), undefined);
});

// ---- the built-in foods ------------------------------------------------------------------------
test('indian foods: about 60, stable lowercase-hyphen ids, no repeats', () => {
  assert.ok(INDIAN_FOODS.length >= 55 && INDIAN_FOODS.length <= 75, `${INDIAN_FOODS.length} foods`);
  assert.equal(new Set(INDIAN_FOODS.map(f => f.id)).size, INDIAN_FOODS.length);
  for (const f of INDIAN_FOODS) {
    assert.match(f.id, /^[a-z]+(-[a-z]+)*$/, f.id);
    assert.ok(f.name && f.hi && f.ingredients.length, f.id);
    assert.ok(SLOTS.includes(f.meal), f.id);
    assert.match(f.hi, /[ऀ-ॿ]/, `${f.id} has a Hindi name`);
  }
  for (const id of ['poha', 'upma', 'idli-sambar', 'dosa', 'paratha', 'dal-chawal', 'rajma-chawal', 'chole', 'roti-sabzi', 'khichdi', 'curd-rice', 'sprouts-salad', 'chai', 'lassi', 'fruit'])
    assert.ok(foodById(id), `has ${id}`);
  assert.ok(INDIAN_FOODS.some(f => /biryani/.test(f.id)));
});
test('indian foods: every ingredient has a shop aisle', () => {
  const missing = [...new Set(INDIAN_FOODS.flatMap(f => f.ingredients))].filter(i => !AISLE_OF[i]);
  assert.deepEqual(missing, []);
});

// ---------------------------------------------------------------------------------------------
if (failures.length) {
  console.error(failures.join('\n'));
  console.error(`\n${failures.length} failed, ${pass} passed`);
  process.exit(1);
}
console.log(`meals: ${pass} tests passed`);
