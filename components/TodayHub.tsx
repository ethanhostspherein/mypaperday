'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Minus, Plus, X } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { Button, Card, CardHeader, Check, Seg, cx } from './ui';
import { addDays, dateKey, parseKey } from '@/lib/dates';
import { ease, t } from '@/lib/motion';
import {
  MOODS, addRoutineItem, addSupp, addWater, dayAdvice, removeRoutineItem, removeSupp, setCheckin, setWaterGoal,
  toggleRoutine, toggleSupp, useCheckins, useRoutines, useSupps, useWater, type Energy, type RoutineKind, type Supplement,
} from '@/lib/wellbeing';

const yesterday = (day: string) => dateKey(addDays(parseKey(day), -1));
const tomorrow = (day: string) => dateKey(addDays(parseKey(day), 1));

/* ---------- how far through the day ---------- */

/** A thin bar: how much of the waking day (6:00–22:00) has gone, and how many notes are done. */
export function DayProgress({ day }: { day: string }) {
  const { notesOn } = usePlanner();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const i = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(i); }, []);
  const list = notesOn(day);
  const done = list.filter(n => n.done).length;
  const mins = now ? now.getHours() * 60 + now.getMinutes() : 0;
  const pct = Math.round(Math.min(1, Math.max(0, (mins - 360) / 960)) * 100);
  return (
    <div className="grid gap-1.5" aria-label={`The day is ${pct}% gone. ${done} of ${list.length} notes done.`}>
      <div className="flex justify-between text-[12px] font-semibold text-mute tabular-nums">
        <span>Your day is {now ? pct : '–'}% gone</span>
        <span>{list.length ? `${done} of ${list.length} done` : 'Nothing planned'}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-soft" aria-hidden="true">
        <motion.div className="h-full rounded-full bg-gold" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: ease.out }} />
      </div>
    </div>
  );
}

/* ---------- left from yesterday ---------- */

/** Yesterday's unfinished one-off notes, with one press to carry them over. */
export function CarryOver({ day }: { day: string }) {
  const { notes, updateNote, showToast } = usePlanner();
  const prev = yesterday(day);
  const left = notes.filter(n => n.date === prev && !n.done && !n.repeat && n.text.trim());
  if (!left.length) return null;
  const move = () => {
    left.forEach(n => updateNote(n.id, { date: day, sample: n.sample }));
    showToast(`${left.length} ${left.length === 1 ? 'note' : 'notes'} moved to today`);
  };
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={t.base}
      className="flex flex-wrap items-center gap-3 rounded-2xl bg-[color-mix(in_srgb,var(--gold)_22%,var(--panel))] px-4 py-3 ring-1 ring-[color-mix(in_srgb,var(--gold)_40%,transparent)]">
      <p className="m-0 min-w-0 flex-1 text-[14px]">
        <b className="font-semibold">{left.length} {left.length === 1 ? 'thing' : 'things'} left from yesterday:</b>{' '}
        <span className="text-mute">{left.slice(0, 3).map(n => n.text).join(', ')}{left.length > 3 ? '…' : ''}</span>
      </p>
      <Button variant="primary" onClick={move}>Move to today</Button>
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
  const sleep = c?.sleep ?? 7;

  // the last few open, one-off, non-priority notes are the ones to move
  const lighten = () => {
    const movable = open.filter(n => !n.repeat && n.id !== pri?.id && !n.occ).slice(-advice.lighten);
    movable.forEach(n => updateNote(n.id, { date: tomorrow(day), sample: n.sample }));
    showToast(`Moved ${movable.length} to tomorrow. Go gently.`);
  };

  return (
    <Card aria-labelledby="checkin-title">
      <CardHeader title="How’s today?" id="checkin-title" meta={c?.sleep != null ? `Slept ${c.sleep} h` : undefined} />
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-16 text-[13px] font-semibold text-mute">Sleep</span>
          <div className="flex items-center gap-1 rounded-full bg-soft p-1">
            <Button variant="icon-sm" aria-label="Less sleep" onClick={() => setCheckin(day, { sleep: Math.max(0, sleep - 0.5) })} className="rounded-full border-0 bg-transparent"><Minus size={14} /></Button>
            <span className="min-w-14 text-center text-[15px] font-semibold tabular-nums" aria-live="polite">{c?.sleep != null ? `${c.sleep} h` : '– h'}</span>
            <Button variant="icon-sm" aria-label="More sleep" onClick={() => setCheckin(day, { sleep: Math.min(14, (c?.sleep == null ? 6.5 : sleep) + 0.5) })} className="rounded-full border-0 bg-transparent"><Plus size={14} /></Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-16 text-[13px] font-semibold text-mute">Energy</span>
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

/* ---------- routines ---------- */

export function RoutinesCard({ day }: { day: string }) {
  const r = useRoutines();
  const [kind, setKind] = useState<RoutineKind>('morning');
  useEffect(() => { setKind(new Date().getHours() >= 15 ? 'evening' : 'morning'); }, []);
  const [adding, setAdding] = useState('');
  const items = r[kind];
  const done = r.done[day] ?? [];
  const count = items.filter(i => done.includes(i.id)).length;

  return (
    <Card aria-labelledby="routine-title">
      <CardHeader title="Routines" id="routine-title" meta={items.length ? `${count}/${items.length}` : undefined} />
      <Seg id="routine-kind" label="Which routine" options={['morning', 'evening'] as const} value={kind} onChange={setKind} render={v => (v === 'morning' ? 'Morning' : 'Evening')} className="mb-3" />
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
  const reduce = useReducedMotion();
  const n = w.glasses[day] ?? 0;
  const f = Math.min(1, n / w.goal);
  const top = 54 - 48 * f; // the water line inside the 6–54 glass
  const inset = 2 + (5 * (54 - top)) / 48;
  return (
    <Card aria-labelledby="water-title">
      <CardHeader title="Water" id="water-title" meta={`${n} of ${w.goal} glasses`}>
        <label className="flex items-center gap-1 text-[12px] text-mute">
          Goal
          <select value={w.goal} onChange={e => setWaterGoal(Number(e.target.value))} aria-label="Daily water goal, glasses"
            className="min-h-8 rounded-lg border border-line bg-panel px-1 text-[12px] text-ink">
            {[4, 5, 6, 7, 8, 9, 10, 12].map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
      </CardHeader>
      <div className="flex items-center gap-5">
        <svg width="64" height="80" viewBox="0 0 44 60" aria-hidden="true" className="flex-none">
          <motion.path initial={false} animate={{ d: `M${4 + inset} ${top}H${40 - inset}L35 56H9Z` }} transition={reduce ? { duration: 0 } : { duration: 0.5, ease: ease.out }} fill="#7cb9c4" />
          <path d="M3 4h38l-5 52H8z" fill="none" stroke="var(--ink)" strokeOpacity=".5" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
        <div className="grid flex-1 gap-3">
          <div className="flex flex-wrap gap-1.5" aria-hidden="true">
            {Array.from({ length: w.goal }, (_, i) => (
              <span key={i} className={cx('h-3 w-5 rounded-[3px] transition-colors duration-300', i < n ? 'bg-[#7cb9c4]' : 'bg-soft ring-1 ring-line')} />
            ))}
          </div>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => addWater(day, 1)}><Plus size={15} />A glass</Button>
            <Button variant="ghost" aria-label="Remove a glass" disabled={!n} onClick={() => addWater(day, -1)}><Minus size={15} /></Button>
          </div>
        </div>
      </div>
      {n >= w.goal && <p className="m-0 mt-3 font-hand text-[18px] text-acc-strong">Goal reached. Nicely done.</p>}
    </Card>
  );
}

/* ---------- supplements and medicines ---------- */

const WHEN: Supplement['when'][] = ['morning', 'noon', 'night'];
const WHEN_LABEL = { morning: 'Morning', noon: 'Noon', night: 'Night' } as const;

export function SupplementsCard({ day }: { day: string }) {
  const s = useSupps();
  const [name, setName] = useState('');
  const [when, setWhen] = useState<Supplement['when']>('morning');
  const taken = s.taken[day] ?? [];
  return (
    <Card aria-labelledby="supp-title">
      <CardHeader title="Vitamins & medicines" id="supp-title" meta={s.list.length ? `${taken.filter(id => s.list.some(x => x.id === id)).length}/${s.list.length}` : undefined} />
      {s.list.length ? (
        <ul className="m-0 grid list-none p-0">
          {WHEN.flatMap(w => s.list.filter(x => x.when === w)).map(x => {
            const on = taken.includes(x.id);
            return (
              <li key={x.id} className="group flex min-h-11 items-center gap-3 border-b border-line/70 last:border-b-0">
                <Check done={on} onToggle={() => toggleSupp(day, x.id)} label={`${on ? 'Undo' : 'Taken'}: ${x.name}`} />
                <span className={cx('min-w-0 flex-1 truncate text-[14px]', on && 'text-mute line-through')}>{x.name}</span>
                <span className="text-[12px] text-mute">{WHEN_LABEL[x.when]}</span>
                <button type="button" aria-label={`Remove ${x.name}`} onClick={() => removeSupp(x.id)}
                  className="grid size-8 place-items-center rounded-full text-mute opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:bg-soft [@media(hover:none)]:opacity-60">
                  <X size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="m-0 mb-1 text-[13px] text-mute">Add what you take each day and tick it off. It stays on this device.</p>
      )}
      <form className="mt-2 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); addSupp(name, when); setName(''); }}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Vitamin D, iron…" aria-label="Vitamin or medicine name"
          className="min-h-10 min-w-[140px] flex-1 rounded-full border border-line bg-soft px-4 text-[14px] placeholder:text-mute focus:border-acc focus:bg-panel focus:outline-0" />
        <select value={when} onChange={e => setWhen(e.target.value as Supplement['when'])} aria-label="When"
          className="min-h-10 rounded-full border border-line bg-panel px-3 text-[13px]">
          {WHEN.map(w => <option key={w} value={w}>{WHEN_LABEL[w]}</option>)}
        </select>
        <Button variant="ghost" type="submit" disabled={!name.trim()}>Add</Button>
      </form>
    </Card>
  );
}
