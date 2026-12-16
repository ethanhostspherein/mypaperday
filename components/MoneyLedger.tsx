'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button, Seg, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { BillSlip, RupeeInput, guardedClose, useDiscard } from './MoneyArt';
import { useMoneyWords } from './MoneyWords';
import { useDialog } from '@/lib/useDialog';
import {
  BUDGET_SUGGESTIONS, addCat, byCategory, byDay, deleteBill, deleteSpend, dueDateIn, formatRupees, leftThisMonth, monthOf, monthTotal,
  nextDue, paiseToInput, parseRupees, removeCat, renameCat, saveBill, setBillPaid, setBudget, shiftMonth, updateSpend, useMoney,
  type Bill, type Spend,
} from '@/lib/money';

/*
 * The money ledger: a sheet with three pages. "Spent" is the month on ruled ledger paper (red margin,
 * amounts in ink) with a plain breakdown by category; "Budget" sets the budget and the categories;
 * "Bills" lists every bill to change, mark paid or remove. Removing anything can be undone.
 */

export type MoneyTab = 'spent' | 'budget' | 'bills';

const FIELD = 'min-h-11 rounded-lg bg-[#fffdf6] px-2.5 text-[15px] text-[#2a2418] shadow-[inset_0_2px_3px_#00000018] ring-1 ring-[#d6cbaa] outline-none focus:ring-2 focus:ring-[#2c4a78]';
/** ruled ledger paper: blue lines every 44px, a double red margin, cream stock */
const LEDGER = cx(
  'ledger relative overflow-hidden rounded-md text-[#2a2418] ring-1 ring-[#d8cfb5] shadow-[0_1px_2px_#0002,0_12px_24px_-14px_#0006]',
  '[background:linear-gradient(90deg,#0000_40px,#e0707088_40px,#e0707088_41.5px,#0000_41.5px,#0000_44px,#e0707088_44px,#e0707088_45.5px,#0000_45.5px),repeating-linear-gradient(180deg,#0000_0_43px,#8fb6d066_43px_44px),var(--grain),linear-gradient(#fffdf5,#faf4e2)] [background-size:auto,auto,240px_240px,auto]',
);
const iconBtn = 'grid size-11 flex-none cursor-pointer place-items-center rounded-lg text-[#5d5440] hover:bg-[#0000000d] hover:text-[#2a2418] focus-visible:outline-2 focus-visible:outline-[#2c4a78]';

/* ------------------------------------------------------------------ the sheet */

function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const tr = useMoneyWords().tr;
  const box = useRef<HTMLDivElement>(null);
  // a form inside with something typed in it asks "Discard this?" first
  const close = () => guardedClose(onClose);
  useDialog(box, { open, onClose: close });
  if (typeof document === 'undefined') return null;
  // one below the toast (z-70), so its Undo stays in reach while the sheet is open
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[69] grid place-items-center bg-[#1a160f66] p-3 backdrop-blur-[2px] max-[560px]:items-end max-[560px]:p-0"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
          <motion.div ref={box} role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="paper-grain grid max-h-[92dvh] w-full max-w-[620px] grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl bg-panel shadow-card max-[560px]:rounded-b-none">
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
              <h2 className="m-0 text-[17px] font-semibold">{title}</h2>
              <Button variant="icon" aria-label={tr('Close')} onClick={onClose}><X size={17} aria-hidden /></Button>
            </header>
            <div className="overflow-y-auto px-5 py-4 pb-[max(16px,env(safe-area-inset-bottom))] max-[560px]:px-3.5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** "Deleted … Undo" inside the sheet too, so the keyboard can reach it without leaving the dialog */
type Undo = { text: string; run: () => void } | null;
function UndoLine({ undo, clear }: { undo: Undo; clear: () => void }) {
  const w = useMoneyWords();
  const btn = useRef<HTMLButtonElement>(null);
  // the control that was used is gone (a deleted row): give the keyboard somewhere sensible to be
  useEffect(() => { if (undo && (!document.activeElement || document.activeElement === document.body)) btn.current?.focus(); }, [undo]);
  return (
    <div aria-live="polite">
      {undo && (
        <p className="m-0 mb-3 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-soft px-3.5 text-[15px]">
          <span className="min-w-0 truncate">{undo.text}</span>
          <Button ref={btn} variant="ghost" className="min-h-10 flex-none" onClick={() => { undo.run(); clear(); }}>{w.tr('Undo')}</Button>
        </p>
      )}
    </div>
  );
}

export function MoneySheet({ tab, setTab, day }: { tab: MoneyTab | null; setTab: (t: MoneyTab | null) => void; day: string }) {
  const w = useMoneyWords();
  const [undo, setUndo] = useState<Undo>(null);
  const bills = useMoney().bills.length;
  const { showToast } = usePlanner();
  /** shows Undo both in the sheet and as the usual toast */
  const offerUndo = (text: string, run: () => void) => {
    setUndo({ text, run });
    showToast(text, { label: w.tr('Undo'), run: () => { run(); setUndo(null); } });
  };
  const TABS: MoneyTab[] = ['spent', 'budget', 'bills'];
  const names: Record<MoneyTab, string> = { spent: w.tr('Spent'), budget: w.tr('Budget'), bills: w.tr('Bills') };
  return (
    <Sheet open={!!tab} onClose={() => { setTab(null); setUndo(null); }} title={w.tr('Money')}>
      <div role="tablist" aria-label={w.tr('Money')} className="mb-4 flex gap-1 rounded-[11px] bg-soft p-[3px]"
        onKeyDown={e => {
          const i = TABS.indexOf(tab ?? 'spent');
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          const next = TABS[(i + step + TABS.length) % TABS.length];
          setTab(next); setUndo(null);
          (e.currentTarget.querySelector(`[data-tab="${next}"]`) as HTMLElement | null)?.focus();
        }}>
        {TABS.map(v => (
          <button key={v} data-tab={v} role="tab" aria-selected={tab === v} tabIndex={tab === v ? 0 : -1} onClick={() => { setTab(v); setUndo(null); }}
            className={cx('min-h-11 flex-1 cursor-pointer rounded-lg text-[15px] font-semibold', tab === v ? 'bg-panel text-ink shadow-[0_1px_3px_#0000001f]' : 'text-mute hover:text-ink')}>
            {names[v]}
          </button>
        ))}
      </div>
      <UndoLine undo={undo} clear={() => setUndo(null)} />
      <div role="tabpanel" aria-label={names[tab ?? 'spent']}>
        {tab === 'spent' && <SpentPage day={day} offerUndo={offerUndo} />}
        {tab === 'budget' && <BudgetPage offerUndo={offerUndo} />}
        {tab === 'bills' && <BillsPage day={day} offerUndo={offerUndo} startNew={!bills} />}
      </div>
    </Sheet>
  );
}

export type OfferUndo = (text: string, run: () => void) => void;

/** ‹ December 2026 › */
export function MonthNav({ ym, setYm, as: H = 'h3' }: { ym: string; setYm: (ym: string) => void; as?: 'h2' | 'h3' }) {
  const w = useMoneyWords();
  return (
    <div className="flex items-center gap-2">
      <Button variant="icon" className="size-11" aria-label={w.tr('Previous month')} onClick={() => setYm(shiftMonth(ym, -1))}><ChevronLeft size={18} aria-hidden /></Button>
      <H className="m-0 flex-1 text-center text-[18px] font-semibold" aria-live="polite">{w.monthYear(ym)}</H>
      <Button variant="icon" className="size-11" aria-label={w.tr('Next month')} onClick={() => setYm(shiftMonth(ym, 1))}><ChevronRight size={18} aria-hidden /></Button>
    </div>
  );
}

/* ------------------------------------------------------------------ Spent: the ledger */

/** the month's ledger and its breakdown; the Money page passes in the month it shows */
export function SpentPage({ day, offerUndo, month, setMonth }: { day: string; offerUndo: OfferUndo; month?: string; setMonth?: (ym: string) => void }) {
  const m = useMoney();
  const w = useMoneyWords();
  const [ownYm, setOwnYm] = useState(monthOf(day));
  const ym = month ?? ownYm, setYm = setMonth ?? setOwnYm;
  const [editing, setEditing] = useState<string | null>(null);
  const days = byDay(m.spends, ym);
  const cats = byCategory(m.spends, ym);
  const total = monthTotal(m.spends, ym);
  const st = leftThisMonth(m, `${ym}-01`);

  const remove = (s: Spend) => {
    const undo = deleteSpend(s.id);
    if (undo) offerUndo(w.f('Deleted {amt} · {cat}', { amt: formatRupees(s.amt), cat: w.catName(s.cat) }), undo);
  };

  return (
    <div className="grid gap-5">
      {!month && <MonthNav ym={ym} setYm={setYm} />}
      {total > 0 && <p className="m-0 text-center text-[16px] tabular-nums">
        {st.budget
          ? w.f('Spent {amt} of {budget}', { amt: formatRupees(total), budget: formatRupees(st.budget) })
          : w.f('Spent {amt}', { amt: formatRupees(total) })}
      </p>}

      <div className={LEDGER}>
        {!days.length ? (
          <p className="m-0 flex min-h-[132px] items-center py-0 pr-4 pl-[56px] font-hand text-[18px] leading-[44px] text-[#5d5440]">
            {ym === monthOf(day) ? w.tr('Nothing written down yet. Tap Add spending to note what you spend.') : w.f('Nothing written down for {month} yet.', { month: w.monthName(ym) })}
          </p>
        ) : (
          <ul className="m-0 list-none p-0" aria-label={w.f('Spent in {month}', { month: w.monthName(ym) })}>
            {days.map(d => (
              <li key={d.day}>
                <h4 className="m-0 flex h-11 items-end justify-between gap-3 pr-3 pb-1.5 pl-[56px] font-hand text-[18px] font-bold leading-none text-[#8a2a2a]">
                  <span>{w.dayName(d.day)}</span>
                  <span className="tabular-nums underline decoration-[#8a2a2a66] underline-offset-4">{formatRupees(d.total)}</span>
                </h4>
                <ul className="m-0 list-none p-0">
                  {d.items.map(s => editing === s.id
                    ? <SpendEditor key={s.id} s={s} cats={m.cats} onDone={() => setEditing(null)} onDelete={() => { setEditing(null); remove(s); }} />
                    : (
                      <li key={s.id} className="flex h-11 items-center gap-1 pr-1 pl-[56px]">
                        <span className="min-w-0 flex-1 truncate text-[15px]">
                          <b className="font-semibold">{w.catName(s.cat)}</b>
                          {s.note && <span className="text-[#5d5440]"> · {s.note}</span>}
                        </span>
                        <span className="flex-none font-hand text-[20px] font-bold tabular-nums text-[#1f3a6b]">{formatRupees(s.amt)}</span>
                        <button type="button" className={iconBtn} aria-label={w.f('Change {amt} {cat}', { amt: formatRupees(s.amt), cat: w.catName(s.cat) })} onClick={() => setEditing(s.id)}><Pencil size={16} aria-hidden /></button>
                        <button type="button" className={iconBtn} aria-label={w.f('Delete {amt} {cat}', { amt: formatRupees(s.amt), cat: w.catName(s.cat) })} onClick={() => remove(s)}><Trash2 size={16} aria-hidden /></button>
                      </li>
                    ))}
                </ul>
              </li>
            ))}
            {/* the month's total, ruled off twice like a real ledger */}
            <li className="flex h-11 items-center justify-between pr-[92px] pl-[56px] text-[15px] font-semibold">
              <span>{w.tr('Total')}</span>
              <span className="border-y-[3px] border-double border-[#2a2418] font-hand text-[20px] leading-tight tabular-nums text-[#1f3a6b]">{formatRupees(total)}</span>
            </li>
          </ul>
        )}
      </div>

      {!!cats.length && (
        <section aria-labelledby="money-where-h">
          <h3 id="money-where-h" className="m-0 mb-3 text-[16px] font-semibold">{w.tr('Where it went')}</h3>
          <ul className="m-0 grid list-none gap-3 rounded-md bg-[#fffdf6] p-4 text-[#2a2418] ring-1 ring-[#d8cfb5] shadow-[0_1px_2px_#0002,0_10px_20px_-14px_#0006]">
            {cats.map(c => (
              <li key={c.cat} className="grid gap-1">
                <div className="flex items-baseline justify-between gap-3 text-[15px]">
                  <span className="font-semibold">{w.catName(c.cat)}</span>
                  <span className="tabular-nums">{formatRupees(c.amt)} <span className="text-[#6b6150]">· {Math.round(c.share * 100)}%</span></span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-[#ebe3cf] shadow-[inset_0_1px_2px_#0000002a]" aria-hidden>
                  <div className="h-full origin-left rounded-full bg-[linear-gradient(180deg,#4d7ea3,#335f80)] shadow-[inset_0_1px_0_#ffffff40] transition-transform duration-300 ease-out" style={{ transform: `scaleX(${Math.max(0.02, c.share)})` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** a spend opened for changes: four ruled lines tall, so the paper's lines still meet the rows below */
function SpendEditor({ s, cats, onDone, onDelete }: { s: Spend; cats: string[]; onDone: () => void; onDelete: () => void }) {
  const w = useMoneyWords();
  const [amt, setAmt] = useState(paiseToInput(s.amt));
  const [cat, setCat] = useState(s.cat);
  const [note, setNote] = useState(s.note ?? '');
  const [day, setDay] = useState(s.day);
  const [err, setErr] = useState('');
  const first = useRef<HTMLInputElement>(null);
  const guard = useDiscard(amt.trim() !== paiseToInput(s.amt) || cat !== s.cat || note.trim() !== (s.note ?? '') || day !== s.day);
  useEffect(() => { first.current?.focus(); first.current?.select(); }, []);
  const save = () => {
    const p = parseRupees(amt);
    if (p == null) { setErr(w.amountErr(amt)); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) { setErr(w.tr('Pick a date')); return; }
    updateSpend(s.id, { amt: p, cat, note, day });
    onDone();
  };
  const options = cats.includes(cat) ? cats : [...cats, cat];
  return (
    <li className={cx('grid items-center bg-[#fff8d84d] pr-2 pl-[56px]', guard.asking ? 'auto-rows-auto gap-y-1 pb-2' : 'auto-rows-[44px]')} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(onDone); } }}>
      <div className="flex items-center gap-2">
        <div className="w-[130px] flex-none"><RupeeInput value={amt} onChange={v => { setAmt(v); setErr(''); }} label={w.tr('Amount in rupees')} onEnter={save} invalid={!!err} inputRef={first} /></div>
        <select value={cat} onChange={e => setCat(e.target.value)} aria-label={w.tr('What it was for')} className={cx(FIELD, 'min-w-0 flex-1')}>
          {options.map(c => <option key={c} value={c}>{w.catName(c)}</option>)}
        </select>
      </div>
      <input value={note} onChange={e => setNote(e.target.value)} aria-label={w.tr('Note (optional)')} placeholder={w.tr('Note (optional)')}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(); } }} className={cx(FIELD, 'h-10 min-h-10')} />
      <input type="date" value={day} onChange={e => setDay(e.target.value)} aria-label={w.tr('Date')} className={cx(FIELD, 'h-10 min-h-10 w-fit')} />
      <div className="flex items-center gap-2">
        <Button variant="primary" className="min-h-10" onClick={save}>{w.tr('Save')}</Button>
        <Button variant="ghost" className="min-h-10 bg-transparent" onClick={onDone}>{w.tr('Cancel')}</Button>
        <Button variant="ghost" className="ml-auto min-h-10 bg-transparent text-[#b3261e]" onClick={onDelete}><Trash2 size={15} aria-hidden />{w.tr('Delete')}</Button>
        {err && <span role="alert" className="sr-only">{err}</span>}
      </div>
      {err && <p aria-hidden className="m-0 text-[14px] font-semibold text-[#b3261e]">{err}</p>}
      {guard.confirm}
    </li>
  );
}

/* ------------------------------------------------------------------ Budget and categories */

export function BudgetPage({ offerUndo }: { offerUndo: OfferUndo }) {
  const m = useMoney();
  const w = useMoneyWords();
  const { showToast } = usePlanner();
  const [val, setVal] = useState(m.budget ? paiseToInput(m.budget) : '');
  // the saved budget can arrive after the first paint (from storage or another device)
  useEffect(() => { setVal(m.budget ? paiseToInput(m.budget) : ''); }, [m.budget]);
  const [err, setErr] = useState('');
  const [newCat, setNewCat] = useState('');
  const [catErr, setCatErr] = useState('');
  const saveBudget = (p: number | null) => {
    if (p == null) { setErr(w.amountErr(val, 'Type an amount, like 15,000')); return; }
    setBudget(p); setVal(paiseToInput(p)); setErr('');
    showToast(w.f('Budget set: {amt} a month', { amt: formatRupees(p) }));
  };
  const add = () => {
    if (!newCat.trim()) return;
    if (!addCat(newCat)) { setCatErr(w.tr('That category is already there')); return; }
    setNewCat(''); setCatErr('');
  };
  return (
    <div className="grid gap-7">
      <section aria-labelledby="money-budget-h" className="grid gap-3">
        <h3 id="money-budget-h" className="m-0 text-[16px] font-semibold">{w.tr('Monthly budget')}</h3>
        <p className="m-0 text-[15px] text-mute">{w.tr('How much you want to spend in a month, all in. Bills you mark paid are not counted; add them as spends if you want them in.')}</p>
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-[170px] flex-1"><RupeeInput value={val} onChange={v => { setVal(v); setErr(''); }} label={w.tr('Monthly budget in rupees')} onEnter={() => saveBudget(parseRupees(val))} invalid={!!err} /></div>
          <Button variant="primary" className="min-h-11" onClick={() => saveBudget(parseRupees(val))}>{w.tr('Save')}</Button>
        </div>
        {err && <p role="alert" className="m-0 text-[14px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]">{err}</p>}
        <div className="flex flex-wrap gap-2">
          {BUDGET_SUGGESTIONS.map(p => (
            <Button key={p} variant="ghost" className="min-h-11 tabular-nums" active={m.budget === p} onClick={() => saveBudget(p)}>{formatRupees(p)}</Button>
          ))}
          {m.budget != null && (
            <Button variant="link" onClick={() => { const was = m.budget!; setBudget(undefined); setVal(''); offerUndo(w.tr('Budget removed'), () => setBudget(was)); }}>{w.tr('Remove budget')}</Button>
          )}
        </div>
      </section>

      <section aria-labelledby="money-cats-h" className="grid gap-3">
        <h3 id="money-cats-h" className="m-0 text-[16px] font-semibold">{w.tr('Categories')}</h3>
        <p className="m-0 text-[15px] text-mute">{w.tr('Rename one by typing over it. Spends keep their category if you remove it.')}</p>
        <ul className="m-0 grid list-none gap-2 p-0">
          {m.cats.map(c => <CatRow key={c} cat={c} canRemove={m.cats.length > 1} offerUndo={offerUndo} />)}
        </ul>
        <div className="flex flex-wrap gap-2">
          <input value={newCat} onChange={e => { setNewCat(e.target.value); setCatErr(''); }} aria-label={w.tr('New category')} placeholder={w.tr('New category, like Petrol')}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} className={cx(FIELD, 'min-w-[170px] flex-1')} />
          <Button variant="ghost" className="min-h-11" onClick={add}><Plus size={16} aria-hidden />{w.tr('Add')}</Button>
        </div>
        {catErr && <p role="alert" className="m-0 text-[14px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]">{catErr}</p>}
      </section>
    </div>
  );
}

function CatRow({ cat, canRemove, offerUndo }: { cat: string; canRemove: boolean; offerUndo: OfferUndo }) {
  const w = useMoneyWords();
  const [val, setVal] = useState(w.catName(cat));
  const commit = () => {
    const n = val.trim();
    if (!n || n === w.catName(cat) || n === cat) { setVal(w.catName(cat)); return; }
    if (!renameCat(cat, n)) setVal(w.catName(cat));
  };
  return (
    <li className="flex items-center gap-2">
      <input value={val} onChange={e => setVal(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') { setVal(w.catName(cat)); } }}
        aria-label={w.f('Category {name}', { name: w.catName(cat) })} className={cx(FIELD, 'min-w-0 flex-1')} />
      {canRemove && (
        <Button variant="icon" className="size-11" aria-label={w.f('Remove {name}', { name: w.catName(cat) })}
          onClick={() => { const undo = removeCat(cat); if (undo) offerUndo(w.f('Removed “{name}”', { name: w.catName(cat) }), undo); }}>
          <Trash2 size={16} aria-hidden />
        </Button>
      )}
    </li>
  );
}

/* ------------------------------------------------------------------ Bills */

export function BillsPage({ day, offerUndo, startNew }: { day: string; offerUndo: OfferUndo; startNew?: boolean }) {
  const m = useMoney();
  const w = useMoneyWords();
  const [editing, setEditing] = useState<string | 'new' | null>(startNew ? 'new' : null);
  const when = (b: Bill) => b.every === 'year' && b.month
    ? w.f('every year on {day} {month}', { day: b.due, month: w.monthName(`2000-${String(b.month).padStart(2, '0')}`) })
    : w.f('every month on the {nth}', { nth: w.nth(b.due) });
  return (
    <div className="grid gap-3">
      {!m.bills.length && editing !== 'new' && <p className="m-0 text-[15px] text-mute">{w.tr('Add your rent, electricity or phone bill and we’ll remind you before it’s due.')}</p>}
      <ul className="m-0 grid list-none gap-3 p-0">
        {m.bills.map(b => {
          if (editing === b.id) return <li key={b.id}><BillForm bill={b} onDone={() => setEditing(null)} /></li>;
          const n = nextDue(b, day);
          // the period this bill belongs to now: this month, or this year's month for a yearly bill
          const thisYear = b.every === 'year' && b.month ? `${day.slice(0, 4)}-${String(b.month).padStart(2, '0')}` : '';
          const period = !thisYear ? monthOf(day) : thisYear >= monthOf(day) ? thisYear : shiftMonth(thisYear, 12);
          const paidNow = b.paid.includes(period);
          const periodName = w.monthName(period);
          return (
            <li key={b.id}>
              <BillSlip paid={paidNow} late={n.days < 0 && !paidNow}
                stub={<span><b className="block text-[22px] leading-none font-extrabold tabular-nums">{b.due}</b><span className="text-[14px] font-semibold text-[#6b5f45]">{w.tr(b.every === 'year' ? 'yearly' : 'monthly')}</span></span>}>
                <div className="min-w-0 flex-[1_1_11rem]">
                  <p className="m-0 text-[16px] font-bold break-words">{b.name} · <span className="font-hand text-[19px] text-[#1f2b4d]">{formatRupees(b.amt)}</span></p>
                  <p className="m-0 text-[14px] text-[#5d5440]">{when(b)} · {paidNow ? w.f('next {due}', { due: w.dayName(nextDue(b, day).date) }) : w.dueText(n.days)}{b.tag === 'subscription' && <> · {w.tr('subscription')}</>}</p>
                </div>
                <div className="flex flex-none items-center">
                  {dueDateIn(b, period) && (
                    <button type="button" onClick={() => setBillPaid(b.id, period, !paidNow)}
                      aria-label={w.f(paidNow ? 'Mark {name} unpaid for {month}' : 'Mark {name} paid for {month}', { name: b.name, month: periodName })}
                      className="min-h-11 cursor-pointer rounded-full border border-[#c0281e80] bg-[linear-gradient(180deg,#fffaf6,#f7e6dc)] px-3 text-[14px] font-bold text-[#a3231a] shadow-[0_1px_0_#fff_inset,0_1px_2px_#0003] active:scale-[.96] focus-visible:outline-2 focus-visible:outline-[#a3231a]">
                      {paidNow ? w.tr('Mark unpaid') : w.tr('Mark paid')}
                    </button>
                  )}
                  <button type="button" className={iconBtn} aria-label={w.f('Change {name}', { name: b.name })} onClick={() => setEditing(b.id)}><Pencil size={16} aria-hidden /></button>
                  <button type="button" className={iconBtn} aria-label={w.f('Remove {name}', { name: b.name })}
                    onClick={() => { const undo = deleteBill(b.id); if (undo) offerUndo(w.f('Removed “{name}”', { name: b.name }), undo); }}><Trash2 size={16} aria-hidden /></button>
                </div>
              </BillSlip>
            </li>
          );
        })}
      </ul>
      {editing === 'new'
        ? <BillForm onDone={() => setEditing(null)} />
        : <div><Button variant={m.bills.length ? 'ghost' : 'primary'} className="min-h-11" onClick={() => setEditing('new')}><Plus size={16} aria-hidden />{w.tr('Add a bill')}</Button></div>}
    </div>
  );
}

/** a bill to add or change; `tag` marks a new one as a subscription (Tools › Subscriptions), and an edit keeps a bill's tag */
export function BillForm({ bill, onDone, tag, placeholder }: { bill?: Bill; onDone: () => void; tag?: 'subscription'; placeholder?: string }) {
  const w = useMoneyWords();
  const [name, setName] = useState(bill?.name ?? '');
  const [amt, setAmt] = useState(bill ? paiseToInput(bill.amt) : '');
  const [due, setDue] = useState(bill?.due ?? 1);
  const [every, setEvery] = useState<'month' | 'year'>(bill?.every === 'year' ? 'year' : 'month');
  const [month, setMonth] = useState(bill?.month ?? new Date().getMonth() + 1);
  const [err, setErr] = useState('');
  const guard = useDiscard(name.trim() !== (bill?.name ?? '') || amt.trim() !== (bill ? paiseToInput(bill.amt) : ''));
  const save = () => {
    const p = parseRupees(amt);
    if (!name.trim()) { setErr(w.tr('Give it a name, like Electricity')); return; }
    if (p == null) { setErr(w.amountErr(amt, 'Type an amount, like 1,850')); return; }
    saveBill({ id: bill?.id, name, amt: p, due, every, month: every === 'year' ? month : undefined, paid: bill?.paid, ...(tag ? { tag } : {}) });
    onDone();
  };
  const labelCls = 'grid gap-1 text-[14px] font-semibold';
  return (
    <div role="group" aria-label={bill ? w.f('Change {name}', { name: bill.name }) : w.tr('New bill')} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(onDone); } }}
      className="grid gap-3 rounded-md bg-[#fffdf6] p-4 text-[#2a2418] ring-1 ring-[#d8cfb5] shadow-[0_1px_2px_#0002,0_10px_20px_-14px_#0006] [&_.text-mute]:text-[#6b6150]">
      <label className={labelCls}>{w.tr('Bill')}
        <input value={name} onChange={e => { setName(e.target.value); setErr(''); }} autoFocus placeholder={w.tr(placeholder ?? 'Electricity, rent, phone…')} className={cx(FIELD, 'font-normal')} />
      </label>
      <div className={labelCls}>{w.tr('Amount')}
        <RupeeInput value={amt} onChange={v => { setAmt(v); setErr(''); }} label={w.tr('Amount in rupees')} onEnter={save} />
      </div>
      <div className="grid gap-1 text-[14px] font-semibold">
        <span id="money-every">{w.tr('How often')}</span>
        <Seg id="money-every-seg" label={w.tr('How often')} options={['month', 'year'] as const} value={every} onChange={setEvery}
          render={v => w.tr(v === 'month' ? 'Every month' : 'Every year')} className="bg-[#efe8d4] [&_.absolute]:bg-[#fffdf6] [&_button]:text-[#2a2418]" />
      </div>
      <div className="flex flex-wrap gap-3">
        <label className={labelCls}>{w.tr('Due on day')}
          <select value={due} onChange={e => setDue(+e.target.value)} className={cx(FIELD, 'font-normal')}>
            {Array.from({ length: 31 }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        {every === 'year' && (
          <label className={labelCls}>{w.tr('Month')}
            <select value={month} onChange={e => setMonth(+e.target.value)} className={cx(FIELD, 'font-normal')}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map(mo => <option key={mo} value={mo}>{w.monthName(`2000-${String(mo).padStart(2, '0')}`)}</option>)}
            </select>
          </label>
        )}
      </div>
      {due > 28 && <p className="m-0 text-[14px] text-[#6b6150]">{w.tr('In shorter months it falls on the last day.')}</p>}
      {err && <p role="alert" className="m-0 text-[14px] font-semibold text-[#b3261e]">{err}</p>}
      <div className="flex gap-2">
        <Button variant="primary" className="min-h-11" onClick={save}>{w.tr('Save')}</Button>
        <Button variant="ghost" className="min-h-11 bg-transparent text-[#2a2418]" onClick={onDone}>{w.tr('Cancel')}</Button>
      </div>
      {guard.confirm}
    </div>
  );
}
