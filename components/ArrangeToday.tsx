'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { ArrowDown, ArrowUp, EyeOff, LayoutList, MoreHorizontal, X } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { Button, cx } from './ui';
import { useDialog } from '@/lib/useDialog';
import { useT } from '@/lib/i18n';
import { t } from '@/lib/motion';
import {
  CARD_IDS, CARD_NAMES, DEFAULT_CARDS, TODAY, chosenCards, hideCard, moveCard, setCards, showCard, useToday, type CardId,
} from '@/lib/today';

/*
 * Arranging Today: a small menu on every card (move it, hide it), and a sheet that lists
 * every card with a show/hide switch and up/down buttons. The choice is saved in
 * mypaperday.today.v1, so the phone shows the same cards.
 */

const OPEN_EVENT = 'mypaperday:arrange';
export const openArrange = () => dispatchEvent(new Event(OPEN_EVENT));

/* ---------- drawn icons: a pen doodle for each card ---------- */

const INK = { stroke: '#26304d', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** A little ink drawing for a card, on a round paper sticker so it reads the same on light and dark pages. */
export function CardDoodle({ id, size = 36, className }: { id: CardId; size?: number; className?: string }) {
  return (
    <svg viewBox="-2 -2 44 44" width={size} height={size} fill="none" aria-hidden="true" className={cx('flex-none overflow-visible drop-shadow-[0_1px_1.5px_#0000004d]', className)}>
      <circle cx="20" cy="20" r="21" fill="#fffaf0" stroke="#00000014" />
      {DOODLES[id]}
    </svg>
  );
}

const DOODLES: Record<CardId, React.ReactNode> = {
  plan: <>
    <path d="M10 6.5h19.5c.8 0 1.4.6 1.4 1.4v25.6c0 .8-.6 1.3-1.4 1.3H10.3c-.8 0-1.3-.6-1.3-1.4V7.7c0-.7.4-1.2 1-1.2Z" fill="#fff8d6" {...INK} />
    <path d="M13 14.5h13.5M13 20.2h12M13 26h9" {...INK} strokeWidth={1.6} opacity={0.7} />
    <path d="M12.5 4.5v4M18.5 4.5v4M24.5 4.5v4" {...INK} />
  </>,
  habits: <>
    <path d="M8.5 10.2c0-1 .7-1.7 1.6-1.7h19.6c.9 0 1.6.8 1.6 1.7v19.5c0 1-.7 1.7-1.6 1.7H10.2c-1 0-1.7-.7-1.7-1.6Z" fill="#fffdf6" {...INK} />
    <path d="M13 20.5c2 1.3 3.6 3.4 4.8 6.6C20.6 19.5 25 14.3 34 8.5" {...INK} strokeWidth={3} />
  </>,
  water: <>
    <path d="M10.5 8h19l-2.4 24.2c-.1 1-.9 1.8-2 1.8h-10.3c-1 0-1.9-.8-2-1.8Z" fill="#fff" {...INK} />
    <path d="M12.6 18.5c2.2-1.4 4.4 1.2 6.6 0s4.4 1.3 6.6 0c.9-.5 1.5-.6 2-.5L26.4 31.9c-.1.6-.6 1.1-1.2 1.1H15c-.6 0-1.1-.5-1.2-1.1Z" fill="#a9d6e0" stroke="none" />
    <path d="M12.6 18.5c2.2-1.4 4.4 1.2 6.6 0s4.4 1.3 6.6 0" {...INK} strokeWidth={1.6} />
  </>,
  sleep: <>
    <path d="M25.5 7.5a12.5 12.5 0 1 0 8 19.8A10.5 10.5 0 0 1 25.5 7.5Z" fill="#f6e7b0" {...INK} />
    <path d="M30 8.5v4M28 10.5h4M33.5 16v2.6M32.2 17.3h2.6" {...INK} strokeWidth={1.6} />
  </>,
  meds: <>
    <g transform="rotate(-38 20 20)">
      <rect x="7" y="14" width="26" height="12" rx="6" fill="#fff" {...INK} />
      <path d="M20 14.2v11.6H13c-3.3 0-6-2.6-6-5.8s2.7-5.8 6-5.8Z" fill="#e7a7a0" stroke="none" />
      <rect x="7" y="14" width="26" height="12" rx="6" {...INK} />
      <path d="M20 14v12" {...INK} />
    </g>
  </>,
  money: <>
    <circle cx="20" cy="20" r="13" fill="#f3d58a" {...INK} />
    <circle cx="20" cy="20" r="9.8" {...INK} strokeWidth={1.2} opacity={0.6} />
    <path d="M15.5 14.5h9M15.5 18h9M17 14.5c4 0 5.5 1.3 5.5 3.5s-2 3.6-5.5 3.6l5.6 5.4" {...INK} strokeWidth={1.9} />
  </>,
  savings: <>
    <path d="M11 13.5h18l-1 19c0 .9-.8 1.5-1.7 1.5H13.6c-.9 0-1.6-.7-1.6-1.5Z" fill="#fff8ea" {...INK} />
    <path d="M10 10h20v3.5H10Z" fill="#c9b48a" {...INK} />
    <ellipse cx="17" cy="29" rx="3.6" ry="1.6" fill="#f3d58a" {...INK} strokeWidth={1.4} />
    <ellipse cx="23" cy="26.4" rx="3.6" ry="1.6" fill="#f3d58a" {...INK} strokeWidth={1.4} />
    <ellipse cx="18.5" cy="23.6" rx="3.6" ry="1.6" fill="#f3d58a" {...INK} strokeWidth={1.4} />
  </>,
  meals: <>
    <circle cx="20" cy="21" r="13.5" fill="#e9e4da" {...INK} />
    <circle cx="20" cy="21" r="10" {...INK} strokeWidth={1.2} opacity={0.5} />
    <circle cx="15" cy="18" r="3.6" fill="#f3c26b" {...INK} strokeWidth={1.6} />
    <circle cx="24.5" cy="17.5" r="3.6" fill="#e7a7a0" {...INK} strokeWidth={1.6} />
    <path d="M14 25.5c2.2 1.6 5 2.2 8 1.4" {...INK} strokeWidth={1.6} />
  </>,
  trip: <>
    <rect x="8" y="13" width="24" height="18" rx="3" fill="#d9a46b" {...INK} />
    <path d="M15.5 13v-3c0-1 .8-1.8 1.8-1.8h5.4c1 0 1.8.8 1.8 1.8v3" {...INK} />
    <path d="M14 13v18M26 13v18" {...INK} strokeWidth={1.6} />
    <circle cx="13" cy="33.5" r="1.6" fill="#26304d" /><circle cx="27" cy="33.5" r="1.6" fill="#26304d" />
  </>,
  steps: <>
    <path d="M13.5 6.5c2.6 0 3.8 3.2 3.6 7-.2 3.4-1.4 5.6-3.8 5.6s-3.8-2.5-3.8-6c0-3.6 1.4-6.6 4-6.6Z" fill="#e8dcc5" {...INK} />
    <path d="M10.8 21.6c1.6.6 3.6.6 5.2 0l-.3 3.2c-.2 1.5-1.2 2.3-2.4 2.3s-2.2-.9-2.4-2.4Z" fill="#e8dcc5" {...INK} />
    <path d="M26.5 12.5c2.6 0 4 3.1 4 6.6s-1.4 6-3.8 6-3.6-2.3-3.8-5.6c-.2-3.8 1-7 3.6-7Z" fill="#e8dcc5" {...INK} />
    <path d="M24 27.6c1.6.6 3.6.6 5.2 0l-.3 3.2c-.2 1.5-1.2 2.3-2.4 2.3s-2.2-.9-2.4-2.4Z" fill="#e8dcc5" {...INK} />
  </>,
  reading: <>
    <path d="M20 11.5c-3.4-2.6-8-3.2-13-2.4v21.4c5-.8 9.6-.2 13 2.4 3.4-2.6 8-3.2 13-2.4V9.1c-5-.8-9.6-.2-13 2.4Z" fill="#fffdf6" {...INK} />
    <path d="M20 11.5v21.4" {...INK} />
    <path d="M10.5 15c2.4-.3 4.6 0 6.4.9M10.5 20c2.4-.3 4.6 0 6.4.9M23.1 15.9c1.8-.9 4-1.2 6.4-.9" {...INK} strokeWidth={1.4} opacity={0.65} />
  </>,
  news: <>
    <path d="M9 9h20v21.5c0 1.4 1.1 2.5 2.5 2.5h-20C10 33 9 31.9 9 30.5Z" fill="#fbf6ea" {...INK} />
    <path d="M29 14h3.5v16.5c0 1.4-.6 2.5-1 2.5" {...INK} />
    <path d="M12.5 13.5h13" {...INK} strokeWidth={2.8} />
    <path d="M12.5 18.5h6M12.5 22h6M12.5 25.5h6M21.5 18.5h4v7h-4Z" {...INK} strokeWidth={1.4} opacity={0.75} />
  </>,
  checkin: <>
    <circle cx="20" cy="20" r="13" fill="#fbe3a6" {...INK} />
    <path d="M15.6 16.3v1.4M24.4 16.3v1.4" {...INK} strokeWidth={2.8} />
    <path d="M14 23c1.8 2.6 3.8 3.6 6 3.6s4.2-1 6-3.6" {...INK} />
  </>,
  routines: <>
    <path d="M7 27.5h26" {...INK} />
    <path d="M12.5 27.5a7.5 7.5 0 0 1 15 0Z" fill="#f6c77a" {...INK} />
    <path d="M20 9v4M10.2 13.6l2.6 2.6M29.8 13.6l-2.6 2.6M6 21h3M31 21h3" {...INK} />
    <path d="M11 32h18" {...INK} strokeWidth={1.4} opacity={0.6} />
  </>,
  focus: <>
    <path d="M11 6.5h18M11 33.5h18" {...INK} strokeWidth={2.8} />
    <path d="M13 6.5c0 6 2.4 9.4 7 13.5 4.6-4.1 7-7.5 7-13.5M13 33.5c0-6 2.4-9.4 7-13.5 4.6 4.1 7 7.5 7 13.5" fill="#fffaf0" {...INK} />
    <path d="M15.2 31.6c1.4-3.2 3-4.6 4.8-5.8 1.8 1.2 3.4 2.6 4.8 5.8Z" fill="#e3c27e" stroke="none" />
  </>,
  countdowns: <>
    <rect x="8" y="10" width="24" height="23" rx="2.5" fill="#fffdf6" {...INK} />
    <path d="M8 16.5h24" {...INK} />
    <path d="M8.2 12.4c0-1.3 1-2.4 2.3-2.4h19c1.3 0 2.3 1 2.3 2.4v4H8.2Z" fill="#e7a7a0" stroke="none" />
    <path d="M14 7v5.5M26 7v5.5" {...INK} />
    <path d="M17 22.5l3-1.5v8.5" {...INK} />
  </>,
  coach: <>
    <path d="M8 10.5c0-1.4 1.1-2.5 2.5-2.5h19c1.4 0 2.5 1.1 2.5 2.5v13c0 1.4-1.1 2.5-2.5 2.5H17l-6 5.5V26h-.5C9.1 26 8 24.9 8 23.5Z" fill="#fffdf6" {...INK} />
    <path d="M20 11.5l1.3 3.4 3.4 1.3-3.4 1.3-1.3 3.4-1.3-3.4-3.4-1.3 3.4-1.3Z" fill="#f3d58a" {...INK} strokeWidth={1.4} />
  </>,
};

/* ---------- the switch: a slider set into the paper ---------- */

function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange} disabled={disabled}
      className={cx(
        'relative h-11 w-[60px] flex-none cursor-pointer rounded-full border-0 bg-transparent p-0 disabled:cursor-not-allowed disabled:opacity-60',
      )}>
      <span aria-hidden className={cx(
        'absolute inset-x-0 top-1/2 h-[30px] -translate-y-1/2 rounded-full ring-1 transition-colors duration-200',
        'shadow-[inset_0_2px_4px_#0000003d,inset_0_-1px_0_#ffffff80]',
        on ? 'bg-[#4f9a66] ring-[#2f7a48]' : 'bg-[linear-gradient(180deg,#0000001a,#00000008)] ring-line',
      )} />
      <motion.span aria-hidden initial={false} animate={{ x: on ? 30 : 0 }} transition={t.spring}
        className="absolute top-1/2 left-[3px] -mt-3 size-6 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffffff,#ebe6dd_60%,#cfc8bb)] shadow-[0_2px_4px_-1px_#0007,inset_0_1px_0_#fff,inset_0_-2px_3px_#0000001f]" />
    </button>
  );
}

/* ---------- the menu on each card ---------- */

const rise: Variants = { hidden: { opacity: 0, y: 10 }, shown: { opacity: 1, y: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } } };

/**
 * Holds one Today card and puts a small menu button in its top-right corner (by the title).
 * `pad`: 'header' keeps the card's title row clear of the button; 'card' pads the whole card
 * (for cards without a title row); 'above' sets the button on a line above the card.
 */
export function CardFrame({ id, children, pad = 'header' }: { id: CardId; children: React.ReactNode; pad?: 'header' | 'card' | 'above' }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const { showToast } = usePlanner();
  const tr = useT();
  const today = useToday();
  const cards = chosenCards(today);
  const at = cards.indexOf(id);
  const name = tr(CARD_NAMES[id]);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus();
    const away = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const close = (refocus = true) => { setOpen(false); if (refocus) requestAnimationFrame(() => btn.current?.focus()); };
  const hide = () => {
    close(false);
    hideCard(id);
    showToast(`${name}: ${tr('hidden from Today')}`, { label: tr('Undo'), run: () => showCard(id, at) });
  };
  const onMenuKey = (e: React.KeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  };

  const ITEM = 'flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-3 text-left text-[15px] text-ink hover:bg-soft focus-visible:bg-soft disabled:cursor-default disabled:opacity-45';

  return (
    <motion.div variants={rise} className={cx('relative', open && 'z-30',
      pad === 'header' && '[&>section>header]:pr-10',
      pad === 'card' && '[&>section]:pr-16!',
      pad === 'above' && 'grid gap-1')}>
      <div className={cx(pad === 'above' ? 'relative flex justify-end' : 'absolute top-[15px] right-[12px] z-[2]')}>
        <button ref={btn} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`${tr('Card options')}: ${name}`}
          onClick={() => setOpen(o => !o)}
          className={cx(
            // a little embossed tab: drawn 34px, a 44px place to press
            'relative grid size-[34px] cursor-pointer place-items-center rounded-[10px] border-0 text-mute before:absolute before:-inset-[5px] before:content-[""]',
            'bg-[linear-gradient(180deg,#ffffff,color-mix(in_srgb,var(--soft)_70%,#e9e1d1))] shadow-[0_1px_2px_#0000001f,inset_0_1px_0_#fff,inset_0_-1px_1px_#0000000f] ring-1 ring-line/80',
            'transition-[color,transform] duration-150 hover:text-ink active:scale-95 dark:bg-[linear-gradient(180deg,#3a342b,#2a251e)] dark:shadow-[0_1px_2px_#0006]',
            open && 'text-ink',
          )}>
          <MoreHorizontal size={18} aria-hidden />
        </button>
        <AnimatePresence>
          {open && (
            <motion.div ref={menu} role="menu" aria-label={`${tr('Card options')}: ${name}`} onKeyDown={onMenuKey}
              initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, transition: t.exit }} transition={t.quick}
              className="paper-grain absolute top-[calc(100%+6px)] right-0 z-30 grid w-[236px] origin-top-right gap-0.5 rounded-xl bg-panel p-1.5 shadow-[0_2px_4px_#0000001a,0_14px_30px_-12px_#00000059] ring-1 ring-line">
              <button type="button" role="menuitem" className={ITEM} disabled={at <= 0} onClick={() => { moveCard(id, -1); close(); }}>
                <ArrowUp size={17} aria-hidden className="text-mute" />{tr('Move up')}
              </button>
              <button type="button" role="menuitem" className={ITEM} disabled={at < 0 || at >= cards.length - 1} onClick={() => { moveCard(id, 1); close(); }}>
                <ArrowDown size={17} aria-hidden className="text-mute" />{tr('Move down')}
              </button>
              <button type="button" role="menuitem" className={ITEM} disabled={cards.length <= 1} onClick={hide}>
                <EyeOff size={17} aria-hidden className="text-mute" />{tr('Hide this card')}
              </button>
              <hr className="my-1 border-0 border-t border-dashed border-line" />
              <button type="button" role="menuitem" className={ITEM} onClick={() => { close(false); openArrange(); }}>
                <LayoutList size={17} aria-hidden className="text-mute" />{tr('Arrange Today')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {children}
    </motion.div>
  );
}

/* ---------- the sheet ---------- */

/** The "Arrange Today" link at the foot of Today, and the sheet it opens. */
export function ArrangeToday({ available = CARD_IDS }: { available?: readonly CardId[] }) {
  const [open, setOpen] = useState(false);
  const tr = useT();
  useEffect(() => {
    const on = () => setOpen(true);
    addEventListener(OPEN_EVENT, on);
    return () => removeEventListener(OPEN_EVENT, on);
  }, []);
  return (
    <>
      <div className="flex justify-center pt-2">
        <button type="button" onClick={() => setOpen(true)}
          className={cx(
            // an index-card tab, lying on the desk
            'paper-grain inline-flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-0 bg-panel px-5 text-[15px] font-semibold text-ink',
            'shadow-[0_1px_2px_#00000014,0_6px_14px_-8px_#00000047] ring-1 ring-line/80 transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-card-hover active:translate-y-0',
          )}>
          <LayoutList size={18} aria-hidden className="text-acc-strong" />{tr('Arrange Today')}
        </button>
      </div>
      <ArrangeSheet open={open} onClose={() => setOpen(false)} available={available} />
    </>
  );
}

function ArrangeSheet({ open, onClose, available }: { open: boolean; onClose: () => void; available: readonly CardId[] }) {
  const box = useRef<HTMLDivElement>(null);
  useDialog(box, { open, onClose });
  const tr = useT();
  const today = useToday();
  const chosen = chosenCards(today);
  // the rows keep their places while the sheet is open: switching a card on or off never moves it
  const [order, setOrder] = useState<CardId[]>([]);
  useEffect(() => {
    if (!open) return;
    const now = chosenCards(TODAY.get());
    setOrder([...now, ...CARD_IDS.filter(id => !now.includes(id) && available.includes(id))]);
  }, [open, available]);

  const save = (rows: CardId[], shown: Set<CardId>) => setCards(rows.filter(id => shown.has(id)));
  const toggle = (id: CardId) => {
    const shown = new Set(chosen);
    if (shown.has(id)) { if (shown.size <= 1) return; shown.delete(id); } else shown.add(id);
    save(order, shown);
  };
  const move = (id: CardId, by: -1 | 1) => {
    const i = order.indexOf(id), j = i + by;
    if (j < 0 || j >= order.length) return;
    const rows = [...order];
    [rows[i], rows[j]] = [rows[j], rows[i]];
    setOrder(rows);
    save(rows, new Set(chosen));
    // the button pressed moved with its row: keep focus on it (or on the other arrow at the ends)
    requestAnimationFrame(() => {
      const el = box.current?.querySelector<HTMLButtonElement>(`[data-move="${id}:${by}"]`);
      (el && !el.disabled ? el : box.current?.querySelector<HTMLButtonElement>(`[data-move="${id}:${-by}"]`))?.focus();
    });
  };
  const reset = () => {
    setCards([...DEFAULT_CARDS]);
    setOrder([...DEFAULT_CARDS, ...CARD_IDS.filter(id => !DEFAULT_CARDS.includes(id) && available.includes(id))]);
  };

  const ARROW = 'grid size-11 flex-none cursor-pointer place-items-center rounded-[10px] border-0 bg-[linear-gradient(180deg,#ffffff,color-mix(in_srgb,var(--soft)_75%,#e6dece))] text-ink shadow-[0_1px_2px_#0000001f,inset_0_1px_0_#fff] ring-1 ring-line/80 active:scale-95 disabled:cursor-default disabled:opacity-35 disabled:shadow-none dark:bg-[linear-gradient(180deg,#3a342b,#2a251e)]';

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-[#1a160f66] p-3 backdrop-blur-[2px] max-[560px]:items-end max-[560px]:p-0"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div ref={box} role="dialog" aria-modal="true" aria-labelledby="arrange-title"
            initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={t.spring}
            className="paper-grain grid max-h-[90dvh] w-full max-w-[540px] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-2xl bg-panel shadow-[0_24px_60px_-20px_#0009] max-[560px]:rounded-b-none">
            <header className="flex items-start justify-between gap-3 border-b border-line px-5 pt-4 pb-3">
              <div>
                <h2 id="arrange-title" className="m-0 text-[20px] font-semibold">{tr('Arrange Today')}</h2>
                <p className="m-0 mt-1 text-[15px] text-mute">{tr('Choose the cards you want on Today, and their order.')}</p>
              </div>
              <Button variant="icon" aria-label={tr('Close')} onClick={onClose} className="size-11! flex-none"><X size={18} /></Button>
            </header>
            <ul className="m-0 grid list-none gap-2 overflow-y-auto p-4 [scrollbar-width:thin]" aria-label={tr('Cards')}>
              {order.map((id, i) => {
                const on = chosen.includes(id);
                const name = tr(CARD_NAMES[id]);
                return (
                  <motion.li key={id} layout transition={t.spring}
                    className={cx(
                      // each card is an index card in a box: shown ones sit up, hidden ones lie flatter and paler
                      'flex min-h-[64px] items-center gap-3 max-[420px]:gap-2 rounded-xl px-3 py-2 ring-1 transition-[background-color,box-shadow] duration-200',
                      on ? 'bg-panel shadow-[0_1px_2px_#00000014,0_6px_12px_-8px_#0000004d] ring-line' : 'bg-soft/70 ring-line/60',
                    )}>
                    <CardDoodle id={id} size={36} className={cx('max-[420px]:hidden', !on && 'opacity-55 grayscale-[.4]')} />
                    <div className="min-w-0 flex-1">
                      <p className={cx('m-0 truncate text-[16px] font-semibold', on ? 'text-ink' : 'text-mute')}>{name}</p>
                      <p className="m-0 text-[14px] text-mute">{on ? tr('Shown') : tr('Hidden')}</p>
                    </div>
                    <Switch on={on} onChange={() => toggle(id)} label={`${tr('Show on Today')}: ${name}`} disabled={on && chosen.length <= 1} />
                    <button type="button" data-move={`${id}:-1`} className={ARROW} aria-label={`${tr('Move up')}: ${name}`} disabled={i === 0} onClick={() => move(id, -1)}>
                      <ArrowUp size={18} aria-hidden />
                    </button>
                    <button type="button" data-move={`${id}:1`} className={ARROW} aria-label={`${tr('Move down')}: ${name}`} disabled={i === order.length - 1} onClick={() => move(id, 1)}>
                      <ArrowDown size={18} aria-hidden />
                    </button>
                  </motion.li>
                );
              })}
            </ul>
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]">
              <Button variant="link" onClick={reset} className="text-[15px]!">{tr('Back to the simple set')}</Button>
              <Button variant="primary" onClick={onClose} className="min-h-12 px-6 text-[16px]">{tr('Done')}</Button>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

