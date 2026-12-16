'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from 'motion/react';
import { ChevronsRight, Flame, Plus, Repeat, Sparkles } from 'lucide-react';
import { Button, Card, CardHeader, DotNumber, cx, progressStatus } from './ui';
import { InkTick } from './WeekEntry';
import { DOW, MONTHS, addDays, dateKey, parseKey, seeded, startOfWeek } from '@/lib/dates';
import { t } from '@/lib/motion';
import {
  HABIT_IDEAS, STREAK_IDEAS, lastWeekHabit, removeStreak, setBirthday, setWeekHabit, signFor, slip, starDay, startStreak,
  streakDays, toggleHabitDay, useStar, useStreaks, useWeekHabit, weekKey,
} from '@/lib/extras';

/* ---------- slide to finish: a recessed track with a knob you push along ---------- */

export function SlideToDone({ label, actionLabel = 'Mark today done', onDone, className }: {
  /** the hint written in the track */
  label: string;
  /** what the knob is called to a screen reader */
  actionLabel?: string;
  onDone: () => void;
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const [done, setDone] = useState(false);
  const busy = useRef(false);
  const dragged = useRef(false);
  const pending = useRef<(() => void) | null>(null);
  const KNOB = 44;
  const max = () => Math.max(1, (track.current?.clientWidth ?? 200) - KNOB - 6);
  const fill = useTransform(x, v => `${KNOB + 6 + v}px`);
  const hint = useTransform(x, v => 1 - Math.min(1, v / (max() * 0.6)));

  // if the card swaps this out before the pause is over, the log still happens
  useEffect(() => () => { pending.current?.(); }, []);

  // slide, tap the knob, tap the track, or Enter/Space all finish it
  const finish = () => {
    if (busy.current) return;
    busy.current = true;
    setDone(true);
    animate(x, max(), t.quick);
    // a short pause so "Done. Logged." is seen and announced before the card moves on
    const log = () => { pending.current = null; onDone(); };
    pending.current = log;
    setTimeout(() => pending.current === log && log(), 650);
    setTimeout(() => { busy.current = false; setDone(false); animate(x, 0, t.spring); }, 1400);
  };

  return (
    <div ref={track}
      onClick={e => { if (!(e.target as HTMLElement).closest('button')) finish(); }}
      className={cx('relative h-[50px] cursor-pointer select-none overflow-hidden rounded-full bg-[linear-gradient(180deg,#0000001f,#00000008)] shadow-[inset_0_2px_5px_#00000040,inset_0_-1px_0_#ffffff80] ring-1 ring-line', className)}>
      <motion.div aria-hidden style={{ width: fill }} className={cx('absolute inset-y-0 left-0 rounded-full', done ? 'bg-[#2f7a48]' : 'bg-[linear-gradient(90deg,color-mix(in_srgb,var(--gold)_55%,transparent),color-mix(in_srgb,var(--gold)_85%,transparent))]')} />
      <motion.span aria-hidden style={{ opacity: done ? 0 : hint }} className="pointer-events-none absolute inset-0 grid place-items-center pl-10 text-[13.5px] font-semibold text-mute">
        {label}
      </motion.span>
      <span role="status" className="pointer-events-none absolute inset-0 grid place-items-center text-[14px] font-semibold text-white">{done ? 'Done. Logged.' : ''}</span>
      <motion.button
        type="button"
        aria-label={actionLabel}
        drag="x"
        dragConstraints={track}
        dragElastic={0}
        dragMomentum={false}
        style={{ x }}
        onPointerDown={() => { dragged.current = false; }}
        onDragStart={() => { dragged.current = true; }}
        onDragEnd={() => (x.get() > max() * 0.82 ? finish() : animate(x, 0, t.spring))}
        // a tap (or Enter/Space) finishes too; the click that ends a drag doesn't count twice
        onClick={() => { if (dragged.current) { dragged.current = false; return; } finish(); }}
        className="absolute top-[3px] left-[3px] grid size-[44px] cursor-grab touch-none place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffffff,#ebe6dd_60%,#cfc8bb)] text-[#5b5145] shadow-[0_3px_6px_-1px_#0006,inset_0_1px_0_#fff,inset_0_-2px_3px_#0000001f] active:cursor-grabbing"
      >
        <ChevronsRight size={20} aria-hidden />
      </motion.button>
    </div>
  );
}

/* ---------- habit of the week ---------- */

export function HabitOfWeekCard({ day }: { day: string }) {
  const { weeks } = useWeekHabit();
  const h = weeks[weekKey(day)];
  const last = lastWeekHabit(weeks, day);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const week = Array.from({ length: 7 }, (_, i) => dateKey(addDays(startOfWeek(parseKey(day)), i)));
  const n = h ? week.filter(d => h.done.includes(d)).length : 0;
  const todayDone = !!h?.done.includes(day);

  return (
    <Card aria-labelledby="whabit-title">
      <CardHeader title="Habit of the week" id="whabit-title" icon={Repeat}
        meta={h ? `${n} of 7 days` : undefined} status={h ? progressStatus(n / 5, ['Strong week', 'Getting there', 'Just started']) : null}>
        {h && !editing && <Button variant="link" onClick={() => { setDraft(h.text); setEditing(true); }}>Change</Button>}
      </CardHeader>
      {!h || editing ? (
        <form className="grid gap-3" onSubmit={e => { e.preventDefault(); setWeekHabit(day, draft); setEditing(false); setDraft(''); }}>
          <p className="m-0 text-[13.5px] text-mute">Pick one small thing to do every day this week.</p>
          <div className="flex gap-2">
            <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Deep work 25 min" aria-label="This week’s habit" maxLength={60}
              className="min-h-10 min-w-0 flex-1 rounded-full border border-line bg-soft px-4 font-hand text-[17px] text-ink" />
            <Button variant="primary" type="submit" disabled={!draft.trim()}>Set</Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(last && !h ? [last.text, ...HABIT_IDEAS.filter(x => x !== last.text)] : [...HABIT_IDEAS]).slice(0, 6).map(i => (
              <button key={i} type="button" onClick={() => setDraft(i)}
                className="min-h-8 rounded-full border border-line bg-panel px-3 text-[12.5px] font-medium text-ink hover:bg-soft pointer-coarse:min-h-10">{i}</button>
            ))}
          </div>
        </form>
      ) : (
        <>
          <p className="m-0 font-hand text-[24px] leading-tight text-ink">{h.text}</p>
          <div className="mt-3 grid grid-cols-7 gap-1 pointer-coarse:gap-x-0" role="group" aria-label="Days done this week">
            {week.map((k, i) => (
              <div key={k} className="grid justify-items-center gap-0.5 pointer-coarse:gap-2.5 pointer-coarse:pb-2">
                <span className={cx('text-[12px] leading-none font-semibold', k === day ? 'text-acc-strong' : 'text-mute')}>{DOW[i][0]}</span>
                <InkTick done={h.done.includes(k)} label={`${DOW[i]}: ${h.done.includes(k) ? 'done' : 'not done'}`} inert={k > day}
                  onToggle={k <= day ? () => toggleHabitDay(k) : undefined}
                  // a 44px tap area on touch screens (16px box + 14px ring each side)
                  className="pointer-coarse:before:-inset-[14px]" />
              </div>
            ))}
          </div>
          <div className="mt-4">
            {todayDone ? (
              <div className="flex min-h-[50px] items-center justify-between rounded-full bg-[#3f8f5a1a] px-4 text-[14px] font-semibold text-[#2f7a48] ring-1 ring-[#3f8f5a40] dark:text-[#8fd6a6]">
                Done for today
                <Button variant="link" onClick={() => toggleHabitDay(day)}>Undo</Button>
              </div>
            ) : (
              <SlideToDone label="Slide or tap when it’s done" actionLabel="Mark today done" onDone={() => toggleHabitDay(day)} />
            )}
          </div>
        </>
      )}
    </Card>
  );
}

/* ---------- days without: an amber LED counter on a black plaque ---------- */

export function DaysWithoutCard({ day }: { day: string }) {
  const { list } = useStreaks();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const top = list.reduce((m, s) => Math.max(m, streakDays(s, day)), 0);

  return (
    <Card aria-labelledby="streak-title">
      <CardHeader title="Days without" id="streak-title" icon={Flame} meta={list.length ? `best run now ${top} day${top === 1 ? '' : 's'}` : undefined}>
        {list.length > 0 && (
          <Button variant="icon-sm" aria-label="Count something new" aria-expanded={adding} onClick={() => setAdding(a => !a)}><Plus size={15} /></Button>
        )}
      </CardHeader>

      <AnimatePresence initial={false}>
        {(adding || !list.length) && (
          <motion.form key="add" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={t.base}
            className="grid gap-2.5 overflow-hidden pb-3"
            onSubmit={e => { e.preventDefault(); startStreak(draft, day); setDraft(''); setAdding(false); }}>
            <p className="m-0 text-[13.5px] text-mute">Count the days you go without something. Slip up? Start again, your best run is kept.</p>
            <div className="flex flex-wrap gap-1.5">
              {STREAK_IDEAS.filter(i => !list.some(s => s.label === i)).map(i => (
                <button key={i} type="button" onClick={() => { startStreak(i, day); setAdding(false); }}
                  className="min-h-8 rounded-full border border-line bg-panel px-3 text-[12.5px] font-medium text-ink hover:bg-soft pointer-coarse:min-h-10">{i}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Or your own: No takeaway" aria-label="What to count days without" maxLength={40}
                className="min-h-10 min-w-0 flex-1 rounded-full border border-line bg-soft px-4 text-[14px] text-ink" />
              <Button variant="ghost" type="submit" disabled={!draft.trim()}>Start</Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <ul className="m-0 grid list-none gap-3 p-0">
        <AnimatePresence initial={false}>
          {list.map(s => {
            const n = streakDays(s, day);
            return (
              <motion.li key={s.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={t.base}
                className="flex items-center gap-3.5">
                {/* the plaque: black anodised face, amber LEDs, two screws */}
                <div className="relative grid h-[68px] min-w-[96px] place-items-center rounded-xl bg-[linear-gradient(180deg,#26221e,#121010)] px-3 text-[#ffb547] shadow-[inset_0_1px_0_#ffffff1f,inset_0_-2px_4px_#0009,0_6px_12px_-6px_#000a]">
                  <i aria-hidden className="absolute top-1.5 left-1.5 size-1.5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#bbb,#555)]" />
                  <i aria-hidden className="absolute right-1.5 bottom-1.5 size-1.5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#bbb,#555)]" />
                  <DotNumber value={Math.min(999, n)} dot={5} label={`${n} days`} className="[&_.lit]:drop-shadow-[0_0_2px_#ffb547]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="m-0 truncate text-[15px] font-semibold text-ink">{s.label}</p>
                  <p className="m-0 text-[12.5px] text-mute tabular-nums">
                    {n === 1 ? '1 day' : `${n} days`} · since {parseKey(s.start).getDate()} {MONTHS[parseKey(s.start).getMonth()].slice(0, 3)}
                    {s.best > n ? ` · best ${s.best}` : ''}
                  </p>
                  <div className="mt-1 flex gap-3">
                    <Button variant="link" onClick={() => { if (confirm(`Start “${s.label}” again from today? Your best run (${Math.max(s.best, n)} days) is kept.`)) slip(s.id, day); }}>I slipped</Button>
                    <Button variant="link" onClick={() => { if (confirm(`Stop counting “${s.label}”?`)) removeStreak(s.id); }}>Stop</Button>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </Card>
  );
}

/* ---------- star sign, for fun ---------- */

function NightSky({ seed, glyph }: { seed: number; glyph: string }) {
  const stars = useMemo(() => { const r = seeded(seed); return Array.from({ length: 26 }, () => ({ x: r() * 100, y: r() * 100, s: 0.4 + r() * 1.3, o: 0.35 + r() * 0.65 })); }, [seed]);
  return (
    <div aria-hidden className="relative grid size-[84px] flex-none place-items-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_40%_30%,#3b2f7a,#1a1440_60%,#0c0a1f)] shadow-[inset_0_2px_6px_#000a,0_0_0_3px_#d8c38f,0_0_0_4px_#8f7a45,0_6px_14px_-6px_#000a]">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
        {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#fff8e6" opacity={s.o} />)}
      </svg>
      <span className="relative text-[34px] leading-none text-[#f3e3b3] [text-shadow:0_0_10px_#f3e3b399]" style={{ fontFamily: "'Segoe UI Symbol', 'Apple Symbols', 'Noto Sans Symbols 2', serif" }}>{glyph + "\uFE0E"}</span>
    </div>
  );
}

export function StarCard({ day }: { day: string }) {
  const { birthday } = useStar();
  const sign = signFor(birthday);
  const [m, setM] = useState(birthday.slice(0, 2) || '');
  const [d, setD] = useState(birthday.slice(3) || '');
  const [editing, setEditing] = useState(false);
  const read = sign ? starDay(sign, day) : null;
  const pretty = parseKey(day);

  return (
    <Card aria-labelledby="star-title">
      <CardHeader title="Your stars" id="star-title" icon={Sparkles} meta={sign ? sign.name : undefined}>
        {sign && !editing && <Button variant="link" onClick={() => setEditing(true)}>Birthday</Button>}
      </CardHeader>
      {!sign || editing ? (
        <form className="grid gap-3" onSubmit={e => { e.preventDefault(); setBirthday(`${m}-${d}`); setEditing(false); }}>
          <p className="m-0 text-[13.5px] text-mute">Your birthday, for a daily line from your star sign. Just for fun. The year isn’t needed.</p>
          <div className="flex gap-2">
            <select value={m} onChange={e => setM(e.target.value)} aria-label="Birthday month" className="min-h-10 flex-1 rounded-full border border-line bg-soft px-3 text-[14px]">
              <option value="">Month</option>
              {MONTHS.map((n, i) => <option key={n} value={String(i + 1).padStart(2, '0')}>{n}</option>)}
            </select>
            <select value={d} onChange={e => setD(e.target.value)} aria-label="Birthday day" className="min-h-10 w-[84px] rounded-full border border-line bg-soft px-3 text-[14px] tabular-nums">
              <option value="">Day</option>
              {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map(v => <option key={v} value={v}>{Number(v)}</option>)}
            </select>
            <Button variant="primary" type="submit" disabled={!m || !d}>Save</Button>
          </div>
          {birthday && <Button variant="link" type="button" onClick={() => { setBirthday(''); setEditing(false); setM(''); setD(''); }}>Forget my birthday</Button>}
        </form>
      ) : read && (
        <>
          <div className="flex items-center gap-4">
            <NightSky seed={[...sign.id].reduce((a, c) => a + c.charCodeAt(0), 0)} glyph={sign.glyph} />
            <div className="min-w-0">
              <p className="m-0 text-[11px] font-semibold tracking-wide text-mute uppercase">{DOW[(pretty.getDay() + 6) % 7]}, {pretty.getDate()} {MONTHS[pretty.getMonth()]}</p>
              <p className="m-0 mt-1 text-[14.5px] leading-snug text-ink text-pretty">{read.today}</p>
              <p className="m-0 mt-1 text-[13px] text-mute">Lucky moment: {read.moment}.</p>
            </div>
          </div>
          <p className="m-0 mt-3 rounded-xl bg-soft px-3.5 py-2.5 font-hand text-[18px] leading-snug text-ink">{read.thought}</p>
          <p className="m-0 mt-2 text-[11.5px] text-mute">For fun. Not advice on health, money or love.</p>
        </>
      )}
    </Card>
  );
}


