'use client';

import Link from 'next/link';
import { ArrowRight, Luggage } from 'lucide-react';
import { Card, CardHeader, Check, cx } from './ui';
import { LuggageTag } from './TripArt';
import { useTripWords } from './TripWords';
import { dayOfTrip, daysUntil, nextTrip, packingProgress, planOn, tripLength, updatePlanItem, useTrips } from '@/lib/trips';

/*
 * The trip on Today: the next trip as a luggage tag ("Goa in 12 days · 8 of 20 packed"), or, while you're
 * away, the day you're on ("Day 2 of 5 in Goa") with that day's plan to tick off.
 * Renders nothing when no trip is on or coming up.
 */

/** the trip you're on or the next one, for the day being looked at ('YYYY-MM-DD') */
export function NextTripCard({ day }: { day: string }) {
  const trips = useTrips();
  const w = useTripWords();
  const trip = nextTrip(trips, day);
  if (!trip) return null;

  const pack = packingProgress(trip);
  const n = dayOfTrip(trip, day);
  const href = `/trips?trip=${encodeURIComponent(trip.id)}`;
  const away = n != null;
  const { items, done } = away ? planOn(trip, day) : { items: [], done: 0 };
  const headline = away ? w.f('Day {n} of {total} in {place}', { n, total: tripLength(trip), place: trip.place }) : w.placeUntil(trip.place, daysUntil(trip, day));

  return (
    <Card aria-labelledby="trip-card-h" className="trip-card">
      <CardHeader id="trip-card-h" title={w.tr(away ? 'On a trip' : 'Next trip')} icon={Luggage} meta={w.range(trip)} />
      <div>
        <LuggageTag className="ml-5 max-[640px]:ml-4">
          <p className="m-0 font-hand text-[clamp(22px,5.5vw,28px)] leading-tight font-bold text-[#1f2b4d]">{headline}</p>
          <p className="m-0 mt-1 text-[15px] font-semibold text-[#4a3d26] tabular-nums">
            {pack.total ? w.packed(pack.done, pack.total) : w.tr('Packing list not started')}
            {away && items.length > 0 && <> · {w.f('{done} of {total} done today', { done, total: items.length })}</>}
          </p>
        </LuggageTag>
      </div>

      {away && (
        items.length ? (
          <ul aria-label={w.tr('Today’s plan')} className="m-0 mt-4 grid list-none gap-0 p-0">
            {items.map(i => (
              <li key={i.id} className="flex min-h-11 items-center gap-3 border-b border-line/70 last:border-0">
                <Check done={!!i.done} label={i.text} onToggle={() => updatePlanItem(trip.id, day, i.id, { done: !i.done })} />
                {i.time && <span className="flex-none text-[15px] font-semibold text-mute tabular-nums">{i.time}</span>}
                <span className={cx('min-w-0 flex-1 text-[16px]', i.done && 'text-mute line-through decoration-1')}>{i.text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 mt-4 text-[15px] text-mute">{w.tr('Nothing planned for today. Enjoy the day.')}</p>
        )
      )}
      {done > 0 && done === items.length && <p className="sr-only" role="status">{w.tr('All done for today')}</p>}

      <p className="m-0 mt-4 flex justify-end">
        <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-acc-strong underline-offset-4 hover:underline">
          {w.tr('Open trip')}<ArrowRight size={16} aria-hidden />
        </Link>
      </p>
    </Card>
  );
}
