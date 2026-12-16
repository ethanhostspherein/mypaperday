'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChefHat, Clock, Plus, Search, Soup } from 'lucide-react';
import { Seg, cx } from './ui';
import { MealSheet } from './MealArt';
import { useMealWords } from './MealWords';
import { INDIAN_FOODS, type IndianFood, type MealSlot } from '@/lib/indianFoods';
import { recentMeals, searchFoods, useMealPlan, type Meal } from '@/lib/meals';

/*
 * Adding to a slot on the menu: pick from what you planned lately, your own dishes, or the
 * built-in Indian food list. Typing searches all three at once, in English or Hindi
 * ("poha", "पोहा", "chawal"), and Enter adds the first match, or exactly what you typed.
 */

type Tab = 'recent' | 'dishes' | 'foods';
type Pick = Omit<Meal, 'id'>;
type Row = { key: string; title: string; sub?: string; pick: Pick };

export function MealPicker({ open, day, slot, onClose, onPick }: {
  open: boolean; day: string; slot: MealSlot; onClose: () => void; onPick: (m: Pick) => void;
}) {
  const w = useMealWords();
  const plan = useMealPlan();
  const recent = useMemo(() => recentMeals(plan.days ?? {}, 12), [plan.days]);
  const dishes = useMemo(() => (Array.isArray(plan.dishes) ? plan.dishes : []), [plan.dishes]);
  const [tab, setTab] = useState<Tab>('foods');
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);

  // each time it opens: an empty search, and the tab most likely to have the answer
  useEffect(() => {
    if (!open) return;
    setQ('');
    setTab(recent.length ? 'recent' : 'foods');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const foodRow = (f: IndianFood): Row => ({
    key: `f-${f.id}`,
    title: w.lang === 'hi' ? f.hi : f.name,
    sub: w.lang === 'hi' ? f.name : f.hi,
    pick: { name: f.name, foodId: f.id },
  });
  /** foods usually eaten at this meal first, then the rest */
  const forSlot = (list: IndianFood[]) => [...list.filter(f => f.meal === slot || f.also?.includes(slot)), ...list.filter(f => f.meal !== slot && !f.also?.includes(slot))];
  const recentRows: Row[] = recent.map(m => ({ key: `r-${m.id}`, title: w.mealName(m), pick: { name: m.name, ...(m.dishId ? { dishId: m.dishId } : {}), ...(m.foodId ? { foodId: m.foodId } : {}) } }));
  const dishRows: Row[] = dishes.map(d => ({ key: `d-${d.id}`, title: d.name, sub: d.ingredients.slice(0, 4).join(', '), pick: { name: d.name, dishId: d.id } }));

  const query = q.trim();
  const lower = query.toLowerCase();
  const groups: { id: Tab; title: string; rows: Row[] }[] = query
    ? [
      { id: 'recent' as Tab, title: w.tr('Recent'), rows: recentRows.filter(r => r.title.toLowerCase().includes(lower) || r.pick.name.toLowerCase().includes(lower)) },
      { id: 'dishes' as Tab, title: w.tr('Your dishes'), rows: dishRows.filter(r => r.title.toLowerCase().includes(lower) || (r.sub ?? '').toLowerCase().includes(lower)) },
      { id: 'foods' as Tab, title: w.tr('Indian food'), rows: searchFoods(INDIAN_FOODS, query).map(foodRow) },
    ].filter(g => g.rows.length)
    : [{ id: tab, title: '', rows: tab === 'recent' ? recentRows : tab === 'dishes' ? dishRows : forSlot(INDIAN_FOODS).map(foodRow) }];
  const first = groups[0]?.rows[0];
  const exact = groups.some(g => g.rows.some(r => [r.title, r.sub ?? '', r.pick.name].some(x => x.toLowerCase() === lower)));

  const pick = (p: Pick) => { onPick(p); };
  const typed = () => pick({ name: query });

  const title = w.f('Add to {day} {slot}', { day: w.weekday(day), slot: w.slotName(slot).toLowerCase() });
  const tabNames: Record<Tab, string> = { recent: w.tr('Recent'), dishes: w.tr('Your dishes'), foods: w.tr('Indian food') };
  const empty: Record<Tab, string> = {
    recent: w.tr('Nothing planned yet. What you add will show up here.'),
    dishes: w.tr('No dishes of your own yet. Add them under “Your dishes” on the Meals page.'),
    foods: '',
  };

  return (
    <MealSheet open={open} onClose={onClose} title={title} initialFocus={() => input.current}>
      <div className="grid gap-3">
        <label className="relative block">
          <span className="sr-only">{w.tr('Search food')}</span>
          <Search size={18} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mute" />
          <input ref={input} type="search" value={q} onChange={e => setQ(e.target.value)} enterKeyHint="done"
            placeholder={w.tr('Search, like poha or पोहा')} autoComplete="off"
            onKeyDown={e => {
              if (e.key !== 'Enter' || !query) return;
              e.preventDefault();
              if (first) pick(first.pick); else typed();
            }}
            className="min-h-12 w-full rounded-xl bg-soft pr-3 pl-10 text-[16px] text-ink shadow-[inset_0_2px_4px_#0000001a] ring-1 ring-line outline-none placeholder:text-mute focus:ring-2 focus:ring-acc-strong" />
        </label>

        {!query && (
          <Seg id="meal-pick-tab" label={w.tr('Choose from')} options={['recent', 'dishes', 'foods'] as const} value={tab} onChange={setTab}
            render={v => (
              <span className="inline-flex items-center gap-1.5 text-[15px]">
                {v === 'recent' ? <Clock size={15} aria-hidden /> : v === 'dishes' ? <ChefHat size={15} aria-hidden /> : <Soup size={15} aria-hidden />}
                {tabNames[v]}
              </span>
            )} />
        )}

        {query && !exact && (
          <button type="button" onClick={typed}
            className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-line px-3 text-left text-[16px] text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-acc-strong">
            <Plus size={18} aria-hidden className="flex-none" />
            <span className="min-w-0">{w.f('Add “{name}”', { name: query })}</span>
          </button>
        )}

        <div aria-live="polite" className="sr-only">{query ? w.f('{n} found', { n: groups.reduce((t, g) => t + g.rows.length, 0) }) : ''}</div>

        {groups.map(g => (
          <section key={g.id} aria-label={g.title || tabNames[g.id]}>
            {g.title && <h3 className="m-0 mb-1.5 text-[14px] font-semibold tracking-[0.04em] [:lang(hi)_&]:tracking-normal text-mute uppercase">{g.title}</h3>}
            {!g.rows.length ? (
              <p className="m-0 py-3 text-[15px] text-mute">{empty[g.id]}</p>
            ) : (
              <ul className="m-0 grid list-none gap-0.5 p-0">
                {g.rows.map(r => (
                  <li key={r.key}>
                    <button type="button" onClick={() => pick(r.pick)}
                      className={cx('flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 text-left hover:bg-soft focus-visible:bg-soft focus-visible:outline-2 focus-visible:outline-acc-strong')}>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-semibold text-ink">{r.title}</span>
                        {r.sub && <span className="block truncate text-[14px] text-mute">{r.sub}</span>}
                      </span>
                      <Plus size={18} aria-hidden className="flex-none text-mute" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        {query && !groups.length && <p className="m-0 text-[15px] text-mute">{w.tr('Not in the list. Press Enter to add it as you typed it.')}</p>}
      </div>
    </MealSheet>
  );
}
