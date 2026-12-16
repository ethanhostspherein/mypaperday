'use client';

import { forwardRef, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { Button, cx } from './ui';
import { useDialog } from '@/lib/useDialog';
import { guardedClose } from './MoneyArt';
import { useT } from '@/lib/i18n';

/*
 * The meal planner's objects, drawn as the real things: a printed kitchen menu card that you write
 * on in pen, recipe index cards, and a shopping list torn off a notepad. Like the money objects they
 * are paper in every theme (light, dark, Night glass): their colours are their own, and so is the ink.
 */

/** the ink people write in on these papers */
export const PEN = '#1f2b4d';
/** printed text on the menu card: a deep maroon */
export const PRINT = '#7a2e1f';

/** the focus ring on paper, the same in every theme */
export const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a78]';

/** a text box pressed into the paper */
export const PAPER_INPUT = cx(
  'min-h-11 w-full rounded-lg bg-[#fffdf6] px-3 text-[16px] text-[#2a2418] shadow-[inset_0_2px_4px_#0000001a] ring-1 ring-[#d6cbaa] outline-none',
  'placeholder:text-[#8a806b] focus:ring-2 focus:ring-[#2c4a78]',
);

/**
 * A small button printed on paper: card stock with a lit top edge, pressing in when tapped.
 * 'red' is for removing. A main action is the house primary Button (components/ui.tsx), not one of these.
 */
export const PaperButton = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'plain' | 'red' }>(
  function PaperButton({ tone = 'plain', className, type = 'button', ...p }, ref) {
    return (
      <button ref={ref} type={type} {...p}
        className={cx(
          'inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[15px] font-semibold transition-[transform,box-shadow] duration-150 active:not-disabled:translate-y-px disabled:cursor-default disabled:opacity-50',
          tone === 'plain' && 'bg-[linear-gradient(180deg,#fffdf7,#f1e9d4)] text-[#2a2418] shadow-[inset_0_1px_0_#fff,0_1px_2px_#0000002e,0_3px_6px_-3px_#0000003a] ring-1 ring-[#d4c7a3] active:not-disabled:shadow-[inset_0_1px_3px_#0003]',
          tone === 'red' && 'bg-[linear-gradient(180deg,#fffaf6,#f7e6dc)] text-[#a3231a] shadow-[inset_0_1px_0_#fff,0_1px_2px_#0003] ring-1 ring-[#c0281e80] active:not-disabled:shadow-[inset_0_1px_3px_#0003]',
          FOCUS, className,
        )} />
    );
  },
);

/* ------------------------------------------------------------------ the menu card */

/**
 * A printed menu card on heavy cream stock: a maroon double rule inset from the deckled edge, a
 * title in small capitals, and a little printed flourish. `children` is the menu itself.
 */
export function MenuCard({ title, sub, children, className, actions }: { title: string; sub?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <div className={cx('menu-card relative [filter:drop-shadow(0_1px_1px_#00000033)_drop-shadow(0_10px_14px_#00000026)]', className)}>
      {/* the card under it, a little turned, so it reads as a stack of stock and not a flat panel */}
      <div aria-hidden className="absolute inset-0 translate-x-[3px] translate-y-[4px] rotate-[0.6deg] rounded-[4px] bg-[#e9dfc6]" />
      <div className={cx(
        'relative rounded-[4px] p-[clamp(10px,2vw,18px)] text-[#2a2418]',
        '[background:radial-gradient(120%_80%_at_50%_0%,#fffdf5,#0000_70%),var(--grain),linear-gradient(180deg,#fbf5e6,#f2e8d0)] [background-size:auto,240px_240px,auto]',
        'shadow-[inset_0_1px_0_#ffffff,inset_0_0_0_1px_#0000000d]',
      )}>
        <div className="rounded-[2px] p-[3px] ring-2 ring-[#7a2e1f]/70">
          <div className="rounded-[1px] px-[clamp(8px,2vw,22px)] pt-4 pb-5 ring-1 ring-[#7a2e1f]/50">
            <header className="mb-4 grid justify-items-center gap-0.5 text-center">
              <Flourish />
              <h2 className="m-0 font-serif text-[clamp(22px,3.2vw,30px)] leading-tight font-semibold tracking-[0.08em] [:lang(hi)_&]:tracking-normal uppercase" style={{ color: PRINT }}>{title}</h2>
              {sub && <p className="m-0 text-[15px] font-semibold tracking-[0.06em] [:lang(hi)_&]:tracking-normal text-[#6b5444]">{sub}</p>}
            </header>
            {actions && <div className="mb-4 flex flex-wrap justify-center gap-2 print:hidden">{actions}</div>}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/** a printer's flourish: a leaf between two rules */
function Flourish() {
  return (
    <svg aria-hidden viewBox="0 0 120 14" width="120" height="14" fill="none" stroke={PRINT} strokeWidth="1.2" strokeLinecap="round" opacity=".8">
      <path d="M4 7h40M76 7h40" />
      <path d="M60 2c-5 0-9 2.4-11 5 2 2.6 6 5 11 5s9-2.4 11-5c-2-2.6-6-5-11-5Z" fill="#7a2e1f22" />
      <path d="M49 7h22" />
      <circle cx="46" cy="7" r="1.3" fill={PRINT} /><circle cx="74" cy="7" r="1.3" fill={PRINT} />
    </svg>
  );
}

/** a red rubber stamp pressed onto the menu: "Fasting" (व्रत) */
export function FastStamp({ className, small }: { className?: string; small?: boolean }) {
  const tr = useT();
  return (
    <span className={cx(
      'inline-flex items-center rounded-[5px] border-2 border-[#b3261e] font-extrabold tracking-[0.14em] [:lang(hi)_&]:tracking-normal text-[#b3261e] uppercase opacity-[.85] mix-blend-multiply',
      'shadow-[inset_0_0_0_2px_#b3261e22,0_0_0_1px_#b3261e55] [mask:radial-gradient(circle_at_30%_40%,#000_60%,#000c_75%,#0008)]',
      small ? 'px-1.5 text-[13px]' : 'px-2.5 py-0.5 text-[15px]',
      className,
    )}>
      {tr('Fasting')}
    </span>
  );
}

/* ------------------------------------------------------------------ recipe cards */

/**
 * A 5×3 recipe index card: white stock, a red rule under the title, faint blue lines, and a slight
 * turn so a row of them looks dealt onto the desk. `turn` is in degrees.
 */
export function RecipeCard({ children, turn = 0, className, label }: { children: React.ReactNode; turn?: number; className?: string; label?: string }) {
  return (
    <article aria-label={label} style={{ rotate: `${turn}deg` }}
      className={cx('recipe-card relative transition-[rotate,translate] duration-200 ease-out hover:rotate-0 focus-within:rotate-0 hover:-translate-y-0.5 [filter:drop-shadow(0_1px_1px_#00000030)_drop-shadow(0_6px_8px_#00000022)] motion-reduce:transition-none', className)}>
      <div className={cx(
        'relative min-h-[180px] rounded-[3px] px-4 pt-3 pb-4 text-[#2a2418]',
        // the red title rule, the blue lines, the card
        '[background:linear-gradient(180deg,#0000_44px,#d9534f99_44px,#d9534f99_46px,#0000_46px),repeating-linear-gradient(180deg,#0000_0,#0000_27px,#7fa6cf55_27px,#7fa6cf55_28px),var(--grain),linear-gradient(180deg,#fffffb,#f8f5ec)]',
        '[background-size:auto,100%_28px,240px_240px,auto] [background-position:0_0,0_46px,0_0,0_0] [background-repeat:no-repeat,repeat-y,repeat,no-repeat]',
      )}>
        {children}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ the shopping list */

/**
 * A long sheet torn off a shopping notepad: a glued top with its torn edge, a red margin line,
 * blue rules for writing on, and a curl of shadow at the foot.
 */
export function Notepad({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cx('notepad relative [filter:drop-shadow(0_1px_1px_#00000030)_drop-shadow(0_10px_12px_#00000024)] print:filter-none', className)}>
      {/* the gummed binding strip at the top */}
      <div aria-hidden className="relative h-5 rounded-t-[4px] bg-[linear-gradient(180deg,#c64a3a,#a8382b)] shadow-[inset_0_1px_0_#ffffff55,inset_0_-2px_3px_#0000003a] print:hidden" />
      <div className={cx(
        'relative rounded-b-[3px] pt-3 pb-6 pr-4 pl-12 text-[#2a2418] max-[400px]:pl-10',
        '[background:linear-gradient(90deg,#0000_34px,#e0787399_34px,#e0787399_36px,#0000_36px),repeating-linear-gradient(180deg,#0000_0,#0000_43px,#88aed655_43px,#88aed655_44px),var(--grain),linear-gradient(180deg,#fffef8,#fbf7ea)]',
        '[background-size:auto,100%_44px,240px_240px,auto] max-[400px]:[background:linear-gradient(90deg,#0000_26px,#e0787399_26px,#e0787399_28px,#0000_28px),repeating-linear-gradient(180deg,#0000_0,#0000_43px,#88aed655_43px,#88aed655_44px),var(--grain),linear-gradient(180deg,#fffef8,#fbf7ea)]',
        // the paper torn from the pad along the top
        '[mask:conic-gradient(from_-45deg_at_50%_6px,#000_90deg,#0000_0)_top/9px_6px_repeat-x,linear-gradient(#000,#000)_bottom/100%_calc(100%-6px)_no-repeat]',
        'print:[mask:none] print:[background:none]',
      )}>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the dialog */

/** a sheet over the page (a bottom sheet on phones), one below the toast so its Undo stays in reach */
export function MealSheet({ open, onClose, title, children, initialFocus }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; initialFocus?: () => HTMLElement | null | undefined;
}) {
  const box = useRef<HTMLDivElement>(null);
  const tr = useT();
  // a form inside with something typed in it asks "Discard this?" first
  const close = () => guardedClose(onClose);
  useDialog(box, { open, onClose: close, initialFocus });
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[69] grid place-items-center bg-[#1a160f66] p-3 backdrop-blur-[2px] max-[560px]:items-end max-[560px]:p-0"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
          <motion.div ref={box} role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="paper-grain grid max-h-[92dvh] w-full max-w-[560px] grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl bg-panel text-ink shadow-card max-[560px]:rounded-b-none">
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
              <h2 className="m-0 text-[17px] font-semibold">{title}</h2>
              <Button variant="icon" aria-label={tr('Close')} onClick={onClose} className="pointer-coarse:size-11"><X size={17} aria-hidden /></Button>
            </header>
            <div className="overflow-y-auto px-5 py-4 pb-[max(16px,env(safe-area-inset-bottom))] max-[560px]:px-3.5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
