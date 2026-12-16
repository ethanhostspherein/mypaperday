'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check as CheckMark, Pencil, PiggyBank, Plus, Trash2, Wallet } from 'lucide-react';
import { Button, Card, CardHeader, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { BillSlip, CashEnvelope, CoinBurst, CoinJar, INK, RubberStamp, RupeeInput, useDiscard } from './MoneyArt';
import { MoneySheet, type MoneyTab } from './MoneyLedger';
import { useMoneyWords } from './MoneyWords';
import { todayKey } from '@/lib/dates';
import {
  BUDGET_SUGGESTIONS, MONEY_INTRO_DONE, addGoal, addSpend, addToGoal, billsDue, dayTotal, deleteGoal, deleteSpend, formatRupees,
  goalProgress, leftThisMonth, paiseToInput, parseRupees, setBillPaid, setBudget, updateGoal, useMoney, type Goal,
} from '@/lib/money';

/*
 * Money on Today: one card with what you spent, the month's budget as a cash envelope, and the bills
 * coming up as tear-off slips; and a savings card with a coin jar for each goal.
 * The ledger sheet (everything, editable) lives in MoneyLedger.tsx.
 */

/** a category as a small paper tag on a string */
export function CatTag({ children, onClick, selected }: { children: React.ReactNode; onClick: () => void; selected?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={cx(
        'cat-tag relative inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[6px] py-1 pr-3.5 pl-5 text-[15px] font-semibold text-[#2a2418]',
        'bg-[linear-gradient(180deg,#fffaf0,#f3ead3)] shadow-[0_1px_0_#ffffff_inset,0_1px_2px_#0000002e,0_3px_6px_-3px_#0000003a] ring-1 ring-[#d4c7a3]',
        'transition-[transform,box-shadow] duration-150 hover:-translate-y-px active:translate-y-px active:shadow-[0_1px_1px_#0000002e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a78]',
        selected && 'ring-2 ring-[#2c4a78]',
      )}>
      {/* the eyelet */}
      <i aria-hidden className="absolute top-1/2 left-2 -mt-[4px] size-2 rounded-full bg-[#cbbd98] shadow-[inset_0_1px_1px_#0006]" />
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ adding a spend */

export function AddSpend({ day, cats, isToday }: { day: string; cats: string[]; isToday: boolean }) {
  const w = useMoneyWords();
  const { showToast } = usePlanner();
  const [open, setOpen] = useState(false);
  const [amt, setAmt] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  const guard = useDiscard(open && !!(amt.trim() || note.trim()));

  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const close = () => { setOpen(false); setAmt(''); setNote(''); setErr(''); requestAnimationFrame(() => opener.current?.focus()); };
  const save = (cat: string) => {
    const p = parseRupees(amt);
    if (p == null) { setErr(w.amountErr(amt)); input.current?.focus(); return; }
    const s = addSpend(day, p, cat, note);
    showToast(w.f('Added {amt} · {cat}', { amt: formatRupees(p), cat: w.catName(cat) }), { label: w.tr('Undo'), run: () => { deleteSpend(s.id); } });
    close();
  };

  if (!open) {
    return (
      <Button ref={opener} variant="primary" className="min-h-[52px] w-full text-[17px] pointer-coarse:min-h-[52px]" onClick={() => setOpen(true)}>
        <Plus size={20} aria-hidden />{w.tr('Add spending')}
      </Button>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}
      role="group" aria-label={w.tr('Add spending')} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(close); } }}
      className="grid gap-3">
      <label className="grid gap-1.5">
        <span className="text-[15px] font-semibold">{isToday ? w.tr('How much did you spend?') : w.f('How much did you spend on {day}?', { day: w.dayName(day) })}</span>
        <RupeeInput big value={amt} onChange={v => { setAmt(v); setErr(''); }} label={w.tr('Amount in rupees')} inputRef={input}
          invalid={!!err} describedBy="money-add-err" onEnter={() => {
            if (parseRupees(amt) == null) { setErr(w.amountErr(amt)); return; }
            chips.current?.querySelector('button')?.focus();
          }} />
      </label>
      <p id="money-add-err" role="alert" className={cx('m-0 text-[14px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]', !err && 'sr-only')}>{err}</p>
      <input value={note} onChange={e => setNote(e.target.value)} placeholder={w.tr('Note (optional), like “chai with Ravi”')} aria-label={w.tr('Note (optional)')}
        className="min-h-11 rounded-xl bg-[#fffdf6] px-3 text-[15px] text-[#2a2418] shadow-[inset_0_2px_4px_#0000001a] ring-1 ring-[#d6cbaa] outline-none placeholder:text-[#9a907c] focus:ring-2 focus:ring-[#2c4a78]" />
      <div>
        <p className="m-0 mb-2 text-[15px] text-mute">{w.tr('Then tap what it was for:')}</p>
        <div ref={chips} className="flex flex-wrap gap-2">
          {cats.map(c => <CatTag key={c} onClick={() => save(c)}>{w.catName(c)}</CatTag>)}
        </div>
      </div>
      <div><Button variant="link" onClick={close}>{w.tr('Cancel')}</Button></div>
      {guard.confirm}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ the budget envelope */

const STATE_TEXT = { ok: 'text-[#2f7a48] dark:text-[#8fd6a6]', near: 'text-[#9a5a08] dark:text-[#f3c57e]', over: 'text-[#b3261e] dark:text-[#ff9b8f]', none: 'text-mute' } as const;

export function BudgetEnvelope({ day, onSet }: { day: string; onSet: () => void }) {
  const m = useMoney();
  const w = useMoneyWords();
  const st = leftThisMonth(m, day);
  const ink = INK[st.state];
  const month = w.monthName(st.ym);
  const left = formatRupees(Math.abs(st.left));
  const line = st.state === 'none' ? '' : st.left >= 0
    ? `${w.f('{amt} left', { amt: left })} · ${w.daysToGo(st.daysLeft)}`
    : `${w.f('{amt} over budget', { amt: left })} · ${w.daysToGo(st.daysLeft)}`;
  const label = st.state === 'none'
    ? w.f('{month} envelope: no budget set. Spent {spent}.', { month, spent: formatRupees(st.spent) })
    : w.f('{month} budget envelope: {line}. Spent {spent} of {budget}.', { month, line, spent: formatRupees(st.spent), budget: formatRupees(st.budget) });
  return (
    <section aria-label={w.tr('Budget')} className="mt-5">
      <CashEnvelope fill={st.budget ? 1 - st.used : 0.6} state={st.state} label={label}>
        <RubberStamp color={ink} className="-rotate-[4deg]">{w.f('{month} budget', { month })}</RubberStamp>
        {st.state === 'none' ? (
          <p className="m-0 mt-2 font-hand text-[22px] leading-tight text-[#3b3122]">{w.tr('No budget yet')}</p>
        ) : (
          <>
            <p className="m-0 mt-1.5 font-hand text-[clamp(32px,9vw,44px)] leading-none font-bold tabular-nums" style={{ color: ink }}>{st.left < 0 ? '−' : ''}{left}</p>
            <p className="m-0 font-hand text-[17px] leading-tight text-[#3b3122]">{st.left >= 0 ? w.tr('left') : w.tr('over budget')}</p>
          </>
        )}
      </CashEnvelope>
      {st.state === 'none' ? (
        <div className="mt-2 flex justify-center"><Button variant="ghost" className="pointer-coarse:min-h-11" onClick={onSet}>{w.tr('Set a monthly budget')}</Button></div>
      ) : (
        <p aria-hidden className={cx('m-0 mt-2 text-center text-[15px] font-semibold tabular-nums', STATE_TEXT[st.state])}>
          {st.state === 'near' && <>{w.tr('Nearly used up')} · </>}{line}
        </p>
      )}
    </section>
  );
}

/** a till receipt: today's total and the month's */
function Receipt({ day, isToday }: { day: string; isToday: boolean }) {
  const m = useMoney();
  const w = useMoneyWords();
  const st = leftThisMonth(m, day);
  const rows: [string, string][] = [
    [isToday ? w.tr('Spent today') : w.f('Spent on {day}', { day: w.dayName(day) }), formatRupees(dayTotal(m.spends, day))],
    [w.f('Spent in {month}', { month: w.monthName(st.ym) }), st.budget ? w.f('{amt} of {budget}', { amt: formatRupees(st.spent), budget: formatRupees(st.budget) }) : formatRupees(st.spent)],
  ];
  return (
    <div className="mt-4 [filter:drop-shadow(0_1px_1px_#0000002a)_drop-shadow(0_5px_6px_#0000001f)]">
      <dl className={cx(
        'receipt m-0 grid gap-1 rounded-t-[3px] px-4 pt-3 pb-5 font-mono text-[15px] text-[#2d2a24]',
        '[background:var(--grain),linear-gradient(180deg,#fdfcf8,#f4f1e8)] [background-size:240px_240px,auto]',
        // the torn, zig-zag bottom of a till roll
        '[mask:linear-gradient(#000,#000)_top/100%_calc(100%-7px)_no-repeat,conic-gradient(from_135deg_at_50%_0,#000_90deg,#0000_0)_bottom/12px_7px_repeat-x]',
      )}>
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#cfc8b6] pb-1 last:border-0">
            <dt className="min-w-0">{k}</dt>
            <dd className="m-0 text-right font-bold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ------------------------------------------------------------------ bills due */

function BillsDue({ day, onAdd }: { day: string; onAdd: () => void }) {
  const m = useMoney();
  const w = useMoneyWords();
  const { showToast } = usePlanner();
  const [stamping, setStamping] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const due = billsDue(m.bills, day, 3);

  const pay = (id: string, name: string, month: string) => {
    if (stamping) return;
    setStamping(id);
    // let the stamp land before the slip is torn off
    setTimeout(() => {
      setBillPaid(id, month, true);
      setStamping(null);
      showToast(w.f('{name}: marked paid', { name }), { label: w.tr('Undo'), run: () => setBillPaid(id, month, false) });
      list.current?.focus();
    }, 900);
  };

  return (
    <section aria-labelledby="money-bills-h" className="mt-6">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 id="money-bills-h" className="m-0 text-[16px] font-semibold">{w.tr('Bills due')}</h3>
        {!!m.bills.length && <Link href="/money?tab=bills" className="inline-flex min-h-11 items-center rounded-full px-2 text-[15px] font-semibold text-acc-strong underline-offset-4 hover:underline">{w.tr('All bills')}</Link>}
      </div>
      {!due.length ? (
        <div className="grid justify-items-start gap-2.5">
          <p className="m-0 text-[15px] text-mute">{w.tr('Add your rent, electricity or phone bill and we’ll remind you before it’s due.')}</p>
          <Button variant="ghost" className="pointer-coarse:min-h-11" onClick={onAdd}><Plus size={16} aria-hidden />{w.tr('Add a bill')}</Button>
        </div>
      ) : (
        <ul ref={list} tabIndex={-1} className="m-0 grid list-none gap-3 p-0 outline-none">
          <AnimatePresence initial={false}>
            {due.map(d => {
              const late = d.days < 0;
              return (
                <motion.li key={d.bill.id + d.month} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 70, rotate: 4, transition: { duration: 0.3, ease: [0.4, 0, 1, 1] } }}>
                  <BillSlip paid={stamping === d.bill.id} late={late}
                    stub={<span><b className="block text-[24px] leading-none font-extrabold tabular-nums">{+d.date.slice(8)}</b><span className="text-[14px] font-semibold text-[#6b5f45]">{w.shortMonth(d.date)}</span></span>}>
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-[16px] font-bold">{d.bill.name}</p>
                      <p className="m-0 text-[15px] tabular-nums">
                        <span className="font-hand text-[19px] font-bold text-[#1f2b4d]">{formatRupees(d.bill.amt)}</span>
                        {' · '}
                        <span className={cx(late ? 'font-bold text-[#b3261e]' : d.days <= 3 ? 'font-semibold text-[#8a4f00]' : 'text-[#5d5440]')}>{w.dueText(d.days)}</span>
                      </p>
                    </div>
                    <button type="button" onClick={() => pay(d.bill.id, d.bill.name, d.month)} disabled={!!stamping}
                      aria-label={w.f('Mark {name} paid', { name: d.bill.name })}
                      className="min-h-11 flex-none cursor-pointer rounded-full border border-[#c0281e80] bg-[linear-gradient(180deg,#fffaf6,#f7e6dc)] px-4 text-[15px] font-bold text-[#a3231a] shadow-[0_1px_0_#fff_inset,0_1px_2px_#0003] transition-transform active:scale-[.96] disabled:cursor-default disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a3231a]">
                      {w.tr('Mark paid')}
                    </button>
                  </BillSlip>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ first use */

function FirstUse() {
  const w = useMoneyWords();
  const { showToast } = usePlanner();
  const [custom, setCustom] = useState(false);
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (custom) input.current?.focus(); }, [custom]);
  const choose = (p: number) => {
    setBudget(p);
    MONEY_INTRO_DONE.set(true);
    showToast(w.f('Budget set: {amt} a month', { amt: formatRupees(p) }));
  };
  return (
    <div className="grid gap-4">
      <div className="mx-auto w-full max-w-[260px]"><CashEnvelope fill={0.7} state="none" label={w.tr('An empty cash envelope')} /></div>
      <p className="m-0 text-center text-[17px] leading-snug text-balance">{w.tr('Track what you spend, set a monthly budget, and never miss a bill.')}</p>
      <fieldset className="m-0 grid gap-2.5 border-0 p-0">
        <legend className="mb-2.5 text-[16px] font-semibold">{w.tr('Set a monthly budget (optional)')}</legend>
        <div className="flex flex-wrap gap-2">
          {BUDGET_SUGGESTIONS.map(p => <CatTag key={p} onClick={() => choose(p)}>{formatRupees(p)}</CatTag>)}
          <CatTag selected={custom} onClick={() => setCustom(true)}>{w.tr('Other amount')}</CatTag>
        </div>
        {custom && (
          <div className="flex flex-wrap items-start gap-2">
            <div className="min-w-[160px] flex-1">
              <RupeeInput value={val} onChange={v => { setVal(v); setErr(''); }} label={w.tr('Monthly budget in rupees')} inputRef={input} invalid={!!err}
                describedBy="money-first-err" onEnter={() => { const p = parseRupees(val); if (p == null) setErr(w.amountErr(val, 'Type an amount, like 15,000')); else choose(p); }} />
            </div>
            <Button variant="primary" className="min-h-11" onClick={() => { const p = parseRupees(val); if (p == null) setErr(w.amountErr(val, 'Type an amount, like 15,000')); else choose(p); }}>{w.tr('Save')}</Button>
          </div>
        )}
        <p id="money-first-err" role="alert" className={cx('m-0 text-[14px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]', !err && 'sr-only')}>{err}</p>
      </fieldset>
      <div className="flex justify-center">
        <Button variant="link" onClick={() => MONEY_INTRO_DONE.set(true)}>{w.tr('Skip for now')}</Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the Money card */

/**
 * Money on Today: add what you spent (two taps), the month's budget as a cash envelope, and the next three bills.
 * `day` is the day being looked at ('YYYY-MM-DD'): spends are added to it and the month is its month.
 */
export function MoneyCard({ day }: { day: string }) {
  const m = useMoney();
  const w = useMoneyWords();
  const introDone = MONEY_INTRO_DONE.use();
  const { today } = usePlanner();
  const [sheet, setSheet] = useState<MoneyTab | null>(null);
  const fresh = !introDone && m.budget == null && !m.spends.length && !m.bills.length;
  const st = leftThisMonth(m, day);
  const isToday = day === (today || todayKey());
  const status = st.state === 'ok' ? { tone: 'good' as const, label: w.tr('On track') } : st.state === 'near' ? { tone: 'mid' as const, label: w.tr('Nearly used up') } : null;
  return (
    <Card aria-labelledby="money-title" className="money-card">
      <CardHeader id="money-title" title={w.tr('Money')} icon={Wallet} status={fresh ? null : status}>
        {!fresh && st.state === 'over' && (
          <span className="status-chip inline-flex min-h-6 items-center gap-1.5 rounded-full bg-[#b3261e1f] px-2.5 text-[0.8125rem] font-semibold text-[#a3231a] ring-1 ring-[#b3261e4d] dark:text-[#ff9b8f]">
            <i aria-hidden className="size-1.5 rounded-full bg-[#b3261e]" />{w.tr('Over budget')}
          </span>
        )}
        {!fresh && <Button variant="ghost" className="pointer-coarse:min-h-11" onClick={() => setSheet('spent')}>{w.tr('See all')}</Button>}
      </CardHeader>
      {fresh ? <FirstUse /> : (
        <>
          <section aria-label={w.tr('Spending')}>
            <AddSpend day={day} cats={m.cats} isToday={isToday} />
            <Receipt day={day} isToday={isToday} />
          </section>
          <BudgetEnvelope day={day} onSet={() => setSheet('budget')} />
          <BillsDue day={day} onAdd={() => setSheet('bills')} />
          <p className="m-0 mt-5 flex justify-end">
            <Link href="/money" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-acc-strong underline-offset-4 hover:underline">
              {w.tr('Open Money')}<ArrowRight size={16} aria-hidden />
            </Link>
          </p>
        </>
      )}
      <MoneySheet tab={sheet} setTab={setSheet} day={day} />
    </Card>
  );
}

/* ------------------------------------------------------------------ savings goals */

function GoalJar({ g, index, today }: { g: Goal; index: number; today: string }) {
  const w = useMoneyWords();
  const { showToast } = usePlanner();
  const p = goalProgress(g);
  const [mode, setMode] = useState<'view' | 'add' | 'edit'>('view');
  const [val, setVal] = useState('');
  const [name, setName] = useState(g.name);
  const [target, setTarget] = useState(paiseToInput(g.target));
  const [err, setErr] = useState('');
  const [cheer, setCheer] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const addBtn = useRef<HTMLButtonElement>(null);
  const guard = useDiscard(mode === 'add' ? !!val.trim() : mode === 'edit' && (name.trim() !== g.name || target.trim() !== paiseToInput(g.target)));
  useEffect(() => { if (!cheer) return; const id = setTimeout(() => setCheer(false), 5000); return () => clearTimeout(id); }, [cheer]);
  useEffect(() => { if (mode === 'add') input.current?.focus(); }, [mode]);
  const back = () => { setMode('view'); setErr(''); setVal(''); requestAnimationFrame(() => addBtn.current?.focus()); };

  const add = () => {
    const amt = parseRupees(val);
    if (amt == null) { setErr(w.amountErr(val, 'Type an amount, like 500')); input.current?.focus(); return; }
    const r = addToGoal(g.id, today, amt);
    if (r.reached) setCheer(true);
    showToast(w.f('Added {amt} to {name}', { amt: formatRupees(amt), name: g.name }), { label: w.tr('Undo'), run: () => { r.undo(); setCheer(false); } });
    back();
  };
  const saveEdit = () => {
    const t = parseRupees(target);
    if (!name.trim()) { setErr(w.tr('Give it a name')); return; }
    if (t == null) { setErr(w.amountErr(target, 'Type an amount, like 30,000')); return; }
    updateGoal(g.id, { name: name.trim(), target: t });
    back();
  };
  const remove = () => {
    const undo = deleteGoal(g.id);
    if (undo) showToast(w.f('Removed “{name}”', { name: g.name }), { label: w.tr('Undo'), run: undo });
  };

  return (
    <li className="relative grid content-start justify-items-center gap-1.5 text-center">
      <CoinBurst show={cheer} />
      <CoinJar fill={p.frac} seed={g.id} label={`${Math.floor(p.frac * 100)}%`} lid={index % 2 ? 'brass' : 'steel'} size={112} />
      <p className="m-0 text-[16px] font-bold">{g.name}</p>
      <p className="m-0 text-[15px] tabular-nums text-mute">{w.f('{saved} of {target}', { saved: formatRupees(p.saved), target: formatRupees(p.target) })}</p>
      {p.done && (
        <span className="inline-flex min-h-7 items-center gap-1 rounded-full bg-[#3f8f5a1f] px-2.5 text-[14px] font-semibold text-[#2f7a48] ring-1 ring-[#3f8f5a40] dark:text-[#8fd6a6]">
          <CheckMark size={14} aria-hidden />{w.tr('Goal reached')}
        </span>
      )}
      <p role="status" className={cx('m-0 text-[15px] font-semibold text-[#2f7a48] dark:text-[#8fd6a6]', !cheer && 'sr-only')}>{cheer ? w.f('You did it! {name} is fully saved.', { name: g.name }) : ''}</p>

      {mode === 'view' && (
        <div className="flex items-center gap-1.5">
          <Button ref={addBtn} variant="ghost" className="pointer-coarse:min-h-11" onClick={() => setMode('add')}>
            <Plus size={16} aria-hidden />{w.tr('Add money')}
          </Button>
          <Button variant="icon" className="pointer-coarse:size-11" aria-label={w.f('Change {name}', { name: g.name })} onClick={() => { setName(g.name); setTarget(paiseToInput(g.target)); setMode('edit'); }}>
            <Pencil size={16} aria-hidden />
          </Button>
        </div>
      )}
      {mode === 'add' && (
        <div className="grid w-full gap-2" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(back); } }}>
          <RupeeInput value={val} onChange={v => { setVal(v); setErr(''); }} label={w.f('Amount to add to {name}', { name: g.name })} inputRef={input} onEnter={add} invalid={!!err} />
          <div className="flex justify-center gap-2">
            <Button variant="primary" className="min-h-11" onClick={add}>{w.tr('Add')}</Button>
            <Button variant="ghost" className="min-h-11" onClick={back}>{w.tr('Cancel')}</Button>
          </div>
        </div>
      )}
      {mode === 'edit' && (
        <div className="grid w-full gap-2 text-left" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(back); } }}>
          <label className="grid gap-1 text-[14px] font-semibold">{w.tr('Name')}
            <input value={name} onChange={e => { setName(e.target.value); setErr(''); }} autoFocus
              className="min-h-11 rounded-xl bg-[#fffdf6] px-3 text-[15px] font-normal text-[#2a2418] shadow-[inset_0_2px_4px_#0000001a] ring-1 ring-[#d6cbaa] outline-none focus:ring-2 focus:ring-[#2c4a78]" />
          </label>
          <div className="grid gap-1 text-[14px] font-semibold">{w.tr('Saving up to')}
            <RupeeInput value={target} onChange={v => { setTarget(v); setErr(''); }} label={w.tr('Saving up to')} onEnter={saveEdit} />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="primary" className="min-h-11" onClick={saveEdit}>{w.tr('Save')}</Button>
            <Button variant="ghost" className="min-h-11" onClick={back}>{w.tr('Cancel')}</Button>
            <Button variant="ghost" className="min-h-11 text-[#b3261e] dark:text-[#ff9b8f]" onClick={remove}><Trash2 size={15} aria-hidden />{w.tr('Remove')}</Button>
          </div>
        </div>
      )}
      {err && <p role="alert" className="m-0 text-[14px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]">{err}</p>}
      {mode !== 'view' && <div className="w-full">{guard.confirm}</div>}
    </li>
  );
}

function NewGoal({ onDone }: { onDone: () => void }) {
  const w = useMoneyWords();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [err, setErr] = useState('');
  const guard = useDiscard(!!(name.trim() || target.trim()));
  const save = () => {
    const t = parseRupees(target);
    if (!name.trim()) { setErr(w.tr('Give it a name')); return; }
    if (t == null) { setErr(w.amountErr(target, 'Type an amount, like 30,000')); return; }
    addGoal(name, t);
    onDone();
  };
  return (
    <div role="group" aria-label={w.tr('New goal')} className="mt-4 grid gap-2.5" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(onDone); } }}>
      <label className="grid gap-1 text-[15px] font-semibold">{w.tr('What are you saving for?')}
        <input value={name} onChange={e => { setName(e.target.value); setErr(''); }} autoFocus placeholder={w.tr('Goa trip, new phone, rainy day…')}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(); } }}
          className="min-h-11 rounded-xl bg-[#fffdf6] px-3 text-[15px] font-normal text-[#2a2418] shadow-[inset_0_2px_4px_#0000001a] ring-1 ring-[#d6cbaa] outline-none placeholder:text-[#9a907c] focus:ring-2 focus:ring-[#2c4a78]" />
      </label>
      <div className="grid gap-1 text-[15px] font-semibold">{w.tr('How much do you need?')}
        <RupeeInput value={target} onChange={v => { setTarget(v); setErr(''); }} label={w.tr('How much do you need?')} onEnter={save} />
      </div>
      {err && <p role="alert" className="m-0 text-[14px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]">{err}</p>}
      <div className="flex gap-2">
        <Button variant="primary" className="min-h-11" onClick={save}>{w.tr('Start saving')}</Button>
        <Button variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>
      </div>
      {guard.confirm}
    </div>
  );
}

/** Savings goals: a coin jar for each, filling as you put money in. */
export function SavingsCard() {
  const m = useMoney();
  const w = useMoneyWords();
  const { today } = usePlanner();
  const [adding, setAdding] = useState(false);
  const day = today || todayKey();
  const total = m.goals.reduce((t, g) => t + g.saved, 0);
  return (
    <Card aria-labelledby="savings-title" className="savings-card">
      <CardHeader id="savings-title" title={w.tr('Savings')} icon={PiggyBank} meta={m.goals.length ? w.f('{amt} saved', { amt: formatRupees(total) }) : undefined}>
        {!!m.goals.length && !adding && <Button variant="ghost" className="pointer-coarse:min-h-11" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />{w.tr('New goal')}</Button>}
      </CardHeader>
      {!m.goals.length && !adding && (
        <div className="grid justify-items-center gap-3 text-center">
          <CoinJar fill={0} seed="empty" size={96} />
          <p className="m-0 max-w-[34ch] text-[16px]">{w.tr('Save up for something: a trip, a phone, a rainy day. Each goal gets its own jar.')}</p>
          <Button variant="primary" className="min-h-11" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />{w.tr('Start a goal')}</Button>
        </div>
      )}
      {!!m.goals.length && (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-6 p-0">
          {m.goals.map((g, i) => <GoalJar key={g.id} g={g} index={i} today={day} />)}
        </ul>
      )}
      {adding && <NewGoal onDone={() => setAdding(false)} />}
    </Card>
  );
}
