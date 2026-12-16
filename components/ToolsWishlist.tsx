'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Trash2, Undo2 } from 'lucide-react';
import { Button, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { CatTag } from './MoneyCards';
import { RubberStamp, RupeeInput, useDiscard } from './MoneyArt';
import { useMoneyWords } from './MoneyWords';
import { DeskObject, EmptyState, FIELD, PriceTag, ToolShell } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import { formatRupees, parseRupees, useMoney } from '@/lib/money';
import { celebrate } from '@/lib/celebrate';
import { addWish, removeWish, restoreAt, updateWish, WISH_CATS, WISH_NAME_MAX, WISHLIST, wishes, wishProgress, type Wish } from '@/lib/tools';

/*
 * Wishlist (/tools/wishlist): what you wish for, each on a shop price tag. A wish can be linked to a
 * savings jar from Money; its progress is the jar's savings against the wish's price (or the jar's own
 * target when the wish has no price). "Got it" stamps the tag. Saved in mypaperday.wishlist.v1; the
 * price is whole rupees there (Money keeps paise), and the jar is never changed from here.
 */

const JAR_SELECT = 'min-h-11 rounded-xl bg-[#fffdf6] px-3 text-[15px] text-[#2a2418] shadow-[inset_0_2px_4px_#0000001a] ring-1 ring-[#d6cbaa] outline-none focus:ring-2 focus:ring-[#2c4a78] [color-scheme:light]';

export function WishlistView() {
  const w = useToolsWords();
  const { ready } = usePlanner();
  const all = wishes(WISHLIST.use());
  const open = all.filter(x => !x.got);
  const got = all.filter(x => x.got);
  const [adding, setAdding] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <ToolShell title="Wishlist" tip="wishlist" count={ready && open.length ? open.length : undefined}
      actions={ready && all.length > 0 && !adding ? <Button ref={opener} variant="primary" className="min-h-11" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{w.tr('Add a wish')}</Button> : undefined}>
      {!ready ? <div className="min-h-[50vh]" /> : (
        <>
          {(adding || !all.length) && (all.length ? (
            <NewWish onDone={() => { setAdding(false); requestAnimationFrame(() => opener.current?.focus()); }} />
          ) : (
            <EmptyState art={<DeskObject kind="wishlist" />} title={w.tr('No wishes yet')} body={w.tr('Write down something you’d love one day: a book, a trip, a new kettle. Add its price if you know it.')}>
              <NewWish first />
            </EmptyState>
          ))}
          {open.length > 0 && (
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] items-start gap-x-6 gap-y-6 p-0">
              <AnimatePresence initial={false}>
                {open.map((x, i) => <motion.li key={x.id} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}><WishTag wish={x} index={i} /></motion.li>)}
              </AnimatePresence>
            </ul>
          )}
          {all.length > 0 && !open.length && <p className="m-0 text-[16px] text-mute">{w.tr('Every wish came true. Add the next one whenever you like.')}</p>}
          {got.length > 0 && (
            <section aria-labelledby="wish-got-h" className="mt-10">
              <h2 id="wish-got-h" className="m-0 mb-4 font-serif text-[1.25rem] font-semibold text-ink">{w.tr('Came true')}</h2>
              <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] items-start gap-5 p-0">
                {got.map((x, i) => <li key={x.id}><WishTag wish={x} index={i} /></li>)}
              </ul>
            </section>
          )}
        </>
      )}
    </ToolShell>
  );
}

function NewWish({ first, onDone }: { first?: boolean; onDone?: () => void }) {
  const w = useToolsWords();
  const mw = useMoneyWords();
  const money = useMoney();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [cat, setCat] = useState('');
  const [jar, setJar] = useState('');
  const [err, setErr] = useState<{ field: 'name' | 'price'; text: string } | null>(null);
  const guard = useDiscard(!first && !!(name.trim() || price.trim()));
  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!name.trim()) { setErr({ field: 'name', text: w.tr('What do you wish for? Type its name.') }); return; }
    let amt: number | null = null;
    if (price.trim()) {
      const p = parseRupees(price);
      if (p == null || p < 100) { setErr({ field: 'price', text: p == null ? mw.amountErr(price, 'Type a price, like 1,499, or leave it empty') : w.tr('Type a price of at least ₹1.') }); return; }
      amt = Math.round(p / 100);
    }
    WISHLIST.set(s => addWish(s, { name, amt, cat, jar: jar || null }, Date.now()));
    setName(''); setPrice(''); setCat(''); setJar('');
    onDone?.();
  };
  return (
    <form onSubmit={save} noValidate onKeyDown={e => { if (e.key === 'Escape' && onDone) { e.stopPropagation(); guard.ask(onDone); } }}
      className={cx('mb-8 grid gap-3 text-left', first ? 'mx-auto w-full max-w-[30rem]' : 'max-w-[44rem]')}>
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3 max-[520px]:grid-cols-1">
        <label className="grid gap-1.5 text-[15px] font-semibold text-ink">{w.tr('What do you wish for?')}
          <input autoFocus={!first} value={name} maxLength={WISH_NAME_MAX} onChange={e => { setName(e.target.value); setErr(null); }}
            placeholder={w.tr('A new kettle, Kashmir trip…')} aria-invalid={err?.field === 'name' || undefined} aria-describedby="wish-err" className={cx(FIELD, 'font-normal')} />
        </label>
        <div className="grid gap-1.5 text-[15px] font-semibold text-ink">{w.tr('Price (optional)')}
          <RupeeInput value={price} onChange={v => { setPrice(v); setErr(null); }} label={w.tr('Price in rupees (optional)')} invalid={err?.field === 'price'} describedBy="wish-err" onEnter={() => save()} />
        </div>
      </div>
      <div className="grid gap-1.5">
        <span className="text-[15px] font-semibold text-ink">{w.tr('Kind (optional)')}</span>
        <div className="flex flex-wrap gap-2">{WISH_CATS.map(c => <CatTag key={c} selected={cat === c} onClick={() => setCat(cat === c ? '' : c)}>{w.tr(c)}</CatTag>)}</div>
      </div>
      {money.goals.length > 0 ? (
        <label className="grid max-w-[24rem] gap-1.5 text-[15px] font-semibold text-ink">{w.tr('Saving for it in a jar? (optional)')}
          <select value={jar} onChange={e => setJar(e.target.value)} className={JAR_SELECT}>
            <option value="">{w.tr('No jar')}</option>
            {money.goals.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      ) : (
        <p className="m-0 text-[14px] text-mute">{w.tr('Saving up for it? Start a savings jar in')} <Link href="/money" className="font-semibold text-ink underline underline-offset-[3px]">{w.tr('Money')}</Link>{w.tr(', then link it here.')}</p>
      )}
      <p id="wish-err" role="alert" className={cx('m-0 text-[15px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]', !err && 'sr-only')}>{err?.text}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" className="min-h-11 px-5 text-[16px]">{w.tr('Add to wishlist')}</Button>
        {onDone && <Button type="button" variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>}
      </div>
      {guard.confirm}
    </form>
  );
}

export function WishTag({ wish: x, index }: { wish: Wish; index: number }) {
  const w = useToolsWords();
  const money = useMoney();
  const { showToast } = usePlanner();
  const pr = wishProgress(x, money);
  const btn = useRef<HTMLButtonElement>(null);
  const gotIt = () => {
    WISHLIST.set(s => updateWish(s, x.id, { got: true }));
    celebrate('confetti', { at: btn.current });
    showToast(w.f('“{name}” came true', { name: x.name }), { label: w.tr('Undo'), run: () => WISHLIST.set(s => updateWish(s, x.id, { got: false })) });
  };
  const del = () => {
    const all = WISHLIST.get() as unknown[];
    const i = all.findIndex(v => (v as { id?: string })?.id === x.id);
    const gone = all[i];
    WISHLIST.set(s => removeWish(s, x.id));
    showToast(w.f('Removed “{name}”', { name: x.name }), { label: w.tr('Undo'), run: () => WISHLIST.set(s => restoreAt(s, gone, i)) });
  };
  return (
    <motion.div style={{ rotate: `${index % 2 ? 0.8 : -0.9}deg` }} whileHover={{ rotate: index % 2 ? 1.4 : -1.6 }} transition={{ type: 'spring', bounce: 0, duration: 0.3 }} className="origin-left">
      <PriceTag tone={x.got ? 'kraft' : 'cream'}>
        <div className="relative">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-hand text-[24px] leading-tight font-bold break-words text-[#1f2b4d]">{x.name}</span>
            {x.amt != null && <span className="font-serif text-[20px] font-bold text-[#2a2418] tabular-nums">{formatRupees(x.amt * 100)}</span>}
          </div>
          {x.cat && <span className="mt-1 inline-block rounded-full bg-[#0000000f] px-2 py-0.5 text-[13px] font-semibold text-[#5d5440]">{w.tr(x.cat)}</span>}
          {pr && (
            <div className="mt-2">
              <span aria-hidden className="block h-[7px] overflow-hidden rounded-full bg-[#0000001a] shadow-[inset_0_1px_2px_#0003]">
                <span className="block h-full origin-left rounded-full bg-[#2f7a48] transition-transform duration-500 ease-out" style={{ transform: `scaleX(${pr.frac})` }} />
              </span>
              <p className="m-0 mt-1 text-[14px] text-[#4a3d26] tabular-nums">{w.f('{saved} of {of} saved in “{jar}”', { saved: formatRupees(pr.saved), of: formatRupees(pr.of), jar: pr.jarName })}</p>
            </div>
          )}
          {!x.got && money.goals.length > 0 && (
            <label className="mt-2 flex flex-wrap items-center gap-2 text-[14px] font-semibold text-[#4a3d26]">{w.tr('Jar')}
              <select value={pr ? x.jar ?? '' : ''} onChange={e => WISHLIST.set(s => updateWish(s, x.id, { jar: e.target.value }))} aria-label={w.f('Savings jar for “{name}”', { name: x.name })} className={cx(JAR_SELECT, 'min-w-0 flex-1 font-normal')}>
                <option value="">{w.tr('No jar')}</option>
                {money.goals.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {x.got ? (
              <Button variant="ghost" className="min-h-11" onClick={() => WISHLIST.set(s => updateWish(s, x.id, { got: false }))}><Undo2 size={16} aria-hidden />{w.tr('Not yet')}</Button>
            ) : (
              <Button ref={btn} variant="primary" className="min-h-11 px-5" onClick={gotIt}>{w.tr('I got it')}</Button>
            )}
            <Button variant="icon" aria-label={w.f('Remove “{name}”', { name: x.name })} title={w.tr('Remove')} onClick={del}><Trash2 size={17} aria-hidden /></Button>
          </div>
          <AnimatePresence>
            {x.got && (
              <motion.span aria-hidden initial={{ scale: 1.8, opacity: 0, rotate: -2 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.55, 0, 0.85, 0.35] }} className="pointer-events-none absolute top-[38%] right-4">
                <RubberStamp color="#b3261e" className="text-[17px]">{w.tr('Got it!')}</RubberStamp>
              </motion.span>
            )}
          </AnimatePresence>
          {x.got && <span className="sr-only">{w.tr('Got it!')}</span>}
        </div>
      </PriceTag>
    </motion.div>
  );
}

/**
 * The Wishlist section on Money › Savings: the wishes saved for in a jar, each tag with its progress,
 * and the way to the whole Wishlist. The same tags as /tools/wishlist.
 */
export function JarWishes() {
  const w = useToolsWords();
  const m = useMoney();
  const linked = wishes(WISHLIST.use()).filter(x => !x.got && wishProgress(x, m));
  return (
    <div className="grid gap-4">
      {linked.length ? (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] items-start gap-5 p-0">
          {linked.map((x, i) => <li key={x.id}><WishTag wish={x} index={i} /></li>)}
        </ul>
      ) : (
        <p className="m-0 text-[15px] text-mute">{w.tr('Link a wish to one of these jars to see how close it is.')}</p>
      )}
      <p className="m-0"><Link href="/tools/wishlist" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-acc-strong underline-offset-4 hover:underline">{w.tr('Open the Wishlist')}</Link></p>
    </div>
  );
}
