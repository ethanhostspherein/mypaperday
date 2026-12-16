'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlanner } from './PlannerProvider';
import { CloseIcon } from './Icons';
import { cx } from './ui';
import { InkTick } from './WeekEntry';
import { HABITS, addHabit, byData, doneOn, removeHabit, renameHabit, streak, ticked, toggleTick, useHabits, type Habit } from '@/lib/tracking';
import { useHealth } from '@/lib/health';
import { useWater } from '@/lib/wellbeing';
import { WEEKDAYS, dateKey } from '@/lib/dates';
import { t } from '@/lib/motion';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** every row is one ruled line: 30px on the page rhythm, 40px where fingers tap */
const ROW = 'h-[30px] border-b border-[var(--rule)] [@media(pointer:coarse)]:h-10';
/** a day column: room for the box, wider where fingers tap */
const COL = 'w-[30px] p-0 text-center max-[601px]:w-[28px] min-[601px]:[@media(pointer:coarse)]:w-10';
const TODAY_COL = 'bg-[color-mix(in_srgb,var(--acc)_9%,transparent)]';
const HAND = 'font-hand text-[19px] leading-[30px] font-semibold text-[var(--hand-ink)]';

/**
 * A printed diary tracker for the week: one row per habit, a box per day that takes a hand-drawn tick.
 * Arrow keys move between boxes (one tab stop for the whole grid of ticks), Space ticks.
 * Days after today can't be ticked yet. Names rename in place; removing one offers Undo.
 */
export function HabitTracker({ days, className }: { days: Date[]; className?: string }) {
  const { today, showToast } = usePlanner();
  const state = useHabits();
  useHealth(); useWater(); // data-linked habits tick themselves when these change
  const list = state.list;
  const keys = days.map(dateKey);
  const week = keys[0];
  const upto = keys[6] < today ? keys[6] : today;
  const open = keys.map(k => k <= today);
  const todayCol = keys.indexOf(today);
  const lastOpen = open.lastIndexOf(true);
  const hid = `habits-${week}`;

  const table = useRef<HTMLTableElement>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const [cur, setCur] = useState<[number, number] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [said, setSaid] = useState('');

  // the one tick box in the tab order: the last one used, else today's (or the week's last open day) on the first row
  const home: [number, number] | null = lastOpen < 0 || !list.length ? null : [0, todayCol >= 0 ? todayCol : lastOpen];
  const roving = cur && cur[0] < list.length && open[cur[1]] ? cur : home;

  const focusCell = (r: number, c: number) => {
    setCur([r, c]);
    table.current?.querySelector<HTMLElement>(`[data-cell="${r}-${c}"]`)?.focus();
  };

  const onKey = (r: number, c: number) => (e: React.KeyboardEvent<HTMLButtonElement>) => {
    let nr = r, nc = c;
    if (e.key === 'ArrowRight') { nc = c + 1; while (nc <= 6 && !open[nc]) nc++; }
    else if (e.key === 'ArrowLeft') { nc = c - 1; while (nc >= 0 && !open[nc]) nc--; }
    else if (e.key === 'ArrowDown') nr = r + 1;
    else if (e.key === 'ArrowUp') nr = r - 1;
    else if (e.key === 'Home') nc = open.indexOf(true);
    else if (e.key === 'End') nc = lastOpen;
    else return;
    e.preventDefault();
    if (nr < 0 || nr >= list.length || nc < 0 || nc > 6 || !open[nc]) return;
    focusCell(nr, nc);
  };

  const tick = (h: Habit, i: number) => {
    const was = ticked(state, keys[i], h.id);
    toggleTick(keys[i], h.id);
    setSaid(`${h.name}, ${WEEKDAYS[i]} ${days[i].getDate()}, ${was ? 'not done' : 'done'}`);
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draft.trim();
    if (!name) return;
    addHabit(name);
    setDraft('');
    setSaid(`Habit added: ${name}`);
  };

  const commitRename = (h: Habit, value: string) => {
    setEditing(null);
    const name = value.trim();
    if (name && name !== h.name) { renameHabit(h.id, name); setSaid(`Renamed ${h.name} to ${name}`); }
    requestAnimationFrame(() => table.current?.querySelector<HTMLElement>(`[data-habit="${h.id}"]`)?.focus());
  };

  const remove = (h: Habit, at: number) => {
    // keep the days it was ticked, so Undo puts the row back exactly as it was
    const tickedOn = Object.entries(HABITS.get().ticks).filter(([, ids]) => ids.includes(h.id)).map(([k]) => k);
    removeHabit(h.id);
    setSaid(`Habit removed: ${h.name}`);
    showToast(`Removed “${h.name}”`, {
      label: 'Undo',
      run: () => HABITS.set(s => {
        if (s.list.some(x => x.id === h.id)) return s;
        const list = [...s.list];
        list.splice(Math.min(at, list.length), 0, h);
        const ticks = { ...s.ticks };
        for (const k of tickedOn) ticks[k] = [...(ticks[k] ?? []), h.id];
        return { ...s, list, ticks };
      }),
    });
    addInput.current?.focus();
  };

  return (
    <section aria-labelledby={hid} className={cx('flex min-h-0 flex-col pt-1', className)}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        <table ref={table} aria-labelledby={hid} className="w-full table-fixed border-collapse">
          <thead>
            <tr className="h-[30px] border-b border-[color-mix(in_srgb,var(--print)_22%,transparent)]">
              <th scope="col" className="p-0 text-left align-bottom">
                <h2 id={hid} className="m-0 pb-1 text-[11px] font-semibold tracking-[0.16em] text-[var(--print)] uppercase">Habits</h2>
              </th>
              {days.map((d, i) => (
                <th key={keys[i]} scope="col" className={cx(COL, 'pb-1 align-bottom', i === todayCol && cx(TODAY_COL, 'rounded-t-[4px]'))}>
                  <span aria-hidden="true" className={cx('text-[10.5px] font-semibold tracking-[0.12em] uppercase', i === todayCol ? 'text-acc-strong' : 'text-[var(--print)]')}>{LETTERS[i]}</span>
                  <span className="sr-only">{WEEKDAYS[i]} {d.getDate()}</span>
                </th>
              ))}
              <th scope="col" className="w-[40px] p-0 max-[601px]:w-[26px]"><span className="sr-only">Streak</span></th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {list.map((h, r) => {
                const run = streak(state, h.id, upto);
                return (
                  <motion.tr key={h.id} className={cx(ROW, 'group')}
                    initial={{ opacity: 0 }} animate={{ opacity: 1, transition: t.base }} exit={{ opacity: 0, transition: t.exit }}>
                    <th scope="row" className="p-0 text-left font-normal">
                      <div className="flex min-w-0 items-center gap-0.5">
                        {editing === h.id ? (
                          <input
                            autoFocus
                            defaultValue={h.name}
                            maxLength={40}
                            aria-label={`Rename habit ${h.name}`}
                            onFocus={e => e.currentTarget.select()}
                            onBlur={e => commitRename(h, e.currentTarget.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
                              else if (e.key === 'Escape') { e.preventDefault(); e.currentTarget.value = h.name; e.currentTarget.blur(); }
                            }}
                            className={cx(HAND, 'h-[28px] w-full min-w-0 rounded border-0 bg-[color-mix(in_srgb,var(--hand-ink)_7%,transparent)] px-1 py-0')}
                          />
                        ) : (
                          <button type="button" data-habit={h.id} onClick={() => setEditing(h.id)} title={`${h.name} (rename)`}
                            aria-label={`${h.name}${state.star === h.id ? ', habit of the week' : ''}, rename`}
                            className={cx(HAND, 'min-w-0 flex-1 cursor-text truncate rounded [@media(pointer:coarse)]:min-h-10 border-0 bg-transparent px-1 py-0 text-left hover:bg-[color-mix(in_srgb,var(--hand-ink)_6%,transparent)]')}>
                            {/* the starred habit: what used to be the habit of the week (starred on Today's habits card) */}
                            {state.star === h.id && <span aria-hidden="true" title="Habit of the week" className="mr-1 font-sans text-[14px] text-[#c98a1c]">★</span>}
                            {h.name}
                          </button>
                        )}
                        {/* touch screens: remove only shows while renaming, so the name keeps its room */}
                        {(
                          <button type="button" aria-label={`Remove habit ${h.name}`} onClick={() => remove(h, r)}
                            // keep the rename input from committing (and unmounting this) before the click lands
                            onPointerDown={e => e.preventDefault()}
                            className={cx(
                              'grid size-[26px] flex-none cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-mute opacity-0 transition-[opacity,background-color,color] duration-150 ease-out group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-soft hover:text-acc-strong focus-visible:opacity-100 motion-reduce:transition-none [@media(pointer:coarse)]:size-10',
                              editing === h.id ? '[@media(hover:none)]:opacity-100' : '[@media(hover:none)]:hidden',
                            )}>
                            <CloseIcon width={12} height={12} />
                          </button>
                        )}
                      </div>
                    </th>
                    {days.map((d, c) => {
                      const on = doneOn(state, keys[c], h.id);
                      const auto = byData(state, keys[c], h.id);
                      const here = !!roving && roving[0] === r && roving[1] === c;
                      return (
                        <td key={keys[c]} className={cx(COL, c === todayCol && TODAY_COL)}>
                          <span className="inline-grid align-middle">
                            <InkTick
                              done={on}
                              className={auto ? 'text-acc' : undefined}
                              cell={`${r}-${c}`}
                              disabled={!open[c]}
                              tabIndex={here ? 0 : -1}
                              label={`${h.name}, ${WEEKDAYS[c]} ${d.getDate()}, ${open[c] ? (auto ? 'done, from your data' : on ? 'done' : 'not done') : 'not yet'}`}
                              onToggle={() => tick(h, c)}
                              onFocus={() => setCur([r, c])}
                              onKeyDown={onKey(r, c)}
                            />
                          </span>
                        </td>
                      );
                    })}
                    <td className="p-0 pr-0.5 text-right text-[10.5px] whitespace-nowrap text-mute tabular-nums">
                      {run > 0 ? (
                        <>
                          <span className="sr-only">{run} day streak</span>
                          <span aria-hidden="true"><span className="max-[601px]:hidden">{run} {run === 1 ? 'day' : 'days'}</span><span className="min-[601px]:hidden">{run}d</span></span>
                        </>
                      ) : <span className="opacity-50"><span className="sr-only">No streak</span><span aria-hidden="true">–</span></span>}
                    </td>
                  </motion.tr>
                );
              })}
            </AnimatePresence>
            <tr className={ROW}>
              <td colSpan={9} className="p-0">
                <form onSubmit={add}>
                  <input ref={addInput} value={draft} onChange={e => setDraft(e.target.value)} maxLength={40}
                    placeholder={list.length ? '+ habit' : '+ a habit to keep, like “water”'} aria-label="New habit"
                    onKeyDown={e => { if (e.key === 'Escape') setDraft(''); }}
                    className={cx(HAND, 'h-[29px] w-full border-0 bg-transparent px-1 py-0 placeholder:text-mute placeholder:opacity-70 [@media(pointer:coarse)]:h-[39px]')} />
                </form>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
    </section>
  );
}
