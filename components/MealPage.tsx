'use client';

import { useRef, useState } from 'react';
import { Copy, Eraser, MoreHorizontal, Plus, ShoppingBasket, X } from 'lucide-react';
import { Button, cx } from './ui';
import { PageHeader } from './PageHeader';
import { usePlanner } from './PlannerProvider';
import { FOCUS, FastStamp, MealSheet, MenuCard, PEN, PRINT, PaperButton } from './MealArt';
import { MealPicker } from './MealPicker';
import { GroceryCard } from './MealGroceries';
import { DishesCard } from './MealDishes';
import { useMealWords } from './MealWords';
import { useWeekActions } from './MealActions';
import { todayKey } from '@/lib/dates';
import {
  SLOTS, addMeal, clearDay, dayIsEmpty, isFastingDay, removeMeal, setFasting, shiftDay, slotMeals,
  useMealPlan, weekDays, weekStart, type DayPlan, type Meal, type MealSlot,
} from '@/lib/meals';

/*
 * The meal plan (/meals): the week as a printed kitchen menu card that you write on: Monday to
 * Sunday down the side, breakfast, lunch, dinner and a snack across. On a phone it shows one day at
 * a time, with a tab for each day. Under it, the shopping list and your own recipe cards.
 */

type Target = { day: string; slot: MealSlot } | null;

/* ------------------------------------------------------------------ pieces of the menu */

/** a dish written on the menu in pen, with a small × to cross it off */
function Chit({ m, day, slot, onRemove }: { m: Meal; day: string; slot: MealSlot; onRemove: (m: Meal) => void }) {
  const w = useMealWords();
  const name = w.mealName(m);
  return (
    <li className="group flex min-h-9 items-start gap-1 pointer-coarse:min-h-11">
      <span className="min-w-0 flex-1 py-1 font-hand text-[18px] leading-[1.2] font-bold [overflow-wrap:anywhere]" style={{ color: PEN }}>
        {name}
        {m.note && <span className="block text-[14px] font-normal text-[#5d5440]">{m.note}</span>}
      </span>
      <button type="button" onClick={() => onRemove(m)}
        aria-label={w.f('Remove {food} from {day} {slot}', { food: name, day: w.weekday(day), slot: w.slotName(slot).toLowerCase() })}
        className={cx(
          'relative grid size-8 flex-none cursor-pointer place-items-center rounded-full text-[#8a7c62] hover:bg-[#7a2e1f14] hover:text-[#7a2e1f]',
          'pointer-coarse:before:absolute pointer-coarse:before:-inset-1.5 pointer-coarse:before:content-[""]',
          'opacity-70 group-hover:opacity-100 focus-visible:opacity-100', FOCUS,
        )}>
        <X size={15} aria-hidden />
      </button>
    </li>
  );
}

/** the pencilled "+ Add" box in an empty space on the menu */
function AddSlot({ day, slot, onAdd, wide }: { day: string; slot: MealSlot; onAdd: (day: string, slot: MealSlot) => void; wide?: boolean }) {
  const w = useMealWords();
  return (
    <button type="button" data-add={`${day}-${slot}`} onClick={() => onAdd(day, slot)}
      aria-label={w.f('Add to {day} {slot}', { day: w.weekday(day), slot: w.slotName(slot).toLowerCase() })}
      className={cx(
        'inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md border border-dashed border-[#a89a7c] px-2 text-[15px] font-semibold text-[#6b5f48]',
        'hover:border-[#7a2e1f] hover:bg-[#7a2e1f0d] hover:text-[#7a2e1f] pointer-coarse:min-h-11', wide && 'min-h-11 px-3', FOCUS,
      )}>
      <Plus size={15} aria-hidden />{w.tr('Add')}
    </button>
  );
}

function SlotCell({ day, slot, plan, onAdd, onRemove, wide }: {
  day: string; slot: MealSlot; plan: DayPlan | undefined; onAdd: (d: string, s: MealSlot) => void; onRemove: (d: string, s: MealSlot, m: Meal) => void; wide?: boolean;
}) {
  const meals = slotMeals(plan, slot);
  return (
    <div className="grid content-start justify-items-start gap-1">
      {!!meals.length && (
        <ul className="m-0 grid w-full list-none gap-0.5 p-0">
          {meals.map(m => <Chit key={m.id} m={m} day={day} slot={slot} onRemove={x => onRemove(day, slot, x)} />)}
        </ul>
      )}
      <AddSlot day={day} slot={slot} onAdd={onAdd} wide={wide} />
    </div>
  );
}

/** a highlighter stroke behind today's name */
const TODAY_MARK = 'bg-[linear-gradient(100deg,#0000_2%,#ffe45c99_4%,#ffe45c88_94%,#0000_97%)] [box-decoration-break:clone] px-1 -mx-1 rounded-[3px]';

/* ------------------------------------------------------------------ the week (wide screens) */

function WeekTable({ days, plan, today, onAdd, onRemove, onDay }: {
  days: string[]; plan: Record<string, DayPlan>; today: string;
  onAdd: (d: string, s: MealSlot) => void; onRemove: (d: string, s: MealSlot, m: Meal) => void; onDay: (d: string) => void;
}) {
  const w = useMealWords();
  return (
    <table className="w-full table-fixed border-collapse text-left">
      <caption className="sr-only">{w.tr('Meals for the week, a row for each day')}</caption>
      <colgroup><col className="w-[150px]" />{SLOTS.map(s => <col key={s} />)}</colgroup>
      <thead>
        <tr>
          <td />
          {SLOTS.map(s => (
            <th key={s} scope="col" className="px-2 pb-2 font-serif text-[15px] font-semibold tracking-[0.14em] [:lang(hi)_&]:tracking-normal uppercase" style={{ color: PRINT }}>{w.slotName(s)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {days.map(day => {
          const p = plan[day];
          const fast = isFastingDay(p);
          const isToday = day === today;
          return (
            <tr key={day} className={cx('border-t border-dotted border-[#7a2e1f59]', fast && 'bg-[#b3261e0a]')}>
              <th scope="row" className="py-2 pr-2 align-top font-normal">
                <button type="button" onClick={() => onDay(day)} aria-label={w.f('{day}: more options', { day: w.longDay(day) })}
                  className={cx('group grid min-h-11 w-full cursor-pointer justify-items-start gap-0.5 rounded-md px-1.5 py-1 text-left hover:bg-[#7a2e1f0d]', FOCUS)}>
                  <span className="flex w-full items-center gap-1">
                    <span className={cx('font-serif text-[17px] font-semibold text-[#2a2418]', isToday && TODAY_MARK)}>{w.weekday(day)}</span>
                    <MoreHorizontal size={16} aria-hidden className="ml-auto flex-none text-[#8a7c62] group-hover:text-[#7a2e1f]" />
                  </span>
                  <span className="text-[14px] text-[#6b5f48] tabular-nums">{w.date(day)}{isToday && <> · <b className="text-[#7a2e1f]">{w.tr('Today')}</b></>}</span>
                  {fast && <FastStamp small className="mt-1 -rotate-6" />}
                </button>
              </th>
              {SLOTS.map(s => (
                <td key={s} className="border-l border-dotted border-[#7a2e1f40] px-2 py-2 align-top">
                  <SlotCell day={day} slot={s} plan={p} onAdd={onAdd} onRemove={onRemove} />
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* ------------------------------------------------------------------ one day (phones) */

function DayTabs({ days, value, onChange, today, plan }: { days: string[]; value: string; onChange: (d: string) => void; today: string; plan: Record<string, DayPlan> }) {
  const w = useMealWords();
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const i = Math.max(0, days.indexOf(value));
  return (
    <div role="tablist" aria-label={w.tr('Day')} className="-mx-1.5 mb-3 grid grid-cols-7 gap-0.5"
      onKeyDown={e => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        const to = e.key === 'Home' ? 0 : e.key === 'End' ? 6 : step ? (i + step + 7) % 7 : -1;
        if (to < 0) return;
        e.preventDefault();
        onChange(days[to]);
        btns.current[to]?.focus();
      }}>
      {days.map((d, k) => {
        const on = d === value;
        const planned = !dayIsEmpty(plan[d]);
        return (
          <button key={d} ref={el => { btns.current[k] = el; }} type="button" role="tab" id={`meal-tab-${d}`} aria-controls="meal-day-panel"
            aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => onChange(d)}
            aria-label={`${w.longDay(d)}${d === today ? `, ${w.tr('Today')}` : ''}`}
            className={cx(
              'relative grid min-h-14 cursor-pointer place-items-center content-center gap-0 rounded-t-lg rounded-b-sm px-0 text-[#2a2418] transition-[transform,box-shadow] duration-150',
              on
                ? '-translate-y-0.5 bg-[linear-gradient(180deg,#fffdf5,#f6eedb)] shadow-[0_1px_0_#fff_inset,0_2px_4px_#0000002e] ring-2 ring-[#7a2e1f]'
                : 'bg-[linear-gradient(180deg,#f1e7cf,#e6d9b9)] shadow-[0_1px_0_#ffffff99_inset,0_1px_2px_#00000026] ring-1 ring-[#cdbf9c]',
              FOCUS,
            )}>
            <span className="text-[14px] font-semibold">{w.dow(d)}</span>
            <span className={cx('text-[17px] leading-none font-bold tabular-nums', d === today && 'text-[#7a2e1f] underline decoration-2 underline-offset-2')}>{+d.slice(8)}</span>
            {/* a dot when something is planned */}
            <i aria-hidden className={cx('mt-0.5 size-1.5 rounded-full', planned ? 'bg-[#1f2b4d]' : 'bg-transparent')} />
          </button>
        );
      })}
    </div>
  );
}

function DayPanel({ day, p, today, onAdd, onRemove }: {
  day: string; p: DayPlan | undefined; today: string; onAdd: (d: string, s: MealSlot) => void; onRemove: (d: string, s: MealSlot, m: Meal) => void;
}) {
  const w = useMealWords();
  const fast = isFastingDay(p);
  return (
    <div id="meal-day-panel" role="tabpanel" aria-labelledby={`meal-tab-${day}`} tabIndex={-1} className="outline-none">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="m-0 font-serif text-[20px] font-semibold text-[#2a2418]"><span className={cx(day === today && TODAY_MARK)}>{w.longDay(day)}</span></h3>
        {fast && <FastStamp className="-rotate-3" />}
      </div>
      <div className="grid gap-1">
        {SLOTS.map(s => (
          <section key={s} aria-label={w.slotName(s)} className="border-t border-dotted border-[#7a2e1f59] py-2.5">
            <h4 className="m-0 mb-1 font-serif text-[15px] font-semibold tracking-[0.14em] [:lang(hi)_&]:tracking-normal uppercase" style={{ color: PRINT }}>{w.slotName(s)}</h4>
            <SlotCell day={day} slot={s} plan={p} onAdd={onAdd} onRemove={onRemove} wide />
          </section>
        ))}
      </div>
      <DayActions day={day} p={p} className="mt-2 border-t border-dotted border-[#7a2e1f59] pt-3" />
    </div>
  );
}

/** mark a fasting day, clear a day */
function DayActions({ day, p, className, after }: { day: string; p: DayPlan | undefined; className?: string; after?: () => void }) {
  const w = useMealWords();
  const { showToast } = usePlanner();
  const fast = isFastingDay(p);
  const toggleFast = () => {
    const undo = setFasting(day, !fast);
    showToast(fast ? w.f('{day} is no longer a fasting day', { day: w.weekday(day) }) : w.f('{day} marked as a fasting day', { day: w.weekday(day) }), { label: w.tr('Undo'), run: undo });
    after?.();
  };
  const clear = () => {
    const undo = clearDay(day);
    showToast(w.f('Cleared {day}', { day: w.weekday(day) }), { label: w.tr('Undo'), run: undo });
    after?.();
  };
  return (
    <div className={cx('flex flex-wrap gap-2', className)}>
      <PaperButton onClick={toggleFast} aria-pressed={fast}>
        <span aria-hidden className={cx('grid size-4 place-items-center rounded-[3px] border-2 border-[#b3261e] text-[11px] leading-none font-black text-[#b3261e]')}>{fast ? '✓' : ''}</span>
        {w.tr('Fasting day')}
      </PaperButton>
      <PaperButton tone="red" onClick={clear} disabled={dayIsEmpty(p)}><Eraser size={16} aria-hidden />{w.tr('Clear day')}</PaperButton>
    </div>
  );
}

/* ------------------------------------------------------------------ the page */

export function MealsView() {
  const w = useMealWords();
  const plan = useMealPlan();
  const days = plan.days && typeof plan.days === 'object' ? plan.days : {};
  const { today: t0, showToast } = usePlanner();
  const today = t0 || todayKey();
  const [monday, setMonday] = useState(() => weekStart(today));
  const week = weekDays(monday);
  const [picked, setPicked] = useState(today);
  const phoneDay = week.includes(picked) ? picked : week[0];
  const [target, setTarget] = useState<Target>(null);
  const [dayMenu, setDayMenu] = useState<string | null>(null);
  const acts = useWeekActions(monday);
  const thisWeek = monday === weekStart(today);
  const listBtn = useRef<HTMLButtonElement>(null);

  const goWeek = (m: string) => { setMonday(m); setPicked(m === weekStart(today) ? today : m); };
  const onAdd = (day: string, slot: MealSlot) => setTarget({ day, slot });
  const onRemove = (day: string, slot: MealSlot, m: Meal) => {
    const undo = removeMeal(day, slot, m.id);
    showToast(w.f('Removed {food}', { food: w.mealName(m) }), { label: w.tr('Undo'), run: undo });
    // the × is gone: keep the keyboard in the same place on the menu
    requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>(`[data-add="${day}-${slot}"]`)].find(b => b.offsetParent)?.focus());
  };
  const onPick = (m: Omit<Meal, 'id'>) => {
    if (!target) return;
    const at = target;
    const meal = addMeal(at.day, at.slot, m);
    showToast(w.f('Added {food} to {day} {slot}', { food: w.mealName(meal), day: w.weekday(at.day), slot: w.slotName(at.slot).toLowerCase() }), {
      label: w.tr('Undo'), run: () => { removeMeal(at.day, at.slot, meal.id); },
    });
    setTarget(null);
  };

  return (
    <div className="mx-auto max-w-[1180px] px-5 py-6 max-[640px]:px-3 max-[640px]:py-4">
      <div className="print:hidden">
        <PageHeader title="Meals" tip="meals" stepper={{
          label: w.range(week[0], week[6]), onPrev: () => goWeek(shiftDay(monday, -7)), onNext: () => goWeek(shiftDay(monday, 7)),
          prevLabel: w.tr('Previous week'), nextLabel: w.tr('Next week'), onToday: thisWeek ? undefined : () => goWeek(weekStart(today)),
        }} />

        <MenuCard title={thisWeek ? w.tr('This week’s menu') : w.tr('The menu')} sub={w.range(week[0], week[6])}
          actions={<>
            <PaperButton onClick={acts.copy}><Copy size={16} aria-hidden />{w.tr('Copy last week')}</PaperButton>
            <Button ref={listBtn} variant="primary" className="min-h-11" onClick={() => acts.groceries(listBtn.current)}><ShoppingBasket size={17} aria-hidden />{w.tr('Make grocery list for this week')}</Button>
          </>}>
          <div className="max-[759px]:hidden">
            <WeekTable days={week} plan={days} today={today} onAdd={onAdd} onRemove={onRemove} onDay={setDayMenu} />
          </div>
          <div className="min-[760px]:hidden">
            <DayTabs days={week} value={phoneDay} onChange={setPicked} today={today} plan={days} />
            <DayPanel day={phoneDay} p={days[phoneDay]} today={today} onAdd={onAdd} onRemove={onRemove} />
          </div>
        </MenuCard>
      </div>

      <div className="mt-8 grid items-start gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <GroceryCard monday={monday} />
        <div className="print:hidden"><DishesCard /></div>
      </div>

      <MealPicker open={!!target} day={target?.day ?? today} slot={target?.slot ?? 'lunch'} onClose={() => setTarget(null)} onPick={onPick} />
      <MealSheet open={!!dayMenu} onClose={() => setDayMenu(null)} title={dayMenu ? w.longDay(dayMenu) : ''}>
        {dayMenu && (
          <div className="grid gap-3">
            <p className="m-0 text-[15px] text-mute">{w.tr('Mark it as a fasting day, or clear everything planned for it.')}</p>
            <DayActions day={dayMenu} p={days[dayMenu]} after={() => setDayMenu(null)} />
          </div>
        )}
      </MealSheet>
    </div>
  );
}
