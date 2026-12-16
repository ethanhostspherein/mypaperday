'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Pencil, Plus } from 'lucide-react';
import { Button, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { BillSlip } from './MoneyArt';
import { BillForm } from './MoneyLedger';
import { useMoneyWords } from './MoneyWords';
import { DeskObject, EmptyState, ToolShell } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import { todayKey } from '@/lib/dates';
import { formatRupees, nextDue, setBillTag, useMoney, type Bill } from '@/lib/money';
import { isSubscription, monthlyTotal } from '@/lib/tools';

/*
 * Subscriptions: the bills in Money marked as subscriptions (`tag: 'subscription'` on mypaperday.money.v1
 * bills) and what they cost together each month: monthly amounts plus a twelfth of yearly ones, worked
 * out every time, never stored. "From your bills" lists the other bills, to mark any of them. The parts
 * here make both the Tools page (/tools/subscriptions) and the Subscriptions section on Money › Bills.
 * Paying them stays with the bills on Money.
 */

/** takes the mark off, with Undo */
function useUnmark() {
  const w = useToolsWords();
  const { showToast } = usePlanner();
  return (b: Bill) => {
    setBillTag(b.id, false);
    showToast(w.f('“{name}” is no longer a subscription', { name: b.name }), { label: w.tr('Undo'), run: () => setBillTag(b.id, true) });
  };
}

/** what the subscriptions cost each month, on a till receipt; `link` adds the way to Money */
export function SubsReceipt({ subs, link }: { subs: Bill[]; link?: boolean }) {
  const w = useToolsWords();
  const total = monthlyTotal(subs);
  return (
    <div className={cx('relative mx-auto w-full max-w-[320px] px-6 pt-5 pb-8 text-center text-[#2a2418]',
      '[background:var(--grain),linear-gradient(180deg,#fffefa,#f6f1e4)] [background-size:240px_240px,auto]',
      '[clip-path:polygon(0_0,100%_0,100%_calc(100%-8px),95%_100%,90%_calc(100%-8px),85%_100%,80%_calc(100%-8px),75%_100%,70%_calc(100%-8px),65%_100%,60%_calc(100%-8px),55%_100%,50%_calc(100%-8px),45%_100%,40%_calc(100%-8px),35%_100%,30%_calc(100%-8px),25%_100%,20%_calc(100%-8px),15%_100%,10%_calc(100%-8px),5%_100%,0_calc(100%-8px))]')}
      style={{ filter: 'drop-shadow(0 1px 1px #0003) drop-shadow(0 10px 14px #0003)' }}>
      <p className="m-0 font-hand text-[20px] font-bold text-[#6b6150]">{w.tr('Every month')}</p>
      <p className="m-0 mt-2 font-serif text-[40px] leading-none font-bold tabular-nums">{formatRupees(total)}</p>
      <p className="m-0 mt-2 text-[15px] text-[#5d5440] tabular-nums">{w.f('{amt} a year', { amt: formatRupees(total * 12) })}</p>
      <hr className="my-4 border-0 border-t border-dashed border-[#c9bb98]" />
      <p className="m-0 text-[14px] leading-snug text-[#5d5440]">
        {w.count(subs.length, 'From 1 subscription. Yearly ones count as a twelfth each month.', 'From {n} subscriptions. Yearly ones count as a twelfth each month.')}
      </p>
      {link && <Link href="/money?tab=bills" className="mt-3 inline-flex min-h-11 items-center text-[15px] font-semibold text-[#1f5a63] underline underline-offset-[3px]">{w.tr('Pay them in Money')}</Link>}
    </div>
  );
}

/** the other bills, each with a button to mark it as a subscription */
export function FromYourBills({ others, as: H = 'h2' }: { others: Bill[]; as?: 'h2' | 'h3' }) {
  const w = useToolsWords();
  const mw = useMoneyWords();
  if (!others.length) return null;
  return (
    <section aria-labelledby="subs-from-h">
      <H id="subs-from-h" className={cx('m-0 font-semibold text-ink', H === 'h2' ? 'font-serif text-[1.25rem]' : 'text-[16px]')}>{w.tr('From your bills')}</H>
      <p className="m-0 mt-1 mb-3 text-[15px] text-mute">{w.tr('Is one of these a subscription? Mark it, and it joins the total.')}</p>
      <ul className="m-0 grid list-none gap-2 p-0">
        {others.map(b => (
          <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[8px] bg-panel px-3 py-2 ring-1 ring-line/70">
            <span className="min-w-0 flex-1 text-[16px] text-ink"><b className="font-semibold">{b.name}</b> · <span className="tabular-nums">{formatRupees(b.amt)}</span> <span className="text-[14px] text-mute">{mw.tr(b.every === 'year' ? 'yearly' : 'monthly')}</span></span>
            <Button variant="ghost" className="min-h-11" onClick={() => setBillTag(b.id, true)}>{w.tr('Mark as subscription')}</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The Subscriptions section on Money › Bills: the subscriptions by name with what each costs a month,
 * the total, a way to take the mark off, and the other bills to mark. The bills themselves (paid,
 * changed, removed) are in the list above it.
 */
export function MoneySubscriptions() {
  const w = useToolsWords();
  const m = useMoney();
  const unmark = useUnmark();
  const subs = m.bills.filter(isSubscription);
  const others = m.bills.filter(b => !isSubscription(b));
  if (!m.bills.length) return null;
  return (
    <div className="grid gap-5">
      {subs.length ? (
        <div className="grid gap-5">
          <SubsReceipt subs={subs} />
          <ul className="m-0 grid list-none content-start gap-2 p-0">
            {subs.map(b => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-3 rounded-[8px] bg-panel px-3 py-1 ring-1 ring-line/70">
                <span className="min-w-0 flex-[1_1_10rem] text-[16px] text-ink"><b className="font-semibold">{b.name}</b> · <span className="tabular-nums">{w.f('{amt} a month', { amt: formatRupees(b.every === 'year' ? Math.round(b.amt / 12) : b.amt) })}</span></span>
                <button type="button" onClick={() => unmark(b)}
                  className="min-h-11 cursor-pointer rounded-full px-2 text-[14px] font-semibold text-mute underline underline-offset-[3px] hover:text-ink focus-visible:outline-2 focus-visible:outline-acc">
                  {w.tr('Not a subscription')}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="m-0 text-[15px] text-mute">{w.tr('Mark a bill as a subscription, like Netflix or the newspaper, to see what they cost together each month.')}</p>
      )}
      <FromYourBills others={others} as="h3" />
      <p className="m-0"><Link href="/tools/subscriptions" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-acc-strong underline-offset-4 hover:underline">{w.tr('Open Subscriptions')}</Link></p>
    </div>
  );
}

export function SubscriptionsView() {
  const w = useToolsWords();
  const mw = useMoneyWords();
  const { ready, today: t } = usePlanner();
  const today = t || todayKey();
  const m = useMoney();
  const unmark = useUnmark();
  const subs = m.bills.filter(isSubscription);
  const others = m.bills.filter(b => !isSubscription(b));
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const when = (b: Bill) => b.every === 'year' && b.month
    ? mw.f('every year on {day} {month}', { day: b.due, month: mw.monthName(`2000-${String(b.month).padStart(2, '0')}`) })
    : mw.f('every month on the {nth}', { nth: mw.nth(b.due) });
  return (
    <ToolShell title="Subscriptions" tip="subscriptions" count={ready && subs.length ? subs.length : undefined}>
      {!ready ? <div className="min-h-[50vh]" /> : (
        <div className="grid items-start gap-8 min-[900px]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="grid gap-4">
            {!subs.length && editing !== 'new' ? (
              <EmptyState art={<DeskObject kind="subscriptions" />} title={w.tr('No subscriptions yet')}
                body={w.tr('Add Netflix, your phone plan or the newspaper, and see what they cost each month, all together.')}>
                <Button variant="primary" className="min-h-11 px-5 text-[16px]" onClick={() => setEditing('new')}><Plus size={18} aria-hidden />{w.tr('Add a subscription')}</Button>
              </EmptyState>
            ) : (
              <>
                <ul className="m-0 grid list-none gap-3 p-0">
                  {subs.map(b => {
                    if (editing === b.id) return <li key={b.id}><BillForm bill={b} onDone={() => setEditing(null)} /></li>;
                    const n = nextDue(b, today);
                    return (
                      <li key={b.id}>
                        <BillSlip stub={<span><b className="block text-[22px] leading-none font-extrabold tabular-nums">{b.due}</b><span className="text-[14px] font-semibold text-[#6b5f45]">{mw.tr(b.every === 'year' ? 'yearly' : 'monthly')}</span></span>}>
                          <div className="min-w-0 flex-[1_1_11rem]">
                            <p className="m-0 text-[16px] font-bold break-words">{b.name} · <span className="font-hand text-[19px] text-[#1f2b4d]">{formatRupees(b.amt)}</span></p>
                            <p className="m-0 text-[14px] text-[#5d5440]">
                              {when(b)} · {mw.f('next {due}', { due: mw.dayName(n.date) })}
                              {b.every === 'year' ? ` · ${w.f('{amt} a month', { amt: formatRupees(Math.round(b.amt / 12)) })}` : ''}
                            </p>
                          </div>
                          <div className="flex flex-none flex-wrap items-center gap-1">
                            <button type="button" aria-label={mw.f('Change {name}', { name: b.name })} onClick={() => setEditing(b.id)}
                              className="grid size-11 cursor-pointer place-items-center rounded-lg text-[#5d5440] hover:bg-[#0000000d] hover:text-[#2a2418] focus-visible:outline-2 focus-visible:outline-[#2c4a78]"><Pencil size={16} aria-hidden /></button>
                            <button type="button" onClick={() => unmark(b)}
                              className="min-h-11 cursor-pointer rounded-full px-3 text-[14px] font-semibold text-[#5d5440] underline underline-offset-[3px] hover:text-[#2a2418] focus-visible:outline-2 focus-visible:outline-[#2c4a78]">
                              {w.tr('Not a subscription')}
                            </button>
                          </div>
                        </BillSlip>
                      </li>
                    );
                  })}
                </ul>
                {editing === 'new'
                  ? <BillForm tag="subscription" placeholder="Netflix, phone plan, newspaper…" onDone={() => setEditing(null)} />
                  : <div><Button variant="primary" className="min-h-11" onClick={() => setEditing('new')}><Plus size={18} aria-hidden />{w.tr('Add a subscription')}</Button></div>}
              </>
            )}
            <div className="mt-6"><FromYourBills others={others} /></div>
          </div>
          {/* the total, on a till receipt; with nothing marked there is no total to show */}
          {subs.length > 0 && (
            <aside aria-label={w.tr('Every month')} className="sticky top-24 max-[899px]:static max-[899px]:order-first">
              <SubsReceipt subs={subs} link />
            </aside>
          )}
        </div>
      )}
    </ToolShell>
  );
}
