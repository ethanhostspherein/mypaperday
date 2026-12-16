'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ListChecks, Plus, Star } from 'lucide-react';
import { Button, Card, CardHeader, cx } from './ui';
import { useT } from '@/lib/i18n';
import { usePrefs } from '@/lib/prefs';
import { useHealth, type Auto } from '@/lib/health';
import { useWater } from '@/lib/wellbeing';
import { addDays, dateKey, parseKey, DOW } from '@/lib/dates';
import { t } from '@/lib/motion';
import { HABITS, addHabit, byData, doneOn, habitAuto, setStar, streak, toggleTick, useHabits, type Habit } from '@/lib/tracking';
import { useWeekHabit, weekKey } from '@/lib/extras';

/*
 * My habits: the same habits as the grid in Week, on Today. A big ink tick for today,
 * the last seven days as a strip of little boxes, and how many days in a row.
 * Habits linked to data (steps, sleep, water…) tick themselves. One habit can wear a star:
 * that's what used to be the separate "habit of the week".
 */

/** what each kind of data is called, for "from your …" and the link choices */
const FROM: Record<Auto, string> = {
  steps: 'from your steps', sleep: 'from your sleep', move: 'from your exercise', water: 'from your water', pages: 'from your reading', phone: 'phone put away',
};
const LINKS: { v: Auto | ''; label: string }[] = [
  { v: '', label: 'Not linked' }, { v: 'steps', label: 'Steps' }, { v: 'sleep', label: 'Sleep' },
  { v: 'move', label: 'Exercise' }, { v: 'water', label: 'Water' }, { v: 'pages', label: 'Pages read' },
];
const IDEAS: { name: string; auto?: Auto }[] = [
  { name: 'Drink water', auto: 'water' }, { name: 'Walk 20 min', auto: 'steps' }, { name: 'Read 10 pages', auto: 'pages' },
  { name: 'No phone in bed' }, { name: 'Meditate 5 min' }, { name: 'Take medicines' },
];

/** A big paper tick box. The tick is drawn in ink and draws itself in. */
function BigTick({ done, auto, onToggle, label }: { done: boolean; auto?: boolean; onToggle?: () => void; label: string }) {
  const box = (
    <>
      <span aria-hidden className={cx(
        'absolute inset-[6px] rounded-[7px] border-2 transition-colors duration-200',
        // pressed into the page a little, like a box printed on card
        'shadow-[inset_0_2px_3px_#0000001f,0_1px_0_#ffffffb3]',
        done ? 'border-[color-mix(in_srgb,var(--hand-ink)_55%,transparent)] bg-[color-mix(in_srgb,var(--panel)_85%,#f3e9c8)]' : 'border-[color-mix(in_srgb,var(--hand-ink)_40%,transparent)] bg-panel',
      )} />
      <svg viewBox="0 0 24 24" aria-hidden className="pointer-events-none absolute top-[-2px] right-[-4px] size-[44px] overflow-visible">
        <motion.path d="M4.5 12.5c1.8 1.2 3.3 3.2 4.4 6.2C11.6 11.8 15.6 7 21 3.5" fill="none"
          stroke={auto ? 'var(--acc)' : 'var(--hand-ink)'} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"
          initial={false} animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={done ? { duration: 0.3, ease: [0.3, 0, 0.2, 1] } : t.exit} />
      </svg>
    </>
  );
  if (!onToggle) return <span role="img" aria-label={label} className="relative block size-12 flex-none">{box}</span>;
  return (
    <motion.button type="button" aria-pressed={done} aria-label={label} onClick={onToggle} whileTap={{ scale: 0.9 }} transition={t.spring}
      className="relative block size-12 flex-none cursor-pointer rounded-[10px] border-0 bg-transparent p-0">
      {box}
    </motion.button>
  );
}

export function HabitsCard({ day }: { day: string }) {
  const state = useHabits();
  useHealth(); useWater(); // linked habits tick themselves when these change
  const { weeks } = useWeekHabit();
  const { lang } = usePrefs();
  const tr = useT();
  const hi = lang === 'hi';
  const [adding, setAdding] = useState(false);
  const [said, setSaid] = useState('');
  const list = state.list;
  const week = Array.from({ length: 7 }, (_, i) => dateKey(addDays(parseKey(day), i - 6)));
  const doneToday = list.filter(h => doneOn(state, day, h.id)).length;
  // the old habit of the week, if it isn't one of the habits yet: offered once, never deleted
  const old = weeks[weekKey(day)]?.text;
  const oldLoose = old && !list.some(h => h.name.toLowerCase() === old.toLowerCase()) ? old : null;
  const days = (n: number) => (hi ? `${n} दिन` : `${n} ${n === 1 ? 'day' : 'days'}`);

  const adopt = (name: string) => {
    addHabit(name);
    const made = [...HABITS.get().list].reverse().find(h => h.name === name.trim().slice(0, 40));
    if (made && !HABITS.get().star) setStar(made.id);
  };

  return (
    <Card aria-labelledby="habits-title">
      <CardHeader title="My habits" id="habits-title" icon={ListChecks}
        meta={list.length ? (hi ? `आज ${list.length} में से ${doneToday}` : `${doneToday} of ${list.length} today`) : undefined} />

      {list.length ? (
        <ul className="m-0 grid list-none p-0">
          <AnimatePresence initial={false}>
            {list.map(h => (
              <HabitRow key={h.id} h={h} day={day} week={week} starred={state.star === h.id} days={days}
                onTick={() => { const was = doneOn(state, day, h.id); toggleTick(day, h.id); setSaid(`${h.name}: ${tr(was ? 'not done' : 'done')}`); }} />
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <p className="m-0 font-hand text-[19px] leading-snug text-[var(--hand-ink)]">{tr('No habits yet. Add one small thing to do every day.')}</p>
      )}

      {oldLoose && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-soft px-3 py-2 text-[14px]">
          <Star size={16} aria-hidden className="fill-[#e9a23b] text-[#b7791f]" />
          <span className="min-w-0 flex-1">{tr('This week’s habit')}: <b className="font-hand text-[17px] font-semibold">{oldLoose}</b></span>
          <Button variant="ghost" className="min-h-11" onClick={() => adopt(oldLoose)}>{tr('Add to my habits')}</Button>
        </div>
      )}

      <AnimatePresence initial={false} mode="wait">
        {adding ? (
          <AddHabit key="add" existing={list} onDone={name => { setAdding(false); if (name) setSaid(`${tr('Habit added')}: ${name}`); }} />
        ) : (
          <motion.div key="foot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.quick}
            className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="ghost" className="min-h-11 text-[15px]" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />{tr('Add a habit')}</Button>
            <Link href="/diary" className="ml-auto inline-flex min-h-11 items-center px-1 text-[14px] font-semibold text-acc-strong no-underline hover:underline">{tr('Rename or remove in Week')}</Link>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
    </Card>
  );
}

function HabitRow({ h, day, week, starred, days, onTick }: {
  h: Habit; day: string; week: string[]; starred: boolean; days: (n: number) => string; onTick: () => void;
}) {
  const state = useHabits();
  const tr = useT();
  const auto = habitAuto(h);
  const done = doneOn(state, day, h.id);
  const fromData = byData(state, day, h.id);
  const run = streak(state, h.id, day);
  const inWeek = week.filter(k => doneOn(state, k, h.id)).length;

  return (
    <motion.li layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0, transition: t.exit }}
      className="flex items-center gap-3 border-b border-dashed border-line py-2 last:border-b-0">
      <BigTick done={done} auto={fromData} onToggle={fromData ? undefined : onTick}
        label={fromData ? `${h.name}: ${tr('done today')}, ${tr(FROM[auto!])}` : `${h.name}: ${tr(done ? 'done today' : 'not done yet today')}`} />
      <div className="min-w-0 flex-1">
        <p className={cx('m-0 truncate font-hand text-[20px] leading-tight font-semibold', done ? 'text-[var(--hand-ink)]' : 'text-ink')}>{h.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          {/* the last seven days, today last: little boxes inked in */}
          <span className="flex gap-[3px]" aria-hidden>
            {week.map(k => {
              const on = doneOn(state, k, h.id);
              return (
                <span key={k} title={DOW[(parseKey(k).getDay() + 6) % 7]}
                  className={cx('size-[13px] rounded-[3px] ring-1', on ? 'bg-[var(--hand-ink)] ring-[var(--hand-ink)] opacity-80' : 'bg-panel ring-[color-mix(in_srgb,var(--hand-ink)_30%,transparent)] shadow-[inset_0_1px_1px_#0000001a]', k === day && 'outline-[1.5px] outline-offset-1 outline-[color-mix(in_srgb,var(--acc)_60%,transparent)]')} />
              );
            })}
          </span>
          <span className="sr-only">{`${inWeek} / 7`}</span>
          <span className="text-[14px] text-mute tabular-nums">{run ? days(run) : tr('Start today')}</span>
        </div>
        {auto && <p className="m-0 mt-0.5 text-[14px] text-acc-strong">{fromData ? tr(FROM[auto]) : `${tr('Ticks itself')} · ${tr(FROM[auto])}`}</p>}
      </div>
      <button type="button" aria-pressed={starred} onClick={() => setStar(h.id)}
        aria-label={`${tr('Habit of the week')}: ${h.name}`} title={tr('Habit of the week')}
        className="grid size-11 flex-none cursor-pointer place-items-center rounded-full border-0 bg-transparent hover:bg-soft">
        <Star size={20} aria-hidden strokeWidth={1.8}
          className={cx('transition-[color,fill,opacity] duration-200', starred ? 'fill-[#f2b340] text-[#a86c12] drop-shadow-[0_1px_1px_#0003]' : 'text-mute opacity-45')} />
      </button>
    </motion.li>
  );
}

function AddHabit({ existing, onDone }: { existing: Habit[]; onDone: (name?: string) => void }) {
  const tr = useT();
  const [name, setName] = useState('');
  const [link, setLink] = useState<Auto | ''>('');
  const id = useId();
  const taken = (n: string) => existing.some(h => h.name.toLowerCase() === n.toLowerCase());
  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    const n = name.trim();
    if (!n) return;
    addHabit(n, link || undefined);
    onDone(n);
  };

  return (
    <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={t.base}
      onSubmit={save} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); onDone(); } }}
      // a slip of paper tucked under the list
      className="mt-3 grid gap-3 overflow-hidden rounded-xl bg-[color-mix(in_srgb,var(--panel)_70%,#f6edd6)] p-3.5 ring-1 ring-line shadow-[inset_0_1px_0_#ffffffb3,0_4px_10px_-8px_#0006]">
      <p className="m-0 text-[15px] font-semibold text-ink">{tr('Pick one, or write your own')}</p>
      <div className="flex flex-wrap gap-2">
        {IDEAS.filter(i => !taken(tr(i.name))).map(i => {
          const on = name === tr(i.name);
          return (
            <button key={i.name} type="button" aria-pressed={on} onClick={() => { setName(tr(i.name)); setLink(i.auto ?? ''); }}
              className={cx('min-h-11 cursor-pointer rounded-full border px-4 text-[15px] font-medium shadow-[0_1px_1px_#0000000f]',
                on ? 'border-[var(--hand-ink)] bg-panel text-ink ring-1 ring-[var(--hand-ink)]' : 'border-line bg-panel text-ink hover:bg-soft')}>
              {tr(i.name)}
            </button>
          );
        })}
      </div>
      <input value={name} onChange={e => setName(e.target.value)} maxLength={40} aria-label={tr('Habit name')} placeholder={tr('Your own habit')}
        className="min-h-12 w-full rounded-xl border border-line bg-panel px-4 font-hand text-[19px] text-ink placeholder:text-mute focus:border-acc focus:outline-0" />
      <fieldset className="m-0 grid gap-2 border-0 p-0">
        <legend id={id} className="mb-2 p-0 text-[14px] text-mute">{tr('Tick it by itself from your data? (optional)')}</legend>
        <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
          {LINKS.map(l => (
            <button key={l.v || 'none'} type="button" aria-pressed={link === l.v} onClick={() => setLink(l.v)}
              className={cx('min-h-11 cursor-pointer rounded-lg border px-3 text-[14px] font-medium',
                link === l.v ? 'border-acc-strong bg-acc-strong text-acc-ink shadow-[inset_0_1px_2px_#0003]' : 'border-line bg-panel text-ink shadow-[0_1px_1px_#0000000f] hover:bg-soft')}>
              {tr(l.label)}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" className="min-h-11 text-[15px]" onClick={() => onDone()}>{tr('Cancel')}</Button>
        <Button type="submit" variant="primary" className="min-h-11 px-5 text-[15px]" disabled={!name.trim()}>{tr('Add habit')}</Button>
      </div>
    </motion.form>
  );
}
