'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Pin, cx } from './ui';
import { createStore } from '@/lib/store';
import { useT } from '@/lib/i18n';

/*
 * A first-visit tip: a small yellow sticky note taped under a page's title, two or three plain
 * sentences on what the page is for. It shows once per page; "Got it" puts it away, and the "?"
 * beside the page title (PageHeader) brings it back. Which tips were put away is this device's own
 * note (mpd-local.tips), not synced: a new phone gets the tips again.
 */

export type TipId = 'money' | 'meals' | 'trips' | 'week' | 'month' | 'notes' | 'journal' | 'timer'
  | 'tools' | 'inbox' | 'lists' | 'projects' | 'people' | 'wishlist' | 'subscriptions' | 'rewards' | 'memories' | 'draw';

/** the words on each note; each is a key in lib/i18n.ts (PAGES_HI), and `help` is the anchor on /help */
export const TIPS: Record<TipId, { lines: string[]; help: string }> = {
  money: {
    lines: [
      'Type what you spent, then tap what it was for.',
      'Set a monthly budget to see what is left in the envelope.',
      'Add your bills, and we will remind you before they are due.',
    ],
    help: 'money',
  },
  meals: {
    lines: [
      'Tap + Add in any box to plan a meal.',
      'When the week is planned, make the grocery list in one tap.',
      'Tap a day’s name to mark it as a fasting day.',
    ],
    help: 'meals',
  },
  trips: {
    lines: [
      'Plan a trip with just a place and the dates.',
      'Each trip keeps its day-by-day plan, packing list, tickets and spending together.',
    ],
    help: 'trips',
  },
  week: {
    lines: [
      'Your week on two pages. Type in a day to add a note.',
      'Drag a note to move it to another day, and tick your habits at the bottom.',
    ],
    help: 'week',
  },
  month: {
    lines: [
      'Tap a day to see its notes and add new ones.',
      'Use the arrows by the month’s name to change month. You can put your own photo on any month.',
    ],
    help: 'month',
  },
  notes: {
    lines: [
      'Every note you jot down lands here.',
      'Drag notes anywhere on the board, or choose Grouped to see them by date. Notes with a date also show in Week and Month.',
    ],
    help: 'notes',
  },
  journal: {
    lines: [
      'Write one line about your day, add stickers, and watch your year fill with colour.',
      'Use the arrows to look back at earlier days.',
    ],
    help: 'journal',
  },
  timer: {
    lines: [
      'Pick a length and press Start.',
      'When the sand runs out, a bell rings and the minutes are saved to your day.',
    ],
    help: 'timer',
  },
  // the Tools pages (words in lib/i18n.ts, TOOLS_HI)
  tools: {
    lines: [
      'Small tools for everyday life, all on one desk.',
      'Tap any object to open it. The number on its label shows what is waiting.',
    ],
    help: 'tools',
  },
  inbox: {
    lines: [
      'Drop anything here the moment it comes to you: an amount, an idea, a meal.',
      'Later, tap Sort to turn it into a spend, a note or a meal.',
    ],
    help: 'tools',
  },
  lists: {
    lines: [
      'Make a list for anything: the market, a wedding, the weekend.',
      'Tick things off as you go, then clear the ticked ones.',
    ],
    help: 'tools',
  },
  projects: {
    lines: [
      'A project gathers the notes that carry its name.',
      'Tick a note here or in Week, and the folder fills up.',
    ],
    help: 'tools',
  },
  people: {
    lines: [
      'Keep the birthdays and plans of the people who matter.',
      'Coming up shows who to call, and how many days are left.',
    ],
    help: 'tools',
  },
  wishlist: {
    lines: [
      'Write down what you wish for, with its price if you know it.',
      'Link a wish to a savings jar to watch it come closer.',
    ],
    help: 'tools',
  },
  subscriptions: {
    lines: [
      'Your subscriptions are bills marked as subscriptions.',
      'See what they cost each month, all together.',
    ],
    help: 'tools',
  },
  rewards: {
    lines: [
      'Stickers you earn from what you really do.',
      'Tap an earned sticker to show it on your desk.',
    ],
    help: 'tools',
  },
  memories: {
    lines: [
      'A scrapbook of good days.',
      'On this day shows what you wrote on this date in earlier years.',
    ],
    help: 'tools',
  },
  draw: {
    lines: [
      'Draw with your finger or the mouse.',
      'Saved drawings also show on your Notes board.',
    ],
    help: 'tools',
  },
};

/** tip id → 1 once it was put away; on this device only */
const TIPS_SEEN = createStore<Record<string, 1>>('mpd-local.tips', {});

/** whether a page's tip is showing, and the two ways to change that */
export function useTip(id: TipId) {
  const seen = TIPS_SEEN.use();
  // the server (and the first paint) can't know what this device has seen: no tip until mounted
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return {
    shown: mounted && !seen[id],
    hide: () => TIPS_SEEN.set(s => ({ ...s, [id]: 1 })),
    show: () => TIPS_SEEN.set(s => { const next = { ...s }; delete next[id]; return next; }),
  };
}

/** the sticky note itself; PageHeader places it under the title */
export function FirstTip({ id, focusKey }: { id: TipId; focusKey?: number }) {
  const tip = useTip(id);
  const tr = useT();
  const still = useReducedMotion();
  const box = useRef<HTMLElement>(null);
  const got = useRef<HTMLButtonElement>(null);
  // brought back with "?": take the keyboard to it
  useEffect(() => { if (focusKey) requestAnimationFrame(() => got.current?.focus({ preventScroll: true })); }, [focusKey]);
  const { lines, help } = TIPS[id];
  return (
    <AnimatePresence initial={false}>
      {tip.shown && (
        <motion.aside
          ref={box}
          key="tip"
          id={`tip-${id}`}
          aria-label={tr('Tip')}
          initial={still ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.22, ease: [0.23, 1, 0.32, 1] } }}
          exit={{ opacity: 0, transition: { duration: 0.15, ease: 'easeOut' } }}
          className="relative z-[2] mt-5 w-full max-w-[34rem] origin-top-left print:hidden"
        >
          {/* a square of sticky-note paper, a touch crooked, its bottom corner curling off the page */}
          <div className={cx(
            'relative -rotate-[0.6deg] rounded-[2px] px-5 pt-5 pb-4 text-[#2a2418] max-[640px]:px-4',
            '[background:linear-gradient(170deg,#ffffff40,#fff0_45%),var(--grain),linear-gradient(180deg,#fff3b8,#fbe7a1)] [background-size:auto,240px_240px,auto]',
            'shadow-[0_1px_1px_#00000026,0_12px_18px_-12px_#5a4a1a80,inset_0_-1px_0_#0000000d]',
            'after:pointer-events-none after:absolute after:right-0 after:bottom-0 after:size-6 after:rounded-tl-[14px] after:bg-[linear-gradient(135deg,#0000_45%,#00000014_50%,#fffbe0_56%,#f4dc8c)] after:content-[""]',
          )}>
            <Pin color="#7cb9c4" className="left-[22%]! rotate-[-3deg]!" />
            <p className="m-0 font-hand text-[19px] leading-tight font-bold text-[#5b4413]">{tr('A quick tip')}</p>
            <div className="mt-1.5 grid gap-1 text-[16px] leading-relaxed">
              {lines.map(l => <p key={l} className="m-0">{tr(l)}</p>)}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <button ref={got} type="button" onClick={tip.hide}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-[linear-gradient(180deg,#fffdf6,#f6eccb)] px-4 text-[15px] font-semibold text-[#2a2418] shadow-[inset_0_1px_0_#fff,0_1px_2px_#0000002e,0_3px_6px_-3px_#0000003a] ring-1 ring-[#d8c88f] transition-transform duration-150 ease-out active:scale-[.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a78]">
                {tr('Got it')}
              </button>
              <Link href={`/help#${help}`} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-[#5b4413] underline underline-offset-[3px] hover:text-[#2a2418]">
                {tr('Learn more')}
              </Link>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
