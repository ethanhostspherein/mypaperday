'use client';

import { useMemo } from 'react';
import { motion } from 'motion/react';
import { Card, cx } from './ui';
import { ease } from '@/lib/motion';
import type { Session } from './PlannerProvider';
import { DOW, addDays, dateKey, dowIndex, parseKey, startOfWeek } from '@/lib/dates';

type Day = { key: string; label: string; initial: string; minutes: number; isToday: boolean };

function computeStats(sessions: Session[], now: Date) {
  const byDay = new Map<string, number>();
  for (const s of sessions) {
    const k = dateKey(new Date(s.at));
    byDay.set(k, (byDay.get(k) ?? 0) + s.minutes);
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayK = dateKey(today);

  // Current streak: run of days ending today, or yesterday if today has no session yet.
  let streak = 0;
  let d = byDay.has(todayK) ? today : addDays(today, -1);
  while (byDay.has(dateKey(d))) { streak++; d = addDays(d, -1); }

  // Best streak: longest run of consecutive local dates.
  let best = 0, run = 0, prev: Date | null = null;
  for (const k of [...byDay.keys()].sort()) {
    const cur = parseKey(k);
    run = prev && dateKey(addDays(prev, 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = cur;
  }

  const weekStart = startOfWeek(today);
  let week = 0;
  for (let i = 0; i < 7; i++) week += byDay.get(dateKey(addDays(weekStart, i))) ?? 0;

  const days: Day[] = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    const key = dateKey(day);
    const label = DOW[dowIndex(day)];
    return { key, label, initial: label[0], minutes: byDay.get(key) ?? 0, isToday: key === todayK };
  });

  return { streak, best, todayMins: byDay.get(todayK) ?? 0, week, total: sessions.length, days };
}

const W = 280, H = 132, TOP = 18, BASE = 104, BAR = 22;
const H2 = 'm-0 mb-3 text-sm font-semibold';

function Stat({ label, value, unit, sub }: { label: string; value: number; unit?: string; sub?: string }) {
  return (
    <div className="rounded-[10px] bg-soft px-2.5 py-2">
      <dt className="text-xs font-semibold text-mute">{label}</dt>
      <dd className="m-0 text-xl leading-[1.25] font-bold tracking-[-.02em] tabular-nums">
        {value}{unit && <small className="text-xs font-medium tracking-normal text-mute"> {unit}</small>}
      </dd>
      {sub && <dd className="m-0 text-xs font-medium text-mute">{sub}</dd>}
    </div>
  );
}

export function FocusStats({ sessions }: { sessions: Session[] }) {
  const s = useMemo(() => computeStats(sessions, new Date()), [sessions]);

  if (!sessions.length) {
    return (
      <Card className="px-[22px] pt-5 pb-4" aria-labelledby="fstats-h">
        <h2 id="fstats-h" className={H2}>Your focus</h2>
        <p className="m-0 text-sm text-mute">Your first session will start a streak.</p>
      </Card>
    );
  }

  const max = Math.max(1, ...s.days.map(d => d.minutes));
  const tallest = s.days.reduce((a, d) => (d.minutes > a.minutes ? d : a), s.days[0]);
  const step = W / 7;
  const summary = `Minutes focused, last 7 days: ${s.days.map(d => `${d.label} ${d.minutes}`).join(', ')}`;

  return (
    <Card className="px-[22px] pt-5 pb-4" aria-labelledby="fstats-h">
      <h2 id="fstats-h" className={H2}>Your focus</h2>
      <dl className="m-0 mb-3 grid grid-cols-4 gap-2 max-[420px]:grid-cols-2">
        <Stat label="Streak" value={s.streak} unit={s.streak === 1 ? 'day' : 'days'} sub={`Best ${s.best}`} />
        <Stat label="Today" value={s.todayMins} unit="min" />
        <Stat label="This week" value={s.week} unit="min" />
        <Stat label="Sessions" value={s.total} />
      </dl>
      <svg
        className="group/chart block h-auto w-full overflow-visible focus-visible:outline-offset-4"
        viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} tabIndex={0}
      >
        <line x1="0" x2={W} y1={BASE + 0.5} y2={BASE + 0.5} className="stroke-line [stroke-width:1]" />
        {s.days.map((d, i) => {
          const h = d.minutes ? Math.max(3, ((BASE - TOP) * d.minutes) / max) : 0;
          const x = step * i + (step - BAR) / 2;
          const mid = x + BAR / 2;
          const pinned = d.minutes > 0 && (d.isToday || d.key === tallest.key);
          return (
            <g key={d.key} className="group/col">
              <title>{`${d.label}: ${d.minutes} min`}</title>
              {/* a transparent hit area so the hover tooltip works on short bars too */}
              <rect x={step * i} y={0} width={step} height={H} fill="transparent" />
              {h > 0 && (
                // bars grow up from the baseline, one after another
                <motion.rect
                  x={x} y={BASE - h} width={BAR} height={h} rx={5}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.5, ease: ease.out, delay: i * 0.04 }}
                  style={{ originY: 1 }}
                  className={cx(
                    'transition-[fill] duration-150 motion-reduce:transition-none',
                    d.isToday
                      ? 'fill-acc group-hover/col:fill-acc-strong'
                      : 'fill-[color-mix(in_srgb,var(--mute)_38%,var(--panel))] group-hover/col:fill-[color-mix(in_srgb,var(--mute)_60%,var(--panel))]',
                  )}
                />
              )}
              {d.minutes > 0 && (
                <text
                  x={mid} y={BASE - h - 6} textAnchor="middle"
                  className={cx(
                    'fill-ink text-[11px] font-semibold tabular-nums transition-opacity duration-150 motion-reduce:transition-none',
                    pinned ? 'opacity-100' : 'opacity-0 group-hover/col:opacity-100 group-focus-visible/chart:opacity-100',
                  )}
                >
                  {d.minutes}
                </text>
              )}
              <text x={mid} y={H - 8} textAnchor="middle" className={cx('text-[11px] tabular-nums', d.isToday ? 'fill-acc-strong font-bold' : 'fill-mute')}>{d.initial}</text>
            </g>
          );
        })}
      </svg>
    </Card>
  );
}
