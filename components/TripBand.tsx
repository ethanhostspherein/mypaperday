'use client';

import Link from 'next/link';
import { PlaneLanding, PlaneTakeoff } from 'lucide-react';
import { cx } from './ui';
import { WASHI, tapeColour } from './TripArt';
import { useTripWords } from './TripWords';
import { bandSegments, tripsOn, useTrips, type Trip } from '@/lib/trips';

/*
 * Trips on the calendar: a strip of washi tape with the place written on it, stuck across the trip's
 * days. Each strip is a link to the trip. On the month page the strips lie along the foot of each week's
 * days (an overlay, so the grid underneath keeps its size); in the week diary a short piece is stuck
 * in each day's heading.
 */

const pad = (n: number) => String(n).padStart(2, '0');
const href = (t: Trip) => `/trips?trip=${encodeURIComponent(t.id)}`;

/** the torn, zig-zag ends of a strip; a square end where the trip runs on into the next week */
function tornEnds(first: boolean, last: boolean) {
  const l = first ? '0 0, 5px 25%, 0 50%, 5px 75%, 0 100%' : '0 0, 0 100%';
  const r = last ? '100% 100%, calc(100% - 5px) 75%, 100% 50%, calc(100% - 5px) 25%, 100% 0' : '100% 100%, 100% 0';
  return `polygon(${l}, ${r})`;
}

/**
 * The tape across a month sheet's weeks. Sits over the day grid (absolutely, same rows and columns),
 * so the days keep their size; the strips take pointer events, the space between them doesn't.
 * `y` and `m` (0-11) name the month; `lead` is the blank days before the 1st, `weeks` the rows.
 */
export function MonthTripBands({ y, m, lead, weeks, days, inert }: { y: number; m: number; lead: number; weeks: number; days: number; inert?: boolean }) {
  const trips = useTrips();
  const w = useTripWords();
  const first = `${y}-${pad(m + 1)}-01`, last = `${y}-${pad(m + 1)}-${pad(days)}`;
  const here = trips.filter(t => t.start <= last && t.end >= first);
  if (!here.length) return null;
  const rows = Array.from({ length: weeks }, (_, r) => Array.from({ length: 7 }, (_, c) => {
    const d = r * 7 + c - lead + 1;
    return d >= 1 && d <= days ? `${y}-${pad(m + 1)}-${pad(d)}` : null;
  }));
  return (
    <div aria-label={w.tr('Trips this month')} role="group" className="pointer-events-none absolute inset-0 grid grid-cols-7" style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))` }}>
      {rows.flatMap((row, r) => bandSegments(here, row).filter(s => s.lane < 2).map(s => (
        <Link
          key={`${s.trip.id}-${r}`}
          href={href(s.trip)}
          tabIndex={inert ? -1 : undefined}
          aria-label={w.f('Trip to {place}, {dates}', { place: s.trip.place, dates: w.range(s.trip) })}
          title={`${s.trip.place} · ${w.range(s.trip)}`}
          style={{ gridRow: r + 1, gridColumn: `${s.from + 1} / ${s.to + 2}`, '--tape': tapeColour(s.trip.id), marginBottom: 4 + s.lane * 21 } as React.CSSProperties}
          className={cx(
            'trip-band group/band pointer-events-auto relative mx-1 flex h-[19px] min-w-0 items-center self-end no-underline outline-none max-[640px]:mx-0.5 max-[640px]:h-[18px]',
            // a taller hit area than the strip (44px to the touch), reaching up into the day and down to its edge
            "before:absolute before:-inset-y-[7px] before:inset-x-0 before:content-[''] pointer-coarse:before:-top-[16px] pointer-coarse:before:-bottom-[9px] max-[640px]:before:-top-[18px] max-[640px]:before:-bottom-[8px]",
            'focus-visible:[&>i]:outline-2 focus-visible:[&>i]:outline-offset-2 focus-visible:[&>i]:outline-[#2c4a78]',
          )}
        >
          <i
            aria-hidden
            className={cx('absolute inset-0 block -rotate-[0.6deg] opacity-90 mix-blend-multiply drop-shadow-[0_1px_0.5px_#00000033] transition-[translate] duration-150 group-hover/band:-translate-y-px dark:mix-blend-normal', WASHI)}
            style={{ clipPath: tornEnds(s.first, s.last) }}
          />
          <span aria-hidden className="relative min-w-0 truncate px-2 text-[14px] leading-none font-semibold text-[#1d2433] max-[640px]:px-1">
            {s.first || r === 0 || s.from === 0 ? s.trip.place : ''}
          </span>
        </Link>
      )))}
    </div>
  );
}

/** a short piece of the trip's tape in a week-diary day's heading, with the place; nothing on a day without a trip */
export function WeekTripTape({ day }: { day: string }) {
  const trips = tripsOn(useTrips(), day);
  const w = useTripWords();
  if (!trips.length) return null;
  const t = trips[0];
  const first = day === t.start, last = day === t.end;
  return (
    <Link
      href={href(t)}
      aria-label={w.f('Trip to {place}, {dates}', { place: t.place, dates: w.range(t) })}
      title={`${t.place} · ${w.range(t)}`}
      style={{ '--tape': tapeColour(t.id) } as React.CSSProperties}
      className={cx(
        'trip-band group/band relative inline-flex h-[22px] max-w-[45%] min-w-[44px] flex-none [flex-shrink:40] items-center self-center no-underline outline-none',
        "before:absolute before:-inset-y-[11px] before:inset-x-0 before:content-['']",
        'focus-visible:[&>i]:outline-2 focus-visible:[&>i]:outline-offset-2 focus-visible:[&>i]:outline-[#2c4a78]',
      )}
    >
      <i aria-hidden className={cx('absolute inset-0 block -rotate-[1.5deg] opacity-90 mix-blend-multiply drop-shadow-[0_1px_0.5px_#00000033] transition-[translate] duration-150 group-hover/band:-translate-y-px dark:mix-blend-normal', WASHI)}
        style={{ clipPath: tornEnds(true, true) }} />
      <span className="relative min-w-0 truncate px-2.5 text-[14px] leading-none font-semibold text-[#1d2433]">
        {first ? <PlaneTakeoff size={13} aria-hidden className="mr-1 inline -mt-0.5" /> : last ? <PlaneLanding size={13} aria-hidden className="mr-1 inline -mt-0.5" /> : null}{t.place}
      </span>
      {trips.length > 1 && <span className="sr-only">{w.f('and {n} more', { n: trips.length - 1 })}</span>}
    </Link>
  );
}
