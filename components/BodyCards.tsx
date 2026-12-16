'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Smartphone, X, Moon, Footprints, BookOpen } from 'lucide-react';
import { Button, Card, CardHeader, Check, cx, progressStatus } from './ui';
import { InkTick } from './WeekEntry';
import { SlideToDone } from './ExtraCards';
import { addDays, dateKey, DOW, parseKey } from '@/lib/dates';
import { t } from '@/lib/motion';
import {
  WORKOUTS, addPages, addWorkout, hoursLabel, removeWorkout, setGoals, setSleep, setSteps, sleepScore, sleepWord,
  togglePhoneAway, useHealth, weekOf, workoutsInWeek, type WorkoutKind,
} from '@/lib/health';

/*
 * The body trackers on Today, each drawn as the object it stands for: a panel meter for sleep,
 * a clip-on pedometer for steps, and a hand tally counter for pages read.
 */

const back = (day: string, n: number) => dateKey(addDays(parseKey(day), -n));

/** a small tag that says the phone filled this in */
function FromPhone() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2 py-0.5 text-sm font-semibold text-mute" title="Read from Apple Health or Health Connect by the phone app">
      <Smartphone size={13} aria-hidden />From your phone
    </span>
  );
}

/* ---------- sleep: a twin-bell bedside alarm clock with flip digits ---------- */

const ampm = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** one flip tile: a dark card split across the middle, the top half catching the light */
function Flip({ x, ch }: { x: number; ch: string }) {
  return (
    <g>
      <rect x={x} y={54} width={30} height={46} rx={5} fill="url(#sc-tile)" />
      <rect x={x} y={54} width={30} height={23} rx={5} fill="#ffffff0d" />
      {/* the digit drops in like a flap falling */}
      <motion.text key={ch} x={x + 15} y={88} textAnchor="middle" fontSize="34" fontWeight="700" fill="#f4efe4"
        fontFamily="ui-sans-serif, system-ui, sans-serif" style={{ fontVariantNumeric: 'tabular-nums' }}
        initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>{ch}</motion.text>
      <line x1={x} y1={77} x2={x + 30} y2={77} stroke="#000" strokeOpacity=".55" strokeWidth="1.4" />
      <circle cx={x + 1.5} cy={77} r={1.3} fill="#5b5f68" /><circle cx={x + 28.5} cy={77} r={1.3} fill="#5b5f68" />
    </g>
  );
}

function SleepClock({ sleep }: { sleep: { bed: string; wake: string; min: number } | undefined }) {
  const h = sleep ? Math.floor(sleep.min / 60) : null;
  const m = sleep ? sleep.min % 60 : null;
  const hours = h == null ? [''] : String(h).split('');
  const mins = m == null ? ['', ''] : String(m).padStart(2, '0').split('');
  // lay the tiles out from the middle: hour tiles, "h", minute tiles, "m"
  const width = hours.length * 34 + 14 + 10 + 2 * 34 + 14;
  let x = 120 - width / 2;
  const parts: React.ReactNode[] = [];
  hours.forEach((c, i) => { parts.push(<Flip key={'h' + i} x={x} ch={c} />); x += 34; });
  parts.push(<text key="hl" x={x + 5} y={96} textAnchor="middle" fontSize="14" fontWeight="700" fill="#c9c2b4" fontFamily="Georgia, serif">h</text>); x += 14 + 10;
  mins.forEach((c, i) => { parts.push(<Flip key={'m' + i} x={x} ch={c} />); x += 34; });
  parts.push(<text key="ml" x={x + 6} y={96} textAnchor="middle" fontSize="14" fontWeight="700" fill="#c9c2b4" fontFamily="Georgia, serif">m</text>);

  const label = sleep ? `Slept ${hoursLabel(sleep.min)}, from ${ampm(sleep.bed)} to ${ampm(sleep.wake)}` : 'Alarm clock: nothing logged for last night';
  return (
    <svg viewBox="0 0 240 158" className="mx-auto block w-full max-w-[300px]" role="img" aria-label={label}>
      <defs>
        <linearGradient id="sc-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f5f8f" /><stop offset=".55" stopColor="#2c4670" /><stop offset="1" stopColor="#1f3354" /></linearGradient>
        <radialGradient id="sc-bell" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fbf3dc" /><stop offset=".45" stopColor="#d7b56a" /><stop offset="1" stopColor="#8a6a2a" /></radialGradient>
        <linearGradient id="sc-tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3d44" /><stop offset=".5" stopColor="#24262b" /><stop offset=".5" stopColor="#1b1c20" /><stop offset="1" stopColor="#2a2c31" /></linearGradient>
        <linearGradient id="sc-shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset=".4" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <filter id="sc-sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#1a1208" floodOpacity=".35" /></filter>
      </defs>
      {/* hammer and the two bells */}
      <path d="M120 30V14" stroke="#8a6a2a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="120" cy="12" r="3.4" fill="url(#sc-bell)" />
      <g filter="url(#sc-sh)">
        <path d="M44 40a24 24 0 0 1 44-14" fill="url(#sc-bell)" stroke="#6d521e" strokeWidth="1" />
        <path d="M196 40a24 24 0 0 0-44-14" fill="url(#sc-bell)" stroke="#6d521e" strokeWidth="1" />
      </g>
      {/* legs */}
      <path d="M48 138l-10 14M192 138l10 14" stroke="#1f3354" strokeWidth="6" strokeLinecap="round" />
      {/* the enamel body, its lit top edge, and the dark window */}
      <g filter="url(#sc-sh)"><rect x="22" y="32" width="196" height="112" rx="26" fill="url(#sc-body)" /></g>
      <rect x="22" y="32" width="196" height="112" rx="26" fill="url(#sc-shine)" />
      <rect x="23" y="33" width="194" height="110" rx="25" fill="none" stroke="#ffffff30" />
      <rect x="30" y="46" width="180" height="62" rx="10" fill="#101114" stroke="#0a0b0d" strokeWidth="2" />
      {parts}
      <rect x="30" y="46" width="180" height="20" rx="10" fill="#fff" opacity=".05" />
      {/* bedtime and wake time, printed on the base like a dial plate */}
      <text x="120" y="130" textAnchor="middle" fontSize="12.5" fontWeight="600" letterSpacing=".4" fill="#e6dcc6" fontFamily="Georgia, serif">
        {sleep ? `${ampm(sleep.bed)}  →  ${ampm(sleep.wake)}` : 'Log last night below'}
      </text>
    </svg>
  );
}

export function SleepCard({ day }: { day: string }) {
  const h = useHealth();
  const s = h.days[day]?.sleep;
  const [bed, setBed] = useState(s?.bed ?? '23:00');
  const [wake, setWake] = useState(s?.wake ?? '07:00');
  useEffect(() => { if (s) { setBed(s.bed); setWake(s.wake); } }, [s]);
  const nights = Array.from({ length: 7 }, (_, i) => back(day, 6 - i));
  const most = Math.max(h.goals.sleepH + 1, ...nights.map(k => (h.days[k]?.sleep?.min ?? 0) / 60));
  const save = (b: string, w: string) => { if (b && w) setSleep(day, b, w); };
  const phoneAway = !!h.days[back(day, 1)]?.phoneAway;

  return (
    <Card aria-labelledby="sleep-title">
      <CardHeader title="Sleep" id="sleep-title" icon={Moon} status={s ? progressStatus(s.min / (h.goals.sleepH * 60 - 15), ['Rested', 'Getting there', 'Short night']) : null} meta={s ? `${hoursLabel(s.min)} · ${sleepWord(s.min, h.goals.sleepH)}` : `Goal ${h.goals.sleepH} h`}>
        {s?.src === 'health' && <FromPhone />}
      </CardHeader>
      <SleepClock sleep={s} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-sm font-semibold text-mute">
          Went to bed
          <input type="time" value={bed} onChange={e => { setBed(e.target.value); save(e.target.value, wake); }}
            className="min-h-10 rounded-lg border border-line bg-soft px-2 text-base font-semibold text-ink tabular-nums focus:border-acc focus:bg-panel focus:outline-0" />
        </label>
        <label className="grid gap-1 text-sm font-semibold text-mute">
          Woke up
          <input type="time" value={wake} onChange={e => { setWake(e.target.value); save(bed, e.target.value); }}
            className="min-h-10 rounded-lg border border-line bg-soft px-2 text-base font-semibold text-ink tabular-nums focus:border-acc focus:bg-panel focus:outline-0" />
        </label>
      </div>
      {!s && <Button variant="primary" className="mt-2 w-full" onClick={() => save(bed, wake)}>Log last night</Button>}

      {/* the week's nights, pencilled as little bars */}
      <div className="mt-4 flex items-end gap-1.5" aria-label="Last 7 nights">
        {nights.map(k => {
          const m = h.days[k]?.sleep?.min;
          const d = parseKey(k);
          return (
            <div key={k} className="grid flex-1 justify-items-center gap-1" title={m ? `${DOW[(d.getDay() + 6) % 7]}: ${hoursLabel(m)}` : undefined}>
              <div className="flex h-12 w-full items-end justify-center">
                <motion.div className="w-3/5 rounded-t-[3px] bg-[repeating-linear-gradient(-55deg,#5f6fa3_0_2px,#7d8cbf_2px_4px)]"
                  initial={{ height: 0 }} animate={{ height: m ? `${(m / 60 / most) * 100}%` : 2 }} transition={t.base}
                  style={{ opacity: m ? 1 : 0.25 }} />
              </div>
              <span className={cx('text-sm font-semibold', k === day ? 'text-acc-strong' : 'text-mute')}>{DOW[(d.getDay() + 6) % 7][0]}</span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex min-h-11 items-center gap-3 border-t border-line/70 pt-3">
        <Check done={phoneAway} onToggle={() => togglePhoneAway(back(day, 1))} label="Phone away 30 minutes before bed last night" />
        <span className={cx('text-[14px]', phoneAway && 'text-mute line-through')}>Phone away 30 min before bed</span>
      </div>
    </Card>
  );
}

/* ---------- steps and workouts: a clip-on pedometer ---------- */

function Lcd({ value, goal, onEdit }: { value: number; goal: number; onEdit: () => void }) {
  const digits = String(value).padStart(5, ' ');
  const segs = Math.round(Math.min(1, value / goal) * 10);
  return (
    <button type="button" onClick={onEdit} aria-label={`${value} steps today. Tap to change`}
      className="relative grid w-full cursor-pointer gap-1 rounded-[10px] border-0 bg-[linear-gradient(180deg,#a9b892,#c2cfa9_30%,#b6c39c)] px-3 pt-2 pb-2.5 text-left shadow-[inset_0_2px_4px_#0007,inset_0_-1px_0_#ffffff55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc">
      <span className="flex items-center justify-between font-mono text-xs font-bold tracking-[.14em] text-[#2b3324b0]"><span>STEPS</span><span>GOAL {goal.toLocaleString()}</span></span>
      <span className="relative block text-right font-mono text-[38px] leading-none font-bold tracking-[.06em] text-[#1d2418] tabular-nums [text-shadow:1px_1px_0_#0000001a]">
        <span aria-hidden className="absolute inset-0 text-[#1d241814]">88888</span>
        <span className="relative whitespace-pre">{digits}</span>
      </span>
      <span className="grid grid-cols-10 gap-[3px]" aria-hidden>
        {Array.from({ length: 10 }, (_, i) => <span key={i} className={cx('h-[5px] rounded-[1px]', i < segs ? 'bg-[#1d2418]' : 'bg-[#1d241814]')} />)}
      </span>
    </button>
  );
}

export function MoveCard({ day }: { day: string }) {
  const h = useHealth();
  const d = h.days[day];
  const steps = d?.steps?.n ?? 0;
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<WorkoutKind>('Walk');
  const [mins, setMins] = useState(30);
  const week = weekOf(day);
  const thisWeek = workoutsInWeek(h, day);
  const daysMoved = week.filter(k => (h.days[k]?.workouts?.length ?? 0) > 0).length;

  return (
    <Card aria-labelledby="move-title">
      <CardHeader title="Move" id="move-title" icon={Footprints} status={progressStatus(daysMoved / h.goals.workoutsWk, ['Week done', 'Getting there', 'Not yet'])} meta={`${daysMoved} of ${h.goals.workoutsWk} workouts this week`}>
        {(d?.steps?.src === 'health' || d?.workouts?.some(w => w.src === 'health')) && <FromPhone />}
      </CardHeader>

      {/* the pedometer: moulded plastic, a belt clip behind, the LCD set in */}
      <div className="relative mx-auto max-w-[300px] rounded-[26px] bg-[radial-gradient(120%_90%_at_30%_15%,#4b8f8a,#2c6662_55%,#1d4a47)] p-3 pb-4 shadow-[inset_0_2px_0_#ffffff40,inset_0_-3px_6px_#0006,0_10px_18px_-10px_#0009,0_2px_3px_#0004]">
        <span aria-hidden className="absolute top-[-6px] left-1/2 h-3 w-16 -translate-x-1/2 rounded-t-md bg-[linear-gradient(#3a3a38,#1f1f1d)]" />
        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <motion.form key="edit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.quick}
              onSubmit={e => { e.preventDefault(); const v = Number(new FormData(e.currentTarget).get('n')); if (!Number.isNaN(v)) setSteps(day, v); setEditing(false); }}
              className="flex gap-2 rounded-[10px] bg-[#c2cfa9] p-2 shadow-[inset_0_2px_4px_#0007]">
              <input name="n" type="number" inputMode="numeric" min={0} max={200000} defaultValue={steps || ''} autoFocus aria-label="Steps today"
                className="min-h-10 min-w-0 flex-1 rounded-md border border-[#1d241833] bg-[#d6e0c0] px-2 font-mono text-[22px] font-bold text-[#1d2418] focus:outline-0" />
              <Button variant="primary" type="submit">Set</Button>
            </motion.form>
          ) : (
            <motion.div key="lcd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.quick}>
              <Lcd value={steps} goal={h.goals.steps} onEdit={() => setEditing(true)} />
            </motion.div>
          )}
        </AnimatePresence>
        <div className="mt-2.5 flex items-center justify-between px-1">
          <span className="font-mono text-xs font-bold tracking-[.2em] text-[#d8efe9b0]">STRIDE·1</span>
          <label className="flex items-center gap-1 text-sm font-semibold text-[#d8efe9]">
            Goal
            <select value={h.goals.steps} onChange={e => setGoals({ steps: Number(e.target.value) })} aria-label="Daily step goal"
              className="rounded-md border border-[#ffffff33] bg-[#1d4a47] min-h-8 px-1 text-sm text-white pointer-coarse:min-h-11">
              {[4000, 5000, 6000, 7500, 8000, 10000, 12000, 15000].map(g => <option key={g} value={g}>{g.toLocaleString()}</option>)}
            </select>
          </label>
        </div>
      </div>

      {/* the week, one ink tick for each day you moved */}
      <div className="mt-4 grid grid-cols-7 gap-1" aria-label="Days with a workout this week">
        {week.map((k, i) => {
          const n = h.days[k]?.workouts?.length ?? 0;
          return (
            <div key={k} className="grid justify-items-center gap-0.5">
              <span className={cx('text-sm font-semibold', k === day ? 'text-acc-strong' : 'text-mute')}>{DOW[i][0]}</span>
              <InkTick done={n > 0} label={`${DOW[i]}: ${n ? `${n} workout${n > 1 ? 's' : ''}` : 'no workout'}`} inert className="pointer-coarse:size-8 pointer-coarse:before:-inset-1.5" />
            </div>
          );
        })}
      </div>

      <ul className="m-0 mt-3 grid list-none gap-1 p-0">
        <AnimatePresence initial={false}>
          {(d?.workouts ?? []).map(w => (
            <motion.li key={w.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              className="flex min-h-9 items-center gap-2 rounded-lg bg-soft px-3 text-[14px]">
              <b className="font-semibold">{w.kind}</b><span className="text-mute tabular-nums">{w.min} min</span>
              {w.src === 'health' ? <Smartphone size={13} className="ml-auto text-mute" aria-label="From your phone" /> : (
                <button type="button" aria-label={`Remove ${w.kind}`} onClick={() => removeWorkout(day, w.id)} className="ml-auto grid size-7 place-items-center rounded-full text-mute hover:bg-panel pointer-coarse:size-11"><X size={13} /></button>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <form className="mt-2 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); addWorkout(day, kind, mins); }}>
        <select value={kind} onChange={e => setKind(e.target.value as WorkoutKind)} aria-label="Kind of workout"
          className="min-h-10 flex-1 rounded-full border border-line bg-soft px-3 text-[14px]">
          {WORKOUTS.map(w => <option key={w}>{w}</option>)}
        </select>
        <select value={mins} onChange={e => setMins(Number(e.target.value))} aria-label="Minutes"
          className="min-h-10 rounded-full border border-line bg-soft px-3 text-[14px] tabular-nums">
          {[10, 15, 20, 30, 45, 60, 90].map(m => <option key={m} value={m}>{m} min</option>)}
        </select>
      </form>
      <SlideToDone className="mt-2.5" label={`Slide when your ${kind.toLowerCase()} is done`} actionLabel={`Log my ${kind.toLowerCase()}`} onDone={() => addWorkout(day, kind, mins)} />
    </Card>
  );
}

/* ---------- reading: a hand tally counter ---------- */

function Wheel({ digit }: { digit: number }) {
  return (
    <span className="relative block h-[1.15em] w-[0.72em] overflow-hidden rounded-[3px] bg-[linear-gradient(#0d0d0c,#2b2a27_30%,#3a3935_50%,#2b2a27_70%,#0d0d0c)] shadow-[inset_0_0_0_1px_#000]">
      <span className="absolute inset-x-0 top-0 grid transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)]" style={{ transform: `translateY(${-digit * 1.15}em)` }}>
        {Array.from({ length: 10 }, (_, i) => <span key={i} className="grid h-[1.15em] place-items-center text-[#f4f1ea]">{i}</span>)}
      </span>
    </span>
  );
}

export function ReadingCard({ day }: { day: string }) {
  const h = useHealth();
  const pages = h.days[day]?.pages ?? 0;
  const week = weekOf(day).reduce((n, k) => n + (h.days[k]?.pages ?? 0), 0);
  const timer = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);

  // press once for a page; hold and it counts faster and faster
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; setPressed(false); };
  const start = () => {
    setPressed(true);
    addPages(day, 1);
    let gap = 380;
    const tick = () => { addPages(day, 1); gap = Math.max(55, gap * 0.82); timer.current = window.setTimeout(tick, gap); };
    timer.current = window.setTimeout(tick, 450);
  };
  useEffect(() => stop, []);
  const digits = String(Math.min(9999, pages)).padStart(4, '0').split('').map(Number);
  const pct = Math.min(1, pages / h.goals.pages);

  return (
    <Card aria-labelledby="read-title">
      <CardHeader title="Reading" id="read-title" icon={BookOpen} status={progressStatus(pages / h.goals.pages)} meta={`${pages} of ${h.goals.pages} pages`}>
        <label className="flex items-center gap-1 text-sm text-mute">
          Goal
          <select value={h.goals.pages} onChange={e => setGoals({ pages: Number(e.target.value) })} aria-label="Daily page goal"
            className="min-h-8 rounded-lg border border-line bg-panel px-1 text-sm text-ink">
            {[5, 10, 15, 20, 30, 40, 50].map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
      </CardHeader>

      <div className="flex items-center justify-center gap-5">
        {/* the counter: chrome body, a ring for the thumb, number wheels behind a window */}
        <div className="relative pt-7">
          <button type="button" aria-label="Add a page (hold to count faster)"
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); start(); }}
            onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
            onClick={e => { if (e.detail === 0) addPages(day, 1); }}
            onContextMenu={e => e.preventDefault()}
            className={cx('absolute top-0 right-5 h-9 w-11 cursor-pointer touch-none rounded-t-[14px] rounded-b-[4px] border-0 bg-[linear-gradient(90deg,#77736b,#f1eee8_35%,#b4afa5_55%,#fbfaf6_72%,#6f6a62)] shadow-[0_2px_2px_#0005] transition-transform duration-75 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc',
              pressed && 'translate-y-[5px]')}>
            <span aria-hidden className="absolute inset-x-2 top-1 h-1 rounded-full bg-white/70" />
          </button>
          <div className="relative grid h-[118px] w-[150px] place-items-center rounded-[46%_46%_44%_44%/50%_50%_42%_42%] bg-[radial-gradient(90%_70%_at_35%_25%,#ffffff,#d9d5cd_40%,#a7a297_75%,#77736b)] shadow-[inset_0_-4px_8px_#0004,inset_0_3px_3px_#fff,0_12px_18px_-10px_#0008,0_2px_3px_#0004]">
            <div className="flex gap-[3px] rounded-[6px] bg-[#1a1917] p-[5px] font-mono text-[26px] leading-none font-bold shadow-[inset_0_2px_3px_#000,0_1px_0_#fff]" aria-hidden>
              {digits.map((d, i) => <Wheel key={i} digit={d} />)}
            </div>
            {/* the reset knob, here it takes a page back */}
            <button type="button" aria-label="Take a page back" disabled={!pages} onClick={() => addPages(day, -1)}
              className="absolute right-[18px] bottom-[14px] grid size-6 cursor-pointer pointer-coarse:before:absolute pointer-coarse:before:-inset-2.5 pointer-coarse:before:content-[''] place-items-center rounded-full border-0 bg-[repeating-conic-gradient(#8a857b_0_8deg,#e6e2da_8deg_16deg)] text-[#3a362f] shadow-[0_1px_2px_#0006] disabled:cursor-default disabled:opacity-60">
              <Minus size={11} strokeWidth={3} />
            </button>
            <span aria-hidden className="absolute bottom-[14px] left-[22px] font-mono text-[8px] font-bold tracking-[.2em] text-[#6b665d]">PAGES</span>
          </div>
          {/* the finger ring underneath */}
          <span aria-hidden className="mx-auto -mt-1 block h-7 w-14 rounded-b-[20px] border-[5px] border-t-0 border-[#9a958b] shadow-[0_2px_2px_#0003]" />
        </div>
      </div>

      {/* the bookmark: the book's name on a ribbon that grows as you near the goal */}
      <div className="mt-3 grid gap-2">
        <div className="relative h-2.5 overflow-hidden rounded-full bg-soft ring-1 ring-line">
          <motion.div className="h-full bg-[linear-gradient(#e0705a,#b3261e)]" initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={t.base} />
        </div>
        <input value={h.goals.book} onChange={e => setGoals({ book: e.target.value.slice(0, 80) })} placeholder="What are you reading?" aria-label="The book you're reading"
          className="min-h-10 rounded-lg border border-dashed border-line bg-transparent px-3 font-hand text-[19px] text-ink placeholder:text-mute focus:border-acc focus:outline-0" />
        <p className="m-0 text-sm text-mute tabular-nums">{week} pages this week{pages >= h.goals.pages ? ' · goal reached today' : ''}</p>
      </div>
    </Card>
  );
}
