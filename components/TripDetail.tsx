'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CalendarDays, CloudSun, NotebookPen, Pencil, Ticket, Trash2, Wallet, Backpack } from 'lucide-react';
import { Button, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { RupeeInput, useDiscard } from './MoneyArt';
import { FIELD, FolderTab, OpenFolder } from './TripArt';
import { TripBookings, TripMoneyTab, TripNotes, TripPacking, TripPlan, TripWeather } from './TripSections';
import { useTripWords } from './TripWords';
import { paiseToInput, parseRupees } from '@/lib/money';
import { checkTrip, dayOfTrip, daysUntil, deleteTrip, tripLength, tripStatus, updateTrip, type Trip } from '@/lib/trips';

/*
 * One trip, as an open manila folder with index tabs: Day by day, Packing, Bookings, Money, Notes, Weather.
 * The tabs behave as a tab list (one Tab stop, arrow keys move between them).
 */

const TABS = [
  { id: 'plan', label: 'Day by day', Icon: CalendarDays },
  { id: 'packing', label: 'Packing', Icon: Backpack },
  { id: 'bookings', label: 'Bookings', Icon: Ticket },
  { id: 'money', label: 'Money', Icon: Wallet },
  { id: 'notes', label: 'Notes', Icon: NotebookPen },
  { id: 'weather', label: 'Weather', Icon: CloudSun },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function TripDetail({ trip, today }: { trip: Trip; today: string }) {
  const w = useTripWords();
  const router = useRouter();
  const { showToast } = usePlanner();
  const [tab, setTab] = useState<TabId>('plan');
  const [editing, setEditing] = useState(false);
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const editBtn = useRef<HTMLButtonElement>(null);
  const st = tripStatus(trip, today);
  const n = dayOfTrip(trip, today);
  const status = st === 'now' ? w.f('Day {n} of {total}', { n: n ?? 1, total: tripLength(trip) })
    : st === 'upcoming' ? w.until(daysUntil(trip, today)) : w.tr('Trip over');

  const onTabKey = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex(x => x.id === tab);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : step ? (i + step + TABS.length) % TABS.length : -1;
    if (to < 0) return;
    e.preventDefault();
    setTab(TABS[to].id);
    tabsRef.current[to]?.focus();
  };

  const remove = () => {
    const undo = deleteTrip(trip.id);
    router.push('/trips');
    if (undo) showToast(w.f('Deleted the trip to {place}', { place: trip.place }), { label: w.tr('Undo'), run: undo });
  };

  return (
    <div className="mx-auto max-w-[1000px] px-5 py-6 max-[640px]:px-3 max-[640px]:py-4">
      <BackToTrips />
      {editing ? (
        <EditTrip trip={trip} onDone={() => { setEditing(false); requestAnimationFrame(() => editBtn.current?.focus()); }} />
      ) : (
        <div className="mb-6 flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="mr-auto min-w-0">
            <h1 className="m-0 text-[clamp(28px,4vw,40px)] leading-[1.1] font-bold tracking-[-0.02em] break-words">{trip.name}</h1>
            <p className="m-0 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] text-mute tabular-nums">
              {trip.name !== trip.place && <span>{trip.place} ·</span>}
              <span>{w.range(trip)}</span><span aria-hidden>·</span><span>{w.daysN(tripLength(trip))}</span>
              <span className={cx('rounded-full px-2.5 py-0.5 text-[14px] font-semibold ring-1', st === 'now' ? 'bg-[#b3261e1a] text-[#a3231a] ring-[#b3261e40] dark:text-[#ff9b8f]' : st === 'upcoming' ? 'bg-soft text-ink ring-line' : 'bg-soft text-mute ring-line')}>{status}</span>
            </p>
          </div>
          <div className="flex gap-2">
            <Button ref={editBtn} variant="ghost" className="min-h-11" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden />{w.tr('Change trip')}</Button>
            <Button variant="ghost" className="min-h-11 text-[#b3261e] dark:text-[#ff9b8f]" onClick={remove}><Trash2 size={16} aria-hidden />{w.tr('Delete')}</Button>
          </div>
        </div>
      )}

      <OpenFolder
        tabs={
          <div role="tablist" aria-label={w.f('{place} trip', { place: trip.place })} onKeyDown={onTabKey} className="flex w-max min-w-full gap-1 pt-1">
            {TABS.map((x, i) => (
              <FolderTab key={x.id} id={`trip-tab-${x.id}`} aria-controls={`trip-panel-${x.id}`} active={tab === x.id}
                ref={el => { tabsRef.current[i] = el; }} onClick={() => setTab(x.id)}>
                <x.Icon size={16} aria-hidden />{w.tr(x.label)}
              </FolderTab>
            ))}
          </div>
        }
      >
        <div role="tabpanel" id={`trip-panel-${tab}`} aria-labelledby={`trip-tab-${tab}`} tabIndex={-1} className="outline-none">
          {tab === 'plan' && <TripPlan trip={trip} today={today} />}
          {tab === 'packing' && <TripPacking trip={trip} />}
          {tab === 'bookings' && <TripBookings trip={trip} />}
          {tab === 'money' && <TripMoneyTab trip={trip} today={today} />}
          {tab === 'notes' && <TripNotes trip={trip} />}
          {tab === 'weather' && <TripWeather trip={trip} />}
        </div>
      </OpenFolder>
    </div>
  );
}

/** changing the trip: its name, place, dates and budget */
function EditTrip({ trip, onDone }: { trip: Trip; onDone: () => void }) {
  const w = useTripWords();
  const [name, setName] = useState(trip.name);
  const [place, setPlace] = useState(trip.place);
  const [start, setStart] = useState(trip.start);
  const [end, setEnd] = useState(trip.end);
  const [budget, setBudget] = useState(trip.budget ? paiseToInput(trip.budget) : '');
  const [err, setErr] = useState('');
  const guard = useDiscard(name !== trip.name || place !== trip.place || start !== trip.start || end !== trip.end || budget !== (trip.budget ? paiseToInput(trip.budget) : ''));
  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    const bad = checkTrip(place, start, end);
    if (bad === 'place') return setErr(w.tr('Where are you going? Type a place, like Goa.'));
    if (bad === 'dates') return setErr(w.tr('Pick the first and last day of the trip.'));
    if (bad === 'order') return setErr(w.tr('The last day can’t be before the first day.'));
    if (bad === 'long') return setErr(w.tr('A trip can be up to 60 days long.'));
    const b = budget.trim() ? parseRupees(budget) : null;
    if (budget.trim() && b == null) return setErr(w.amountErr(budget, 'Type an amount, like 25,000, or leave it empty'));
    updateTrip(trip.id, { name: name.trim() || place.trim(), place: place.trim(), start, end, budget: b });
    onDone();
  };
  const moved = start !== trip.start;
  return (
    <form onSubmit={save} noValidate onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(onDone); } }}
      aria-label={w.tr('Change trip')} className="mb-6 grid gap-3 rounded-[10px] bg-panel p-5 shadow-card ring-1 ring-line/70 card">
      <div className="grid gap-3 min-[700px]:grid-cols-2">
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Trip name')}
          <input value={name} onChange={e => { setName(e.target.value); setErr(''); }} autoFocus className={cx(FIELD, 'font-normal')} />
        </label>
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Place')}
          <input value={place} onChange={e => { setPlace(e.target.value); setErr(''); }} className={cx(FIELD, 'font-normal')} />
        </label>
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('First day')}
          <input type="date" value={start} onChange={e => { const v = e.target.value; setStart(v); if (v && end < v) setEnd(v); setErr(''); }} className={cx(FIELD, 'font-normal')} />
        </label>
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Last day')}
          <input type="date" value={end} min={start || undefined} className={cx(FIELD, 'font-normal')}
            onChange={e => { const v = e.target.value; setEnd(v); setErr(v && start && v < start ? w.tr('The last day can’t be before the first day.') : ''); }} />
        </label>
        <div className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Budget (optional)')}
          <RupeeInput value={budget} onChange={v => { setBudget(v); setErr(''); }} label={w.tr('Trip budget in rupees (optional)')} onEnter={() => save()} />
        </div>
      </div>
      {moved && <p className="m-0 text-[15px] text-mute">{w.tr('The day-by-day plan moves with the new dates.')}</p>}
      <p role="alert" className={cx('m-0 text-[15px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]', !err && 'sr-only')}>{err}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" className="min-h-11">{w.tr('Save')}</Button>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>
      </div>
      {guard.confirm}
    </form>
  );
}

/** "All trips", back to the list */
export function BackToTrips() {
  const w = useTripWords();
  return (
    <Link href="/trips" className="mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-full pr-3 text-[15px] font-semibold text-acc-strong no-underline hover:underline">
      <ArrowLeft size={17} aria-hidden />{w.tr('All trips')}
    </Link>
  );
}
