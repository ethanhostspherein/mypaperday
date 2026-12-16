'use client';

import Link from 'next/link';
import { ArrowRight, UtensilsCrossed } from 'lucide-react';
import { Card, CardHeader, Check, cx } from './ui';
import { FastStamp, PEN, PRINT } from './MealArt';
import { useMealWords } from './MealWords';
import { celebrate } from '@/lib/celebrate';
import { SLOTS, eatenEntry, isFastingDay, setAte, slotMeals, useMealLog, useMealPlan, type Meal, type MealSlot } from '@/lib/meals';

/*
 * Meals on Today: the day's menu on a small order-pad slip, a tick by each dish for "Ate this"
 * (which writes it to the meal log the phone keeps, mypaperday.meals.v1), and the way to the plan.
 */

export function MealsCard({ day }: { day: string }) {
  const w = useMealWords();
  const plan = useMealPlan();
  const log = useMealLog();
  const p = plan.days?.[day];
  const fast = isFastingDay(p);
  const rows = SLOTS.map(s => ({ slot: s, meals: slotMeals(p, s) })).filter(r => r.meals.length);
  const all = rows.flatMap(r => r.meals.map(m => ({ slot: r.slot, m })));
  const eaten = all.filter(x => eatenEntry(log, day, x.slot, x.m)).length;
  const status = all.length
    ? { tone: eaten >= all.length ? 'good' as const : eaten ? 'mid' as const : 'low' as const, label: w.f('{n} of {total} eaten', { n: eaten, total: all.length }) }
    : null;

  const tick = (slot: MealSlot, m: Meal, ate: boolean, el: Element | null) => {
    setAte(day, slot, m, !ate);
    // the last dish of the day ticked off
    if (!ate && eaten + 1 === all.length && all.length > 1) celebrate('confetti', { at: el });
  };

  return (
    <Card aria-labelledby="meals-title" className="meals-card">
      <CardHeader id="meals-title" title={w.tr('Meals')} icon={UtensilsCrossed} status={status} />
      {/* an order-pad slip: ruled, a printed heading, handwriting */}
      <div className="[filter:drop-shadow(0_1px_1px_#0000002a)_drop-shadow(0_5px_6px_#0000001f)]">
        <div className={cx(
          'rounded-[4px] px-4 pt-3 pb-4 text-[#2a2418]',
          '[background:repeating-linear-gradient(180deg,#0000_0,#0000_47px,#88aed64d_47px,#88aed64d_48px),var(--grain),linear-gradient(180deg,#fffef8,#f8f2e2)] [background-size:100%_48px,240px_240px,auto] [background-position:0_34px,0_0,0_0]',
        )}>
          <div className="mb-1 flex min-h-[30px] items-center justify-between gap-2 border-b-2 border-double border-[#7a2e1f80] pb-1">
            <span className="font-serif text-[14px] font-semibold tracking-[0.14em] [:lang(hi)_&]:tracking-normal uppercase" style={{ color: PRINT }}>{w.tr('Today’s menu')}</span>
            {fast && <FastStamp small className="-rotate-3" />}
          </div>
          {!rows.length ? (
            <p className="m-0 py-3 font-hand text-[18px] leading-snug text-[#5d5440]">
              {fast ? w.tr('A fasting day. Nothing else planned.') : w.tr('Nothing planned for today yet.')}
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {rows.map(r => r.meals.map((m, i) => {
                const ate = !!eatenEntry(log, day, r.slot, m);
                const name = w.mealName(m);
                return (
                  <li key={m.id} className="flex min-h-12 items-center gap-3">
                    <span className="w-[76px] flex-none text-[14px] font-semibold text-[#6b5f48]">{i === 0 ? w.slotName(r.slot) : ''}</span>
                    <span className={cx('min-w-0 flex-1 font-hand text-[19px] leading-tight font-bold [overflow-wrap:anywhere]', ate && 'text-[#7d745f] line-through decoration-[#4a4436b3] decoration-2')} style={ate ? undefined : { color: PEN }}>{name}</span>
                    <span className="flex flex-none items-center gap-2 text-[14px] text-[#5d5440]">
                      <span aria-hidden className="max-[400px]:hidden">{w.tr('Ate this')}</span>
                      <Check done={ate} color="blue" size={24} label={w.f('Ate {food}', { food: name })} onToggle={() => tick(r.slot, m, ate, document.activeElement)} />
                    </span>
                  </li>
                );
              }))}
            </ul>
          )}
        </div>
      </div>
      <p className="m-0 mt-4 flex justify-end">
        <Link href="/meals" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-acc-strong underline-offset-4 hover:underline">
          {w.tr('Plan meals')}<ArrowRight size={16} aria-hidden />
        </Link>
      </p>
    </Card>
  );
}

