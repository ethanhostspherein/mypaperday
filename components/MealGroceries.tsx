'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Printer, Share2, ShoppingBasket, Trash2, X } from 'lucide-react';
import { Button, Card, CardHeader, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { FOCUS, Notepad, PAPER_INPUT, PEN } from './MealArt';
import { useWeekActions } from './MealActions';
import { useMealWords } from './MealWords';
import { addGrocery, clearTicked, groceryText, groupGroceries, removeGrocery, toggleGrocery, useMealPlan, type Grocery } from '@/lib/meals';

/*
 * The shopping list: a sheet off a notepad, grouped by aisle (vegetables, dal and grains, dairy,
 * spices, other), with a box to tick as each thing goes in the bag. "Make grocery list" fills it
 * from the week's menu; you can add your own, clear what's ticked, and share or print it.
 */

/** a box drawn in pen; ticked with a hand-drawn tick */
function TickBox({ done, onToggle, label }: { done: boolean; onToggle: () => void; label: string }) {
  return (
    <button type="button" aria-pressed={done} aria-label={label} onClick={onToggle}
      className={cx('relative grid size-11 flex-none cursor-pointer place-items-center rounded-md -ml-2.5', FOCUS)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden>
        <path d="M3.5 4.2c5.6-.5 11.2-.6 16.8-.2.4 5.4.4 10.9.1 16.3-5.6.3-11.2.3-16.8 0-.4-5.4-.4-10.7-.1-16.1Z" stroke="#4a4436" strokeWidth="1.6" fill="#fffef8" />
        {done && <motion.path d="M6 12.5c1.6 1.2 3 3 4 5.2C12.6 11 15.6 7.2 21 3" stroke={PEN} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.22, ease: 'easeOut' }} />}
      </svg>
    </button>
  );
}

function Item({ g, onRemove }: { g: Grocery; onRemove: (g: Grocery) => void }) {
  const w = useMealWords();
  const still = useReducedMotion();
  return (
    <motion.li layout={!still} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30, transition: { duration: 0.18 } }}
      className="flex min-h-11 items-center gap-1">
      <TickBox done={g.done} onToggle={() => toggleGrocery(g.id)} label={w.f('Bought {item}', { item: g.name })} />
      <span className="min-w-0 flex-1 leading-tight">
        <span className={cx('relative font-hand text-[19px] font-bold [overflow-wrap:anywhere]', g.done && 'text-[#8a806b]')} style={g.done ? undefined : { color: PEN }}>
          {g.name}
          {/* struck through in pencil once it's in the bag */}
          {g.done && <span aria-hidden className="absolute top-[55%] right-[-3px] left-[-3px] h-[2px] -rotate-1 rounded bg-[#4a4436b3]" />}
        </span>
        {g.qty && <span className="ml-1.5 font-hand text-[17px] text-[#5d5440]">({g.qty})</span>}
        {g.from && <span className="block text-[14px] text-[#6b6150]">{w.f('for {dish}', { dish: g.from })}</span>}
      </span>
      <button type="button" onClick={() => onRemove(g)} aria-label={w.f('Remove {item}', { item: g.name })}
        className={cx('grid size-11 flex-none cursor-pointer place-items-center rounded-full text-[#8a7c62] hover:bg-[#b3261e12] hover:text-[#a3231a] print:hidden', FOCUS)}>
        <X size={16} aria-hidden />
      </button>
    </motion.li>
  );
}

export function GroceryCard({ monday }: { monday: string }) {
  const w = useMealWords();
  const plan = useMealPlan();
  const list = Array.isArray(plan.groceries) ? plan.groceries : [];
  const { showToast } = usePlanner();
  const acts = useWeekActions(monday);
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const nameInput = useRef<HTMLInputElement>(null);
  const makeBtn = useRef<HTMLButtonElement>(null);
  const groups = groupGroceries(list);
  const left = list.filter(g => !g.done).length;
  const ticked = list.length - left;

  const add = () => {
    if (!name.trim()) { nameInput.current?.focus(); return; }
    addGrocery(name, qty);
    setName(''); setQty('');
    nameInput.current?.focus();
  };
  const remove = (g: Grocery) => {
    const undo = removeGrocery(g.id);
    showToast(w.f('Removed {item}', { item: g.name }), { label: w.tr('Undo'), run: undo });
    nameInput.current?.focus();
  };
  const clear = () => {
    const r = clearTicked();
    if (r.n) showToast(r.n === 1 ? w.tr('Cleared 1 ticked thing') : w.f('Cleared {n} ticked things', { n: r.n }), { label: w.tr('Undo'), run: r.undo });
  };
  const share = async () => {
    const text = groceryText(list, w.tr('Grocery list'), a => w.aisleName(a));
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ title: w.tr('Grocery list'), text }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); showToast(w.tr('Copied the list. Paste it into WhatsApp or a message.')); }
    catch { showToast(w.tr('Couldn’t copy the list just now.')); }
  };

  return (
    <Card aria-labelledby="grocery-h" className="print:bg-white print:p-0 print:shadow-none print:ring-0">
      <CardHeader id="grocery-h" title={w.tr('Grocery list')} icon={ShoppingBasket}
        meta={list.length ? (left ? w.f('{n} to buy', { n: left }) : w.tr('All bought')) : undefined} />
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <Button ref={makeBtn} variant="primary" className="min-h-11" onClick={() => acts.groceries(makeBtn.current)}>
          <ShoppingBasket size={16} aria-hidden />{w.tr('Make grocery list for this week')}
        </Button>
      </div>

      <Notepad>
        <h3 className="m-0 mb-1 font-hand text-[24px] leading-[44px] font-bold" style={{ color: PEN }}>{w.tr('To buy')}</h3>
        {!list.length && (
          <p className="m-0 font-hand text-[18px] leading-[44px] text-[#5d5440]">{w.tr('Nothing on the list yet. Plan the week’s meals and make the list, or write things in below.')}</p>
        )}
        {groups.map(g => (
          <section key={g.aisle} aria-label={w.aisleName(g.aisle)}>
            <h4 className="m-0 h-11 pt-4 text-[14px] leading-none font-bold tracking-[0.12em] [:lang(hi)_&]:tracking-normal text-[#a3382c] uppercase">{w.aisleName(g.aisle)}</h4>
            <ul className="m-0 list-none p-0">
              <AnimatePresence initial={false}>
                {g.items.map(it => <Item key={it.id} g={it} onRemove={remove} />)}
              </AnimatePresence>
            </ul>
          </section>
        ))}

        <form className="mt-3 flex flex-wrap items-end gap-2 print:hidden" onSubmit={e => { e.preventDefault(); add(); }}>
          <label className="grid min-w-[150px] flex-[3] gap-1 text-[14px] font-semibold text-[#4a4436]">{w.tr('Add something')}
            <input ref={nameInput} value={name} onChange={e => setName(e.target.value)} placeholder={w.tr('Atta, soap, bread…')} className={PAPER_INPUT} enterKeyHint="done" />
          </label>
          <label className="grid min-w-[90px] flex-1 gap-1 text-[14px] font-semibold text-[#4a4436]">{w.tr('How much')}
            <input value={qty} onChange={e => setQty(e.target.value)} placeholder={w.tr('5 kg')} className={PAPER_INPUT} enterKeyHint="done" />
          </label>
          <Button type="submit" variant="primary" className="min-h-11">{w.tr('Add')}</Button>
        </form>
      </Notepad>

      {!!list.length && (
        <div className="mt-4 flex flex-wrap gap-2 print:hidden">
          <Button variant="ghost" className="min-h-11" onClick={share}><Share2 size={16} aria-hidden />{w.tr('Share')}</Button>
          <Button variant="ghost" className="min-h-11" onClick={() => window.print()}><Printer size={16} aria-hidden />{w.tr('Print')}</Button>
          <Button variant="ghost" className="min-h-11" onClick={clear} disabled={!ticked}><Trash2 size={16} aria-hidden />{w.tr('Clear ticked')}</Button>
        </div>
      )}
    </Card>
  );
}
