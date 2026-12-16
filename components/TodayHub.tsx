'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useT } from '@/lib/i18n';
import { usePrefs } from '@/lib/prefs';
import { CARRY_ASIDE } from '@/lib/today';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Minus, Plus, X, Smile, ListChecks, GlassWater } from 'lucide-react';
import Link from 'next/link';
import { usePlanner } from './PlannerProvider';
import { MOOD_INK } from './YearPixels';
import { Button, Card, CardHeader, Check, Seg, cx } from './ui';
import { addDays, dateKey, parseKey } from '@/lib/dates';
import { ease, t } from '@/lib/motion';
import {
  MOODS, addRoutineItem, addWater, dayAdvice, removeRoutineItem, setCheckin, setWaterGoal,
  toggleRoutine, useCheckins, useRoutines, useWater, type Energy, type RoutineKind,
} from '@/lib/wellbeing';

const WaterGlass3D = dynamic(() => import('./WaterGlass3D'), { ssr: false, loading: () => <div className="size-full" /> });

const yesterday = (day: string) => dateKey(addDays(parseKey(day), -1));
const tomorrow = (day: string) => dateKey(addDays(parseKey(day), 1));

/* ---------- how far through the day ---------- */

/**
 * A quiet line under the hero: how many of today's notes are done, as a pencil line filling in.
 * Only there when something is planned today; nothing on screen when there's nothing to count.
 */
export function DayProgress({ day }: { day: string }) {
  const { notesOn } = usePlanner();
  const { lang } = usePrefs();
  const list = notesOn(day);
  // nothing to count, or only the sample notes that show how things work
  if (!list.length || list.every(n => n.sample)) return null;
  const done = list.filter(n => n.done).length;
  const f = done / list.length;
  const words = lang === 'hi'
    ? (done === list.length ? 'आज के सारे काम हो गए' : `आज ${list.length} में से ${done} काम हो गए`)
    : (done === list.length ? 'Everything on today’s plan is done' : `${done} of ${list.length} things done today`);
  return (
    <div className="grid gap-1.5 px-1" role="status" aria-live="polite">
      <p className="m-0 text-[14px] text-mute tabular-nums">{words}</p>
      {/* a pencil line drawn along a faint printed rule */}
      <div className="relative h-[3px] rounded-full bg-[color-mix(in_srgb,var(--line)_80%,transparent)]" aria-hidden="true">
        <motion.div className="absolute inset-y-0 left-0 rounded-full bg-[color-mix(in_srgb,var(--hand-ink)_55%,transparent)]"
          initial={{ width: 0 }} animate={{ width: `${Math.round(f * 100)}%` }} transition={{ duration: 0.8, ease: ease.out }} />
      </div>
    </div>
  );
}

/* ---------- left from yesterday ---------- */

/** Yesterday's unfinished one-off notes, with one press to carry them over. */
export function CarryOver({ day }: { day: string }) {
  const { notes, updateNote, showToast } = usePlanner();
  const aside = CARRY_ASIDE.use();
  const { lang } = usePrefs();
  const tr = useT();
  const prev = yesterday(day);
  // real notes only: the sample notes never nag
  const left = notes.filter(n => n.date === prev && !n.done && !n.repeat && !n.sample && n.text.trim());
  if (!left.length || aside === day) return null;
  const move = () => {
    left.forEach(n => updateNote(n.id, { date: day, sample: n.sample }));
    showToast(lang === 'hi' ? `${left.length} काम आज में लाए गए` : `${left.length} ${left.length === 1 ? 'note' : 'notes'} moved to today`);
  };
  const head = lang === 'hi' ? `कल के ${left.length} काम बाक़ी हैं:` : `${left.length} ${left.length === 1 ? 'thing' : 'things'} left from yesterday:`;
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={t.base}
      // a small slip of paper tucked in at the top of the page
      className="paper-grain flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-panel px-4 py-2.5 shadow-[0_1px_2px_#00000012,0_4px_10px_-8px_#0000004d] ring-1 ring-line/70">
      <p className="m-0 min-w-0 flex-1 text-[14px] text-mute">
        <span className="font-semibold text-ink">{head}</span>{' '}
        {left.slice(0, 3).map(n => n.text).join(', ')}{left.length > 3 ? '…' : ''}
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" className="min-h-11" onClick={move}>{tr('Move to today')}</Button>
        <Button variant="link" className="min-h-11 text-[14px]" onClick={() => CARRY_ASIDE.set(day)}>{tr('Not now')}</Button>
      </div>
    </motion.div>
  );
}

/* ---------- morning check-in ---------- */

const ENERGY: Energy[] = ['low', 'ok', 'great'];
const ENERGY_LABEL: Record<Energy, string> = { low: 'Low', ok: 'OK', great: 'Great' };

export function CheckInCard({ day }: { day: string }) {
  const all = useCheckins();
  const c = all[day];
  const { notesOn, priorityOn, updateNote, showToast } = usePlanner();
  const list = notesOn(day);
  const open = list.filter(n => !n.done);
  const advice = dayAdvice(c, open.length);
  const pri = priorityOn(day);

  // the last few open, one-off, non-priority notes are the ones to move
  const lighten = () => {
    const movable = open.filter(n => !n.repeat && n.id !== pri?.id && !n.occ).slice(-advice.lighten);
    movable.forEach(n => updateNote(n.id, { date: tomorrow(day), sample: n.sample }));
    showToast(`Moved ${movable.length} to tomorrow. Go gently.`);
  };

  return (
    <Card aria-labelledby="checkin-title">
      <CardHeader title="How’s today?" id="checkin-title" icon={Smile} meta={c?.sleep != null ? `Slept ${c.sleep} h` : undefined} />
      {/* Sleep is logged on the Sleep card; the stored `sleep` field is untouched, just not asked here. */}
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-16 text-[13px] font-semibold text-mute">Energy</span>
          {/* plain English words on purpose: the word list has “Low” as a mood (sad), which is wrong for energy */}
          <Seg id="energy" label="Energy" options={ENERGY} value={c?.energy ?? ('' as Energy)} onChange={v => setCheckin(day, { energy: v })} render={v => ENERGY_LABEL[v]} className="min-w-[220px] flex-1" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-16 text-[13px] font-semibold text-mute">Mood</span>
          <div role="radiogroup" aria-label="Mood" className="flex gap-1">
            {MOODS.map(m => (
              <button key={m.v} type="button" role="radio" aria-checked={c?.mood === m.v} aria-label={m.label} title={m.label}
                onClick={() => setCheckin(day, { mood: m.v })}
                className={cx('grid size-10 place-items-center rounded-full text-[20px] transition-[transform,background-color] duration-150 active:scale-90',
                  c?.mood === m.v ? 'bg-[color-mix(in_srgb,var(--gold)_35%,var(--panel))] ring-2 ring-gold' : 'opacity-60 grayscale-[.4] hover:bg-soft hover:opacity-100')}>
                {m.face}
              </button>
            ))}
          </div>
        </div>
        <MoodStrip day={day} />
        <div className="rounded-xl bg-soft px-4 py-3">
          <p className="m-0 font-hand text-[18px] leading-snug" aria-live="polite">{advice.text}</p>
          {advice.lighten > 0 && (
            <Button variant="ghost" className="mt-2" onClick={lighten}>Move {advice.lighten} to tomorrow</Button>
          )}
        </div>
      </div>
    </Card>
  );
}

/** the last four weeks of moods, coloured in like the year in pixels on the Journal page */
function MoodStrip({ day }: { day: string }) {
  const all = useCheckins();
  const days = Array.from({ length: 28 }, (_, i) => dateKey(addDays(parseKey(day), i - 27)));
  if (!days.some(k => all[k]?.mood)) return null;
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between text-[12px] font-semibold text-mute">
        <span>Last 4 weeks</span>
        <Link href="/journal" className="text-acc-strong no-underline hover:underline">Whole year</Link>
      </div>
      <div className="graph-paper grid grid-cols-[repeat(28,minmax(0,1fr))] gap-[2px] rounded-md p-1.5 ring-1 ring-[#c9d9c4]" aria-label="Moods over the last four weeks">
        {days.map(k => {
          const m = all[k]?.mood;
          return <span key={k} title={m ? `${k}: ${MOODS[m - 1].label}` : k} className={cx('pixel aspect-square rounded-[2px]', k === day && 'outline-[1.5px] outline-offset-1 outline-[#c0392b]')}
            data-ink={m ? '' : undefined} style={m ? ({ '--ink': MOOD_INK[m] } as React.CSSProperties) : undefined} />;
        })}
      </div>
    </div>
  );
}

/* ---------- routines ---------- */

export function RoutinesCard({ day }: { day: string }) {
  const r = useRoutines();
  const [kind, setKind] = useState<RoutineKind>('morning');
  useEffect(() => { setKind(new Date().getHours() >= 15 ? 'evening' : 'morning'); }, []);
  const [adding, setAdding] = useState('');
  const items = r[kind];
  const done = r.done[day] ?? [];
  const count = items.filter(i => done.includes(i.id)).length;
  const tr = useT();

  return (
    <Card aria-labelledby="routine-title">
      <CardHeader title="Routines" id="routine-title" icon={ListChecks} meta={items.length ? `${count} of ${items.length} done` : undefined} />
      <Seg id="routine-kind" label="Which routine" options={['morning', 'evening'] as const} value={kind} onChange={setKind} render={v => tr(v === 'morning' ? 'Morning' : 'Evening')} className="mb-3" />
      <ul className="m-0 grid list-none p-0">
        <AnimatePresence initial={false}>
          {items.map(i => {
            const on = done.includes(i.id);
            return (
              <motion.li key={i.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0, transition: t.exit }}
                className="group flex min-h-11 items-center gap-3 border-b border-line/70 last:border-b-0">
                <Check done={on} onToggle={() => toggleRoutine(day, i.id)} label={`${on ? 'Undo' : 'Done'}: ${i.text}`} />
                <span className={cx('min-w-0 flex-1 truncate text-[14px]', on && 'text-mute line-through')}>{i.text}</span>
                <button type="button" aria-label={`Remove ${i.text}`} onClick={() => removeRoutineItem(kind, i.id)}
                  className="grid size-8 place-items-center rounded-full text-mute opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:bg-soft [@media(hover:none)]:opacity-60">
                  <X size={14} />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); addRoutineItem(kind, adding); setAdding(''); }}>
        <input value={adding} onChange={e => setAdding(e.target.value)} placeholder={`Add to the ${kind} routine`} aria-label={`Add to the ${kind} routine`}
          className="min-h-10 min-w-0 flex-1 rounded-full border border-line bg-soft px-4 text-[14px] placeholder:text-mute focus:border-acc focus:bg-panel focus:outline-0" />
        <Button variant="ghost" type="submit" disabled={!adding.trim()}>Add</Button>
      </form>
      {items.length > 0 && count === items.length && (
        <p className="m-0 mt-3 text-center font-hand text-[18px] text-acc-strong">{kind === 'morning' ? 'Morning done. Off you go.' : 'All set for tomorrow. Sleep well.'}</p>
      )}
    </Card>
  );
}

/* ---------- water ---------- */

export function WaterCard({ day }: { day: string }) {
  const w = useWater();
  const n = w.glasses[day] ?? 0;
  const f = Math.min(1, n / w.goal);
  const tr = useT();
  return (
    <Card aria-labelledby="water-title">
      <CardHeader title={tr('Water')} id="water-title" icon={GlassWater} meta={tr('{n} of {goal} glasses').replace('{n}', String(n)).replace('{goal}', String(w.goal))}>
        <label className="flex items-center gap-1 text-[12px] text-mute">
          {tr('Goal')}
          <select value={w.goal} onChange={e => setWaterGoal(Number(e.target.value))} aria-label={tr('Daily water goal, glasses')}
            className="min-h-8 rounded-lg border border-line bg-panel px-1 text-[12px] text-ink pointer-coarse:min-h-11 pointer-coarse:px-2 pointer-coarse:text-[14px]">
            {[4, 5, 6, 7, 8, 9, 10, 12].map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
      </CardHeader>
      <div className="flex items-center gap-5">
        <div className="h-[120px] w-[96px] flex-none" aria-hidden="true"><WaterGlass3D level={f} /></div>
        <div className="grid flex-1 gap-3">
          {/* one row whatever the goal: the marks share the width (up to 20px each) instead of wrapping 7 + 1 on a phone */}
          <div className="flex gap-1" aria-hidden="true">
            {Array.from({ length: w.goal }, (_, i) => (
              <span key={i} className={cx('h-3 max-w-5 min-w-0 flex-1 rounded-[3px] transition-colors duration-300', i < n ? 'bg-[#7cb9c4]' : 'bg-soft ring-1 ring-line')} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => addWater(day, 1)}><Plus size={15} />{tr('A glass')}</Button>
            <Button variant="ghost" onClick={() => addWater(day, 2)} title={tr('A 500 ml bottle counts as two glasses')}>{tr('Bottle (2 glasses)')}</Button>
            <Button variant="ghost" aria-label={tr('Remove a glass')} disabled={!n} onClick={() => addWater(day, -1)}><Minus size={15} /></Button>
          </div>
        </div>
      </div>
      {n >= w.goal && <p className="m-0 mt-3 font-hand text-[18px] text-acc-strong">{tr('Goal reached. Nicely done.')}</p>}
    </Card>
  );
}

