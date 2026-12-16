'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BookOpen, CalendarClock, Repeat, Scale, Settings2, Tag, Wallet } from 'lucide-react';
import { Button, Card, CardHeader, Seg, cx } from './ui';
import { PageHeader } from './PageHeader';
import { usePlanner } from './PlannerProvider';
import { AddSpend, BudgetEnvelope, SavingsCard } from './MoneyCards';
import { BillsPage, BudgetPage, MonthNav, SpentPage, type OfferUndo } from './MoneyLedger';
import { MoneySubscriptions } from './ToolsSubscriptions';
import { JarWishes } from './ToolsWishlist';
import { useMoneyWords } from './MoneyWords';
import { todayKey } from '@/lib/dates';
import { compareMonths, daysInMonth, formatRupees, monthOf, shiftMonth, useMoney } from '@/lib/money';

/*
 * The Money page (/money), laid out like the phone: three parts under one switch, kept in the URL (?tab=bills).
 * Spending: the month's budget envelope with its arrows, the ledger and where it went, how the month compares
 * with the last, and the budget settings. Bills: every bill with its paid stamps, then the subscriptions among
 * them and their monthly total. Savings: the jars, then the wishes saved for in them. The Today card stays the
 * quick view.
 */

/** "₹3,200 less on food than November" for each category that changed, and the month's total */
function Comparison({ ym }: { ym: string }) {
  const m = useMoney();
  const w = useMoneyWords();
  const c = compareMonths(m.spends, ym);
  const prev = w.monthName(c.prevYm);
  const line = (diff: number, cat?: string) => {
    const amt = formatRupees(Math.abs(diff));
    if (!cat) return w.f(diff < 0 ? '{amt} less in total than {month}' : '{amt} more in total than {month}', { amt, month: prev });
    return w.f(diff < 0 ? '{amt} less on {cat} than {month}' : '{amt} more on {cat} than {month}', { amt, cat: w.catName(cat).toLowerCase(), month: prev });
  };
  // with nothing written for last month there is nothing to compare: the page shows a line under Spent instead
  if (!c.total.before) return null;
  return (
    <Card aria-labelledby="money-compare-h">
      <CardHeader id="money-compare-h" title={w.f('Compared with {month}', { month: prev })} icon={Scale} />
      <ul className="m-0 grid list-none gap-2 rounded-md bg-[#fffdf6] p-4 text-[15px] text-[#2a2418] ring-1 ring-[#d8cfb5] shadow-[0_1px_2px_#0002,0_10px_20px_-14px_#0006]">
        <li className="font-semibold">
          {c.total.diff === 0 ? w.f('The same as {month} in total', { month: prev }) : <Change diff={c.total.diff}>{line(c.total.diff)}</Change>}
          {c.total.now > 0 && <span className="block text-[14px] font-normal text-[#6b6150] tabular-nums">
            {w.f('{now} this month, {before} in {month}', { now: formatRupees(c.total.now), before: formatRupees(c.total.before), month: prev })}
          </span>}
        </li>
        {c.cats.slice(0, 6).map(x => <li key={x.cat}><Change diff={x.diff}>{line(x.diff, x.cat)}</Change></li>)}
      </ul>
    </Card>
  );
}

/** a change in ink: green when less was spent, red when more; the words say which, too */
function Change({ diff, children }: { diff: number; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-baseline gap-2">
      <span aria-hidden className={cx('font-hand text-[18px] font-bold leading-none', diff < 0 ? 'text-[#2f7a48]' : 'text-[#b3261e]')}>{diff < 0 ? '↓' : '↑'}</span>
      <span>{children}</span>
    </span>
  );
}

export type MoneyPart = 'spending' | 'bills' | 'savings';
const PARTS = ['spending', 'bills', 'savings'] as const;
const PART_TITLE: Record<MoneyPart, string> = { spending: 'Money', bills: 'Bills', savings: 'Savings' };
const PART_NAME: Record<MoneyPart, string> = { spending: 'Spending', bills: 'Bills', savings: 'Savings' };
const partOf = (v: string | null): MoneyPart => (PARTS as readonly string[]).includes(v ?? '') ? v as MoneyPart : 'spending';

export function MoneyView() {
  const w = useMoneyWords();
  const m = useMoney();
  const q = useSearchParams();
  const router = useRouter();
  const part = partOf(q.get('tab'));
  const setPart = (p: MoneyPart) => router.replace(p === 'spending' ? '/money' : `/money?tab=${p}`, { scroll: false });
  const { today, showToast } = usePlanner();
  const now = today || todayKey();
  const [ym, setYm] = useState(monthOf(now));
  const isThisMonth = ym === monthOf(now);
  // the envelope for another month is read as it stood on its last day
  const envelopeDay = isThisMonth ? now : `${ym}-${String(daysInMonth(+ym.slice(0, 4), +ym.slice(5, 7))).padStart(2, '0')}`;
  const offerUndo: OfferUndo = (text, run) => showToast(text, { label: w.tr('Undo'), run });
  const prevMonth = shiftMonth(ym, -1);
  const c = compareMonths(m.spends, ym);
  const settings = () => document.getElementById('money-settings')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="mx-auto max-w-[1180px] px-5 py-6 max-[640px]:px-3 max-[640px]:py-4">
      <PageHeader title={PART_TITLE[part]} sub={w.monthYear(part === 'spending' ? ym : monthOf(now))} tip="money" />
      <Seg id="money-part" label={w.tr('Money')} options={PARTS} value={part} onChange={setPart} render={v => w.tr(PART_NAME[v])}
        className="mb-6 w-full max-w-[30rem] [&_button]:min-h-11 [&_button]:text-[16px]" />

      {part === 'spending' && (
        <div className="grid items-start gap-5 min-[900px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] min-[900px]:grid-rows-[auto_auto_1fr]">
          {/* the envelope wallet for the month, with its arrows: first on a phone, on the right on a desk */}
          <Card aria-labelledby="money-envelope-h" className="min-[900px]:col-start-2 min-[900px]:row-start-1">
            <CardHeader id="money-envelope-h" title={w.tr('Budget')} icon={Wallet} />
            <div className="-mt-3"><MonthNav ym={ym} setYm={setYm} /></div>
            <BudgetEnvelope day={envelopeDay} onSet={settings} />
            {!isThisMonth && (
              <div className="mt-3 flex justify-center"><Button variant="link" onClick={() => setYm(monthOf(now))}>{w.tr('Back to this month')}</Button></div>
            )}
          </Card>
          <Card aria-labelledby="money-ledger-h" className="min-[900px]:col-start-1 min-[900px]:row-span-3 min-[900px]:row-start-1">
            <CardHeader id="money-ledger-h" title={w.tr('Spending')} icon={BookOpen} />
            {isThisMonth && <div className="mb-5"><AddSpend day={now} cats={m.cats} isToday /></div>}
            <SpentPage day={now} offerUndo={offerUndo} month={ym} setMonth={setYm} />
            {!c.total.before && c.total.now > 0 && (
              <p className="m-0 mt-4 text-[15px] text-mute">{w.f('Nothing written down for {month}, so there is nothing to compare yet.', { month: w.monthName(prevMonth) })}</p>
            )}
          </Card>
          <div className="min-[900px]:col-start-2"><Comparison ym={ym} /></div>
          <Card aria-labelledby="money-settings-h" id="money-settings" className="scroll-mt-24 min-[900px]:col-start-2">
            <CardHeader id="money-settings-h" title={w.tr('Budget and categories')} icon={Settings2} />
            <BudgetPage offerUndo={offerUndo} />
          </Card>
        </div>
      )}

      {part === 'bills' && (
        <div className="grid items-start gap-5 min-[900px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <Card aria-labelledby="money-bills-page-h">
            <CardHeader id="money-bills-page-h" title={w.tr('Bills')} icon={CalendarClock} />
            <BillsPage day={now} offerUndo={offerUndo} />
          </Card>
          {m.bills.length > 0 && (
            <Card aria-labelledby="money-subs-h">
              <CardHeader id="money-subs-h" title={w.tr('Subscriptions')} icon={Repeat} />
              <MoneySubscriptions />
            </Card>
          )}
        </div>
      )}

      {part === 'savings' && (
        <div className="grid items-start gap-5 min-[900px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <SavingsCard />
          {m.goals.length > 0 && (
            <Card aria-labelledby="money-wishes-h">
              <CardHeader id="money-wishes-h" title={w.tr('Wishlist')} icon={Tag} />
              <JarWishes />
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
