'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CloseIcon } from './Icons';
import { cx } from './ui';
import { InkTick, Strike } from './WeekEntry';
import { addDays, dateKey, parseKey } from '@/lib/dates';
import { t } from '@/lib/motion';

/** Goals and loose notes for one week, kept per week-start date (Monday, YYYY-MM-DD). */
const KEY = 'tackday.week.v1';
/** same-tab signal: the goals block and the notes block are separate components sharing one record */
const SYNC = 'tackday:week-page';

export type Goal = { id: string; text: string; done: boolean };
export type WeekPage = { goals: Goal[]; notes: string };
type Store = Record<string, WeekPage>;

const EMPTY: WeekPage = { goals: [], notes: '' };
const gid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function readStore(): Store {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Store;
  } catch {}
  return {};
}
export const readWeek = (week: string): WeekPage => {
  const p = readStore()[week];
  return p ? { goals: Array.isArray(p.goals) ? p.goals : [], notes: typeof p.notes === 'string' ? p.notes : '' } : EMPTY;
};

/** One week's goals and notes, read-only, kept in step with the diary (same tab or another). For the weekly review. */
export function useWeekPage(week: string): WeekPage {
  const [page, setPage] = useState<WeekPage>(EMPTY);
  useEffect(() => {
    setPage(readWeek(week));
    const on = (e: StorageEvent) => { if (e.key === KEY) setPage(readWeek(week)); };
    const same = (e: Event) => { if ((e as CustomEvent).detail === week) setPage(readWeek(week)); };
    addEventListener('storage', on);
    addEventListener(SYNC, same);
    return () => { removeEventListener('storage', on); removeEventListener(SYNC, same); };
  }, [week]);
  return page;
}

/** printed small-caps block heading, like a diary's "NOTES" */
export const Printed = ({ id, children, meta }: { id: string; children: React.ReactNode; meta?: React.ReactNode }) => (
  <header className="flex min-h-6 items-baseline gap-2 pt-2">
    <h2 id={id} className="m-0 text-[11px] font-semibold tracking-[0.16em] text-[var(--print)] uppercase">{children}</h2>
    {meta && <small className="ml-auto text-[11px] text-mute tabular-nums">{meta}</small>}
  </header>
);

export const RULED ='[background-attachment:local] [background-image:repeating-linear-gradient(to_bottom,transparent_0_29px,var(--rule)_29px_30px)]';

/**
 * One week's goals (part="goals") or loose notes (part="notes"), printed blocks at the foot of the pages.
 * Mounted only on the client (the week view waits for `ready`), and keyed by week by its parent leaf.
 */
export function WeekGoals({ week, part, className }: { week: string; part: 'goals' | 'notes'; className?: string }) {
  const [page, setPage] = useState<WeekPage>(() => readWeek(week));
  const [draft, setDraft] = useState('');
  const [said, setSaid] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const prevWeek = dateKey(addDays(parseKey(week), -7));
  const carry = part === 'goals' ? readWeek(prevWeek).goals.filter(g => !g.done) : [];
  const hid = `wg-${part}-${week}`;

  /** writes only this block's half of the record, so the two blocks never overwrite each other */
  const save = (patch: Partial<WeekPage>) => {
    const next = { ...readWeek(week), ...patch };
    setPage(next);
    const s = readStore();
    if (!next.goals.length && !next.notes.trim()) delete s[week];
    else s[week] = next;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    dispatchEvent(new CustomEvent(SYNC, { detail: week }));
  };

  // another block, another tab or the installed app wrote this week's page
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === KEY) setPage(readWeek(week)); };
    const same = (e: Event) => { if ((e as CustomEvent).detail === week) setPage(readWeek(week)); };
    addEventListener('storage', on);
    addEventListener(SYNC, same);
    return () => { removeEventListener('storage', on); removeEventListener(SYNC, same); };
  }, [week]);

  if (part === 'notes') {
    return (
      <section aria-labelledby={hid} className={cx('flex min-h-0 flex-col', className)}>
        <Printed id={hid}>Notes</Printed>
        <label className="flex min-h-0 flex-1 flex-col">
          <span className="sr-only">Notes for the week</span>
          <textarea value={page.notes} onChange={e => save({ notes: e.target.value })} rows={4} placeholder="Anything for the week…"
            className={cx('min-h-[90px] w-full flex-1 resize-none border-0 bg-transparent px-1 py-0 font-hand text-[20px] leading-[30px] font-semibold text-[var(--hand-ink)] placeholder:text-mute placeholder:opacity-70', RULED)} />
        </label>
      </section>
    );
  }

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const tx = draft.trim();
    if (!tx) return;
    save({ goals: [...page.goals, { id: gid(), text: tx, done: false }] });
    setDraft('');
    setSaid(`Goal added: ${tx}`);
  };
  const done = page.goals.filter(g => g.done).length;

  return (
    <section aria-labelledby={hid} className={cx('flex min-h-0 flex-col', className)}>
      <Printed id={hid} meta={page.goals.length > 0 ? `${done}/${page.goals.length}` : undefined}>Goals for the week</Printed>
      <div className={cx('min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]', RULED)}>
        <ul className="m-0 list-none p-0">
          <AnimatePresence initial={false}>
            {page.goals.map(g => (
              <motion.li
                key={g.id}
                layout="position"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: t.exit }}
                transition={{ ...t.base, layout: t.layout }}
                className="group flex min-h-[30px] items-center gap-2 pl-1"
              >
                <InkTick done={g.done} label={`Done: ${g.text}`}
                  onToggle={() => save({ goals: page.goals.map(x => (x.id === g.id ? { ...x, done: !x.done } : x)) })} />
                <span className={cx('min-w-0 flex-1 font-hand text-[20px] leading-[22px] font-semibold [overflow-wrap:anywhere] transition-colors',
                  g.done ? 'text-[color-mix(in_srgb,var(--hand-ink)_50%,transparent)]' : 'text-[var(--hand-ink)]')}>
                  <Strike on={g.done}>{g.text}</Strike>
                </span>
                <button
                  type="button"
                  aria-label={`Remove goal: ${g.text}`}
                  onClick={() => { save({ goals: page.goals.filter(x => x.id !== g.id) }); setSaid(`Goal removed: ${g.text}`); input.current?.focus(); }}
                  className="grid size-[30px] flex-none cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-mute opacity-0 transition-[opacity,background-color,color] duration-150 ease-out group-hover:opacity-100 hover:bg-soft hover:text-acc-strong focus-visible:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-70"
                >
                  <CloseIcon width={13} height={13} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <form onSubmit={add}>
          <input ref={input} value={draft} onChange={e => setDraft(e.target.value)} placeholder="+ a goal for the week" aria-label="New goal for this week"
            className="min-h-[30px] w-full border-0 bg-transparent py-0 pl-[29px] font-hand text-[19px] leading-[30px] font-semibold text-[var(--hand-ink)] placeholder:text-mute placeholder:opacity-70" />
        </form>
        {page.goals.length === 0 && carry.length > 0 && (
          <button type="button" className="ml-[29px] min-h-8 cursor-pointer border-0 bg-transparent p-0 text-[13px] text-mute underline underline-offset-[3px] hover:text-ink [@media(pointer:coarse)]:min-h-11"
            onClick={() => {
              save({ goals: carry.map(g => ({ ...g, id: gid() })) });
              setSaid(`Brought over ${carry.length} unfinished goal${carry.length > 1 ? 's' : ''} from last week`);
            }}>
            Bring over {carry.length} unfinished from last week
          </button>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
    </section>
  );
}
