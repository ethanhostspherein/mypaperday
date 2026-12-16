'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import { Luggage, Plus } from 'lucide-react';
import { Button, Card, CardHeader, cx } from './ui';
import { PageHeader } from './PageHeader';
import { usePlanner } from './PlannerProvider';
import { RupeeInput, useDiscard } from './MoneyArt';
import { FIELD, LuggageTag, ShutFolder } from './TripArt';
import { TripDetail } from './TripDetail';
import { useTripWords } from './TripWords';
import { todayKey } from '@/lib/dates';
import { formatRupees, parseRupees } from '@/lib/money';
import { addDay, addTrip, checkTrip, dayOfTrip, daysUntil, packingProgress, splitTrips, tripLength, tripStatus, useTrips, type Trip } from '@/lib/trips';

/*
 * The Trips page (/trips): trips coming up hang as luggage tags, trips that are over are filed away as
 * manila folders. "Plan a trip" asks only where, the dates and (if you like) a budget.
 * /trips?trip=<id> opens one trip's folder (TripDetail.tsx).
 */

export const tripHref = (id: string) => `/trips?trip=${encodeURIComponent(id)}`;

export function TripsView() {
  const q = useSearchParams();
  const id = q.get('trip');
  const trips = useTrips();
  const { ready, today: plannerToday } = usePlanner();
  const today = plannerToday || todayKey();
  const trip = id ? trips.find(t => t.id === id) : undefined;
  if (!ready) return <div className="min-h-[70vh]" />;
  if (id && trip) return <TripDetail trip={trip} today={today} />;
  return <TripList trips={trips} today={today} missing={!!id} />;
}

/* ------------------------------------------------------------------ the list */

function TripList({ trips, today, missing }: { trips: Trip[]; today: string; missing: boolean }) {
  const w = useTripWords();
  const [adding, setAdding] = useState(false);
  const { ahead, past } = splitTrips(trips, today);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <div className="mx-auto max-w-[1180px] px-5 py-6 max-[640px]:px-3 max-[640px]:py-4">
      <PageHeader title="Trips" tip="trips">
        {!adding && trips.length > 0 && (
          <Button ref={opener} variant="primary" className="min-h-11" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{w.tr('Plan a trip')}</Button>
        )}
      </PageHeader>
      {missing && <p role="status" className="m-0 mb-4 text-[15px] text-mute">{w.tr('That trip isn’t here any more. It may have been deleted.')}</p>}

      {(adding || !trips.length) && (
        <NewTrip today={today} first={!trips.length} onCancel={trips.length ? () => { setAdding(false); requestAnimationFrame(() => opener.current?.focus()); } : undefined} />
      )}

      {ahead.length > 0 && (
        <section aria-labelledby="trips-ahead-h" className="mt-2">
          <h2 id="trips-ahead-h" className="m-0 mb-4 font-serif text-[1.25rem] font-semibold">{w.tr('Trips coming up')}</h2>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,330px),1fr))] gap-x-8 gap-y-7 p-0 pl-6 max-[640px]:pl-5">
            {ahead.map((t, i) => <li key={t.id}><TripTag trip={t} today={today} tilt={i % 2 ? 0.8 : -0.8} /></li>)}
          </ul>
        </section>
      )}

      {past.length > 0 && (
        <section aria-labelledby="trips-past-h" className="mt-10">
          <h2 id="trips-past-h" className="m-0 mb-4 font-serif text-[1.25rem] font-semibold">{w.tr('Past trips')}</h2>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-5 p-0">
            {past.map(t => (
              <li key={t.id}>
                <Link href={tripHref(t.id)} className="group block rounded-[10px] no-underline outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-acc">
                  <div className="transition-transform duration-200 ease-out group-hover:-translate-y-0.5 motion-reduce:transition-none">
                    <ShutFolder tab={t.place}>
                      {t.name !== t.place && <p className="m-0 mb-0.5 text-[16px] font-bold text-[#3b3122]">{t.name}</p>}
                      <p className="m-0 font-hand text-[21px] leading-tight font-bold text-[#3b3122] tabular-nums">{w.range(t)}</p>
                      <p className="m-0 mt-0.5 text-[15px] text-[#5d5440]">{w.daysN(tripLength(t))}</p>
                    </ShutFolder>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** a trip coming up, as a luggage tag hanging on its string; the whole tag opens the trip */
function TripTag({ trip, today, tilt }: { trip: Trip; today: string; tilt: number }) {
  const w = useTripWords();
  const st = tripStatus(trip, today);
  const pack = packingProgress(trip);
  const n = dayOfTrip(trip, today);
  const when = st === 'now' ? w.f('Day {n} of {total}', { n: n ?? 1, total: tripLength(trip) }) : w.until(daysUntil(trip, today));
  return (
    <Link href={tripHref(trip.id)} className="group block rounded-[8px] no-underline outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-acc">
      <motion.div style={{ rotate: tilt }} whileHover={{ rotate: tilt * 2, y: -2 }} transition={{ type: 'spring', duration: 0.3, bounce: 0 }} className="origin-left">
        <LuggageTag tone={st === 'now' ? 'red' : 'kraft'}>
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-hand text-[clamp(26px,6vw,32px)] leading-tight font-bold text-[#1f2b4d]">{trip.place}</span>
            <span className={cx('rounded-full px-2.5 py-0.5 text-[14px] font-bold whitespace-nowrap', st === 'now' ? 'bg-[#7d1f1f] text-[#fff3e6]' : 'bg-[#1f2b4d] text-[#f5ecd6]')}>{when}</span>
          </span>
          {trip.name !== trip.place && <span className="block text-[15px] font-semibold text-[#4a3d26]">{trip.name}</span>}
          <span className="mt-1 block text-[15px] text-[#4a3d26] tabular-nums">{w.range(trip)} · {w.nights(Math.max(0, tripLength(trip) - 1))}</span>
          <span className="mt-2 flex items-center gap-2 text-[14px] font-semibold text-[#4a3d26] tabular-nums">
            {/* how much is packed, as a row of stitches */}
            <span aria-hidden className="relative h-[6px] w-20 overflow-hidden rounded-full bg-[#0000001f] shadow-[inset_0_1px_1px_#0003]">
              <span className="absolute inset-0 origin-left rounded-full bg-[#2f7a48] transition-transform duration-300 ease-out" style={{ transform: `scaleX(${pack.frac})` }} />
            </span>
            {pack.total ? w.packed(pack.done, pack.total) : w.tr('Nothing packed yet')}
            {trip.budget ? <span className="ml-auto font-normal">{w.f('Budget {amt}', { amt: formatRupees(trip.budget) })}</span> : null}
          </span>
        </LuggageTag>
      </motion.div>
    </Link>
  );
}

/* ------------------------------------------------------------------ planning a trip */

function NewTrip({ today, first, onCancel }: { today: string; first: boolean; onCancel?: () => void }) {
  const w = useTripWords();
  const router = useRouter();
  const { showToast } = usePlanner();
  const [place, setPlace] = useState('');
  const [start, setStart] = useState(addDay(today, 7));
  const [end, setEnd] = useState(addDay(today, 10));
  const [budget, setBudget] = useState('');
  const [err, setErr] = useState<{ field: 'place' | 'dates' | 'budget'; text: string } | null>(null);
  const placeRef = useRef<HTMLInputElement>(null);
  // the first trip's form is the page itself, so it never asks; a second one closed by Esc or a link does
  const guard = useDiscard(!first && !!(place.trim() || budget.trim()));
  useEffect(() => { if (!first) placeRef.current?.focus(); }, [first]);
  const setLast = (v: string) => {
    setEnd(v);
    setErr(v && start && v < start ? { field: 'dates', text: w.tr('The last day can’t be before the first day.') } : null);
  };

  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    const bad = checkTrip(place, start, end);
    if (bad === 'place') { setErr({ field: 'place', text: w.tr('Where are you going? Type a place, like Goa.') }); placeRef.current?.focus(); return; }
    if (bad === 'dates') { setErr({ field: 'dates', text: w.tr('Pick the first and last day of the trip.') }); return; }
    if (bad === 'order') { setErr({ field: 'dates', text: w.tr('The last day can’t be before the first day.') }); return; }
    if (bad === 'long') { setErr({ field: 'dates', text: w.tr('A trip can be up to 60 days long.') }); return; }
    let paise: number | null = null;
    if (budget.trim()) {
      paise = parseRupees(budget);
      if (paise == null) { setErr({ field: 'budget', text: w.amountErr(budget, 'Type an amount, like 25,000, or leave it empty') }); return; }
    }
    const t = addTrip(place, start, end, paise);
    showToast(w.f('Trip to {place} planned', { place: t.place }));
    router.push(tripHref(t.id));
  };

  return (
    <Card aria-labelledby="trip-new-h" className="mb-8">
      <CardHeader id="trip-new-h" title={w.tr(first ? 'Plan your first trip' : 'Plan a trip')} icon={Luggage} />
      <form onSubmit={save} onKeyDown={e => { if (e.key === 'Escape' && onCancel) { e.stopPropagation(); guard.ask(onCancel); } }} noValidate
        className={cx('grid items-start gap-5 min-[760px]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]')}>
        <LuggageTag className="ml-6 max-[640px]:ml-5" tone="kraft">
          <label className="grid gap-1.5">
            <span className="text-[15px] font-bold text-[#4a3d26]">{w.tr('Where to?')}</span>
            <input ref={placeRef} value={place} onChange={e => { setPlace(e.target.value); setErr(null); }} autoComplete="off" enterKeyHint="next"
              placeholder={w.tr('Goa, Manali, Varanasi…')} aria-invalid={err?.field === 'place' || undefined} aria-describedby="trip-new-err"
              className={cx(FIELD, 'min-h-12 font-hand text-[22px] font-bold text-[#1f2b4d]')} />
          </label>
        </LuggageTag>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 max-[420px]:grid-cols-1">
            <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('First day')}
              <input type="date" value={start} min="2000-01-01" onChange={e => { const v = e.target.value; setStart(v); if (v && end < v) setEnd(v); setErr(null); }}
                aria-invalid={err?.field === 'dates' || undefined} aria-describedby="trip-new-err" className={cx(FIELD, 'font-normal')} />
            </label>
            <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Last day')}
              <input type="date" value={end} min={start || undefined} onChange={e => setLast(e.target.value)}
                aria-invalid={err?.field === 'dates' || undefined} aria-describedby="trip-new-err" className={cx(FIELD, 'font-normal')} />
            </label>
          </div>
          <div className="grid gap-1.5 text-[15px] font-semibold">
            <span id="trip-new-budget-l">{w.tr('Budget (optional)')}</span>
            <RupeeInput value={budget} onChange={v => { setBudget(v); setErr(null); }} label={w.tr('Trip budget in rupees (optional)')} invalid={err?.field === 'budget'} describedBy="trip-new-err" onEnter={() => save()} />
          </div>
          <p id="trip-new-err" role="alert" className={cx('m-0 text-[15px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]', !err && 'sr-only')}>{err?.text}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" className="min-h-11 px-5 text-[16px]">{w.tr('Plan trip')}</Button>
            {onCancel && <Button type="button" variant="ghost" className="min-h-11" onClick={onCancel}>{w.tr('Cancel')}</Button>}
          </div>
          {guard.confirm}
        </div>
      </form>
    </Card>
  );
}
