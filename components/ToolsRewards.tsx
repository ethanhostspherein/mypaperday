'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { Sticker, ToolShell } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import { useJournal, useHabits } from '@/lib/tracking';
import { usePages } from '@/lib/journal';
import { useHealth } from '@/lib/health';
import { useRoutines } from '@/lib/wellbeing';
import { careDays, keepsakes, REWARDS, showKeepsake, shownKeepsake, type Keepsake, type KeepsakeId, type NoteLike } from '@/lib/tools';

/*
 * Rewards (/tools/rewards): a sheet of keepsake stickers, earned from what you really did. Whether one
 * is earned is worked out from the notes, health days, routines, journal and desk-plant care each
 * time; the only thing saved is which earned sticker you chose to show (mypaperday.rewards.v1 `show`).
 */

export const KEEPSAKE_WORDS: Record<KeepsakeId, { name: string; how: string; got: string }> = {
  firstseed: { name: 'First seed', how: 'Plan a note on a day.', got: 'You planned your first day.' },
  bookworm: { name: 'Bookworm', how: 'Read some pages on 5 days.', got: 'Pages read on 5 days.' },
  earlybird: { name: 'Early bird', how: 'Tick every step of your morning routine on one day.', got: 'A whole morning routine, ticked.' },
  storyteller: { name: 'Storyteller', how: 'Write in your journal on 10 days.', got: '10 days written in your journal.' },
  firstbloom: { name: 'First bloom', how: 'Care for your planner on 12 days: tick a note or a habit, or write a line.', got: 'Your desk plant flowered after 12 days of care.' },
};

/** the keepsakes, from the data on this device right now */
export function useKeepsakes(): Keepsake[] {
  const { notes, today } = usePlanner();
  const journal = useJournal();
  const pages = usePages();
  const health = useHealth();
  const routines = useRoutines();
  const habits = useHabits();
  return useMemo(() => {
    const ns = notes as unknown as NoteLike[];
    return keepsakes({ notes: ns, health, routines, journal, pages, careDays: today ? careDays(today, { journal, notes: ns, habits }) : 0 });
  }, [notes, today, journal, pages, health, routines, habits]);
}

export function RewardsView() {
  const w = useToolsWords();
  const { ready } = usePlanner();
  const all = useKeepsakes();
  const saved = REWARDS.use();
  const shown = shownKeepsake(saved, all);
  const earned = all.filter(k => k.earned).length;
  return (
    <ToolShell title="Rewards" tip="rewards" sub={ready ? w.f('{n} of {total} stickers earned', { n: earned, total: all.length }) : undefined}>
      {!ready ? <div className="min-h-[50vh]" /> : (
        <div className="grid items-start gap-8 min-[900px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          {/* the sticker sheet */}
          <section aria-labelledby="rw-sheet-h" className="relative rounded-[6px] p-6 text-[#2a2418] [background:var(--grain),linear-gradient(180deg,#fffefb,#f3efe4)] [background-size:240px_240px,auto] shadow-[0_1px_1px_#0003,0_14px_24px_-14px_#0008] ring-1 ring-[#e3dccb] max-[640px]:p-4">
            <h2 id="rw-sheet-h" className="m-0 mb-1 font-serif text-[1.25rem] font-semibold">{w.tr('Your sticker sheet')}</h2>
            <p className="m-0 mb-5 text-[15px] text-[#5d5440]">{earned ? w.tr('Tap an earned sticker to put it on show.') : w.tr('Every sticker is earned from what you really do. Here is how.')}</p>
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 p-0">
              {all.map((k, i) => {
                const words = KEEPSAKE_WORDS[k.id];
                const on = shown?.id === k.id;
                const body = (
                  <>
                    <span className={cx('grid place-items-center', !k.earned && 'text-[#9a8f7c]')}><Sticker id={k.id} earned={k.earned} size={92} tilt={k.earned ? (i % 2 ? 4 : -5) : 0} /></span>
                    <span className="mt-2 block text-[16px] font-bold">{w.tr(words.name)}</span>
                    <span className="mt-0.5 block text-[14px] leading-snug text-[#5d5440]">{w.tr(k.earned ? words.got : words.how)}</span>
                    {!k.earned && k.have > 0 && k.target > 1 && (
                      <span className="mt-1.5 flex items-center justify-center gap-2 text-[13px] font-semibold text-[#5d5440] tabular-nums">
                        <span aria-hidden className="relative h-[5px] w-14 overflow-hidden rounded-full bg-[#0000001a]"><span className="absolute inset-y-0 left-0 rounded-full bg-[#2f7a48]" style={{ width: `${(k.have / k.target) * 100}%` }} /></span>
                        {w.f('{n} of {total}', { n: k.have, total: k.target })}
                      </span>
                    )}
                    {on && <span className="mt-1.5 inline-block rounded-full bg-[#1f5a63] px-2.5 py-0.5 text-[13px] font-bold text-[#fffdf8]">{w.tr('On show')}</span>}
                  </>
                );
                return (
                  <li key={k.id} className="text-center">
                    {k.earned ? (
                      <button type="button" aria-pressed={on} onClick={() => REWARDS.set(s => showKeepsake(s, k.id))}
                        className={cx('w-full cursor-pointer rounded-[12px] border-0 bg-transparent p-2 text-[#2a2418] transition-colors hover:bg-[#0000000a] focus-visible:outline-2 focus-visible:outline-[#2c4a78]', on && 'bg-[#1f5a6314]')}>
                        {body}
                      </button>
                    ) : <div className="p-2">{body}</div>}
                  </li>
                );
              })}
            </ul>
          </section>
          {/* the one on show, stuck on a notebook cover */}
          <section aria-labelledby="rw-show-h" className="grid justify-items-center gap-3 text-center">
            <h2 id="rw-show-h" className="m-0 font-serif text-[1.25rem] font-semibold text-ink">{w.tr('On show')}</h2>
            <div className="relative grid aspect-[4/5] w-full max-w-[280px] place-items-center rounded-[6px_14px_14px_6px] [background:var(--grain),linear-gradient(160deg,#3a5a7a,#25405a)] [background-size:240px_240px,auto] shadow-[inset_8px_0_0_#1b3046,inset_10px_0_0_#ffffff1a,0_2px_2px_#0004,0_18px_30px_-16px_#000a]">
              {shown ? (
                <motion.div key={shown.id} initial={{ scale: 1.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}>
                  <Sticker id={shown.id} earned size={150} tilt={-6} />
                </motion.div>
              ) : (
                <p className="m-0 max-w-[14rem] font-hand text-[20px] leading-snug font-bold text-[#dce6f0]">{w.tr('Your first sticker goes here.')}</p>
              )}
            </div>
            {shown ? <p className="m-0 text-[16px] font-semibold text-ink">{w.tr(KEEPSAKE_WORDS[shown.id].name)}</p> : (
              <Link href="/today" className="btn-ink inline-flex min-h-11 items-center justify-center rounded-full bg-acc-strong px-5 text-[16px] font-semibold text-acc-ink no-underline hover:brightness-110">{w.tr('Plan something on Today')}</Link>
            )}
          </section>
        </div>
      )}
    </ToolShell>
  );
}
