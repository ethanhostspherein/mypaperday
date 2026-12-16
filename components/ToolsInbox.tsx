'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownToLine, Pencil, Trash2 } from 'lucide-react';
import { Button, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { CatTag } from './MoneyCards';
import { useMoneyWords } from './MoneyWords';
import { RupeeInput, useDiscard } from './MoneyArt';
import { DeskObject, EmptyState, FIELD, InTray, PAPER, PhotoElsewhere, ToolShell } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import { addSpend, deleteSpend, formatRupees, parseRupees, useMoney } from '@/lib/money';
import { MEAL_LOG } from '@/lib/meals';
import {
  addInboxItem, addMealEntry, dayOf, defaultSort, guessCat, guessMeal, guessPaise, INBOX, INBOX_MAX, inboxItems, inboxMealEntry,
  removeInboxItem, removeMealEntry, restoreAt, updateInboxText, withoutAmount, type InboxItem, type MealSlotName,
} from '@/lib/tools';

/*
 * The Inbox (/tools/inbox): a wooden in-tray. Drop anything in the moment it comes to you; later,
 * Sort turns a slip into a spend (Money), an undated note (Notes) or a meal (the meal log, with no
 * calories guessed). A sorted slip leaves the tray, with Undo. Photos dropped in on the phone stay there.
 */

const SLOTS: MealSlotName[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const SLOT_NAME: Record<MealSlotName, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

export function InboxView() {
  const w = useToolsWords();
  const { ready } = usePlanner();
  const items = inboxItems(INBOX.use());
  const add = useRef<HTMLTextAreaElement>(null);
  return (
    <ToolShell title="Inbox" tip="inbox" count={ready && items.length ? items.length : undefined} wide={false}
      sub={ready ? (items.length ? w.tr('Oldest first. Sort them when you have a minute.') : undefined) : undefined}>
      {!ready ? <div className="min-h-[50vh]" /> : (
        <div className="grid gap-6">
          <QuickAdd inputRef={add} />
          {items.length ? (
            <InTray label={w.tr('Inbox')}>
              <ul className="m-0 grid list-none gap-3 p-0">
                <AnimatePresence initial={false}>
                  {items.map((it, i) => <Slip key={it.id} item={it} index={i} />)}
                </AnimatePresence>
              </ul>
            </InTray>
          ) : (
            <EmptyState art={<DeskObject kind="inbox" />} title={w.tr('All sorted')} body={w.tr('The tray is empty. Drop the next thing in whenever it comes to you.')}>
              <Button variant="primary" className="min-h-11 px-5 text-[16px]" onClick={() => add.current?.focus()}>{w.tr('Drop something in')}</Button>
            </EmptyState>
          )}
        </div>
      )}
    </ToolShell>
  );
}

/* ------------------------------------------------------------------ dropping something in */

function QuickAdd({ inputRef }: { inputRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const w = useToolsWords();
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const guard = useDiscard(!!text.trim());
  const left = INBOX_MAX - text.length;
  const drop = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) { setSaid(w.tr('Type something first.')); inputRef.current?.focus(); return; }
    INBOX.set(s => addInboxItem(s, text, Date.now()));
    setText('');
    setSaid(w.tr('In the tray.'));
    inputRef.current?.focus();
  };
  return (
    <form onSubmit={drop} className={cx(PAPER, 'relative rounded-[4px] p-4 shadow-[0_1px_1px_#0003,0_10px_18px_-12px_#0007] ring-1 ring-[#e3dccb] max-[640px]:p-3')}>
      <label htmlFor="inbox-add" className="mb-1.5 block text-[16px] font-bold">{w.tr('What’s on your mind?')}</label>
      <textarea id="inbox-add" ref={inputRef} value={text} maxLength={INBOX_MAX} rows={2}
        onChange={e => { setText(e.target.value); setSaid(''); }}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); drop(); } }}
        placeholder={w.tr('₹450 lunch, call the plumber, idli for breakfast…')}
        aria-describedby="inbox-add-note"
        className={cx(FIELD, 'block w-full resize-y py-2.5 text-[17px] leading-snug')} />
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" variant="primary" className="min-h-11 px-5 text-[16px]"><ArrowDownToLine size={18} aria-hidden />{w.tr('Drop in')}</Button>
        <p id="inbox-add-note" role="status" className="m-0 text-[15px] text-[#5d5440]">
          {said || (left <= 60 ? w.f('{n} letters left', { n: left }) : w.tr('Press Enter to drop it in.'))}
        </p>
      </div>
      {guard.confirm}
    </form>
  );
}

/* ------------------------------------------------------------------ one slip in the tray */

function Slip({ item, index }: { item: InboxItem; index: number }) {
  const w = useToolsWords();
  const { showToast } = usePlanner();
  const [mode, setMode] = useState<'idle' | 'sort' | 'edit'>('idle');
  const sortBtn = useRef<HTMLButtonElement>(null);
  const when = new Date(item.createdAt || Date.now());
  const close = () => { setMode('idle'); requestAnimationFrame(() => sortBtn.current?.focus()); };
  const throwAway = () => {
    INBOX.set(s => removeInboxItem(s, item.id));
    showToast(w.tr('Thrown away'), { label: w.tr('Undo'), run: () => INBOX.set(s => restoreAt(s, item.raw, index)) });
  };
  return (
    <motion.li layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      style={{ rotate: `${index % 3 === 0 ? -0.5 : index % 3 === 1 ? 0.4 : -0.2}deg` }}
      className={cx(PAPER, 'rounded-[2px] px-4 py-3 shadow-[0_1px_1px_#0004,0_6px_10px_-6px_#0009] max-[640px]:px-3')}>
      {mode === 'edit' ? (
        <EditWords item={item} onDone={close} />
      ) : (
        <>
          <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
            <div className="min-w-0 flex-1 basis-[14rem]">
              {item.text.trim() && <p className="m-0 font-hand text-[20px] leading-snug font-bold break-words whitespace-pre-wrap text-[#1f2b4d]">{item.text}</p>}
              {item.hasPhoto && <PhotoElsewhere className="mt-1.5" />}
              <p className="m-0 mt-1 text-[14px] text-[#6b6150] tabular-nums">{w.f('Dropped in {when}', { when: `${w.dayName(dayOf(when.getTime()))}, ${when.toLocaleTimeString(w.locale, { hour: 'numeric', minute: '2-digit' })}` })}</p>
            </div>
            {mode === 'idle' && (
              <div className="flex flex-none flex-wrap items-center gap-2">
                <Button ref={sortBtn} variant="primary" className="min-h-11 px-5" onClick={() => setMode('sort')}>{w.tr('Sort')}</Button>
                <Button variant="icon" aria-label={w.f('Change the words of “{text}”', { text: item.text || w.tr('Photo') })} title={w.tr('Change the words')} onClick={() => setMode('edit')}><Pencil size={17} aria-hidden /></Button>
                <Button variant="icon" aria-label={w.f('Throw away “{text}”', { text: item.text || w.tr('Photo') })} title={w.tr('Throw away')} onClick={throwAway}><Trash2 size={17} aria-hidden /></Button>
              </div>
            )}
          </div>
          {mode === 'sort' && <SortPanel item={item} index={index} onCancel={close} />}
        </>
      )}
    </motion.li>
  );
}

function EditWords({ item, onDone }: { item: InboxItem; onDone: () => void }) {
  const w = useToolsWords();
  const [text, setText] = useState(item.text);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim() && !item.hasPhoto) return;
    INBOX.set(s => updateInboxText(s, item.id, text));
    onDone();
  };
  return (
    <form onSubmit={save} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onDone(); } }} className="grid gap-2">
      <label className="grid gap-1.5 text-[15px] font-bold">{w.tr('Change the words')}
        <textarea ref={ref} value={text} maxLength={INBOX_MAX} rows={2} onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); } }}
          className={cx(FIELD, 'block w-full resize-y py-2 font-normal')} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" className="min-h-11 px-5">{w.tr('Save')}</Button>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ sorting a slip */

type As = 'expense' | 'note' | 'meal';

function SortPanel({ item, index, onCancel }: { item: InboxItem; index: number; onCancel: () => void }) {
  const w = useToolsWords();
  const mw = useMoneyWords();
  const money = useMoney();
  const { addNote, removeNote, showToast } = usePlanner();
  const id = useId();
  const hasWords = !!item.text.trim();
  const [as, setAs] = useState<As>(defaultSort(item));
  const guessed = guessPaise(item.text);
  const [amount, setAmount] = useState(guessed != null ? String(guessed / 100) : '');
  const [cat, setCat] = useState<string | null>(guessCat(item.text, money.cats));
  const [slot, setSlot] = useState<MealSlotName>(guessMeal(item.text, item.createdAt || Date.now()));
  const [err, setErr] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus(); }, []);
  const day = dayOf(item.createdAt || Date.now());
  const words = withoutAmount(item.text);

  const putBack = () => INBOX.set(s => restoreAt(s, item.raw, index));
  const save = () => {
    if (as === 'expense') {
      const paise = parseRupees(amount);
      if (paise == null) { setErr(mw.amountErr(amount)); return; }
      if (!cat) { setErr(w.tr('Tap what it was for.')); return; }
      const sp = addSpend(day, paise, cat, words || item.text.trim() || undefined);
      INBOX.set(s => removeInboxItem(s, item.id));
      showToast(w.f('{amt} · {cat} saved to Money', { amt: formatRupees(paise), cat: mw.catName(cat) }), { label: w.tr('Undo'), run: () => { deleteSpend(sp.id); putBack(); } });
      return;
    }
    if (!hasWords) { setErr(w.tr('This needs a few words first.')); return; }
    if (as === 'note') {
      const n = addNote({ text: item.text.trim(), date: '', time: '', color: 'yellow' });
      INBOX.set(s => removeInboxItem(s, item.id));
      showToast(w.tr('Saved to Notes'), { label: w.tr('Undo'), run: () => { removeNote(n.id); putBack(); showToast(w.tr('Back in the Inbox')); } });
      return;
    }
    const entry = { ...inboxMealEntry(item, Date.now()), meal: slot };
    MEAL_LOG.set(l => addMealEntry(l, day, entry) as never);
    INBOX.set(s => removeInboxItem(s, item.id));
    showToast(w.f('Added to {meal}', { meal: w.tr(SLOT_NAME[slot]) }), { label: w.tr('Undo'), run: () => { MEAL_LOG.set(l => removeMealEntry(l, day, entry.id) as never); putBack(); } });
  };

  const OPTIONS: { v: As; label: string; hint: string }[] = [
    { v: 'expense', label: w.tr('A spend'), hint: w.tr('Saved to Money') },
    { v: 'note', label: w.tr('A note'), hint: hasWords ? w.tr('Pinned to Notes, with no date') : w.tr('Needs a few words first') },
    { v: 'meal', label: w.tr('A meal'), hint: hasWords ? w.tr('Added to what you ate') : w.tr('Needs a few words first') },
  ];
  const onKey = (e: React.KeyboardEvent) => {
    const i = OPTIONS.findIndex(o => o.v === as);
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const to = OPTIONS[(i + step + OPTIONS.length) % OPTIONS.length].v;
    setAs(to); setErr('');
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  };

  return (
    <div ref={box} className="mt-3 grid gap-3 border-t border-dashed border-[#d8cfb5] pt-3"
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onCancel(); } }}>
      <p id={`${id}-q`} className="m-0 text-[16px] font-bold">{w.tr('Save this as')}</p>
      <div role="radiogroup" aria-labelledby={`${id}-q`} onKeyDown={onKey} className="grid grid-cols-3 gap-2 max-[520px]:grid-cols-1">
        {OPTIONS.map(o => (
          <button key={o.v} type="button" role="radio" aria-checked={as === o.v} tabIndex={as === o.v ? 0 : -1}
            onClick={() => { setAs(o.v); setErr(''); }}
            className={cx('grid min-h-14 cursor-pointer gap-0.5 rounded-[8px] px-3 py-2 text-left ring-1 transition-[box-shadow,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a78]',
              as === o.v ? 'bg-[#eaf1f6] ring-2 ring-[#2c4a78] shadow-[inset_0_1px_2px_#0000001a]' : 'bg-[linear-gradient(180deg,#fffaf0,#f3ead3)] ring-[#d4c7a3] shadow-[0_1px_0_#fff_inset,0_1px_2px_#0000002e]')}>
            <span className="text-[16px] font-bold text-[#2a2418]">{o.label}</span>
            <span className="text-[13px] leading-snug text-[#5d5440]">{o.hint}</span>
          </button>
        ))}
      </div>

      {as === 'expense' && (
        <div className="grid gap-3">
          <div className="grid max-w-[16rem] gap-1.5 text-[15px] font-semibold">
            {w.tr('How much?')}
            <RupeeInput value={amount} onChange={v => { setAmount(v); setErr(''); }} label={w.tr('Amount in rupees')} invalid={!!err && parseRupees(amount) == null} describedBy={`${id}-err`} onEnter={save} />
          </div>
          <div className="grid gap-1.5">
            <span className="text-[15px] font-semibold">{w.tr('What was it for?')}</span>
            <div className="flex flex-wrap gap-2">
              {money.cats.map(c => <CatTag key={c} selected={cat === c} onClick={() => { setCat(c); setErr(''); }}>{mw.catName(c)}</CatTag>)}
            </div>
          </div>
          <p className="m-0 text-[14px] text-[#5d5440]">{w.f('Written down for {day}', { day: w.dayName(day) })}</p>
        </div>
      )}
      {as === 'note' && hasWords && (
        <p className="m-0 max-w-[30rem] rounded-[2px] bg-[#ffe47a] px-3 py-2 font-hand text-[18px] leading-snug font-bold text-[#3b3122] shadow-[0_1px_2px_#0003]">{item.text}</p>
      )}
      {as === 'meal' && hasWords && (
        <div className="grid gap-1.5">
          <span className="text-[15px] font-semibold">{w.f('“{food}” for', { food: words || item.text.trim() })}</span>
          <div className="flex flex-wrap gap-2">
            {SLOTS.map(s => <CatTag key={s} selected={slot === s} onClick={() => setSlot(s)}>{w.tr(SLOT_NAME[s])}</CatTag>)}
          </div>
          <p className="m-0 text-[14px] text-[#5d5440]">{w.f('Added to what you ate on {day}', { day: w.dayName(day) })}</p>
        </div>
      )}

      <p id={`${id}-err`} role="alert" className={cx('m-0 text-[15px] font-semibold text-[#b3261e]', !err && 'sr-only')}>{err}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" className="min-h-11 px-5 text-[16px]" disabled={as !== 'expense' && !hasWords} onClick={save}>{w.tr('Save and take out of the tray')}</Button>
        <Button variant="ghost" className="min-h-11" onClick={onCancel}>{w.tr('Cancel')}</Button>
      </div>
    </div>
  );
}
