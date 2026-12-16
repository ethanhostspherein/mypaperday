'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Reorder, useDragControls } from 'motion/react';
import {
  ArrowDown, ArrowRight, ArrowUp, Bus, CloudOff, RotateCw, CarTaxiFront, Copy, GripVertical, Hotel, Pencil, Plane, Plus, Ticket, TrainFront, Trash2, X,
} from 'lucide-react';
import { Button, Check, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { RupeeInput, useDiscard } from './MoneyArt';
import { Barcode, FIELD, LuggageTag, TicketStub } from './TripArt';
import { KIND_NAMES, useTripWords } from './TripWords';
import { celebrate } from '@/lib/celebrate';
import { todayKey } from '@/lib/dates';
import { usePrefs } from '@/lib/prefs';
import { wmo } from '@/lib/wmo';
import type { Forecast, Place } from '@/lib/sources';
import { DEFAULT_CATS, addSpend, deleteSpend, formatRupees, paiseToInput, parseRupees, updateSpend, useMoney } from '@/lib/money';
import {
  BOOKING_KINDS, TEMPLATES, TEMPLATE_KEYS, TEMPLATE_NAMES, addPackItem, addPlanItem, applyTemplate, deleteBooking, deletePackItem, deletePlanItem,
  movePlanItem, packingProgress, pickPlace, weatherQuery, saveBooking, setPlanOrder, sortedBookings, togglePack, tripDays, tripMoney, tripSpends, tripStatus, unpackAll,
  updatePlanItem, updateTrip, type Booking, type BookingKind, type PlanItem, type Trip,
} from '@/lib/trips';

/*
 * What's inside a trip's folder, one sheet per tab: the day-by-day plan on ruled paper, the packing list
 * on a luggage tag, the bookings as ticket stubs, the trip's money, notes, and the weather while it's forecast.
 * Everything here sits on paper (see PAPER_VARS in TripArt.tsx), so the ink is always dark.
 */

const ERR = 'm-0 text-[15px] font-semibold text-[#b3261e]';
/** a small square paper button for a row's actions; 44px to the touch */
const ROW_BTN = 'relative grid size-9 flex-none cursor-pointer place-items-center rounded-lg text-[#5d5440] transition-colors hover:bg-[#0000000d] hover:text-[#2a2418] focus-visible:outline-2 focus-visible:outline-[#2c4a78] disabled:cursor-default disabled:opacity-35 pointer-coarse:size-11';
const H3 = 'm-0 font-serif text-[1.125rem] font-semibold text-[#2a2418]';

/* ------------------------------------------------------------------ day by day */

export function TripPlan({ trip, today }: { trip: Trip; today: string }) {
  const w = useTripWords();
  const days = tripDays(trip);
  // plans left on days outside the trip (after its dates were shortened) stay visible, at the end
  const outside = Object.keys(trip.plan).filter(d => d < trip.start || d > trip.end).sort();
  return (
    <div className="grid gap-7">
      <p className="m-0 text-[15px] text-[#5d5440]">{w.tr('Write down what you want to do each day. Drag the handle, or use its arrow keys, to change the order.')}</p>
      {days.map((d, i) => <DayPlan key={d} trip={trip} day={d} label={w.f('Day {n}', { n: i + 1 })} isToday={d === today} />)}
      {outside.map(d => <DayPlan key={d} trip={trip} day={d} label={w.tr('Not on the trip dates any more')} isToday={false} />)}
    </div>
  );
}

function DayPlan({ trip, day, label, isToday }: { trip: Trip; day: string; label: string; isToday: boolean }) {
  const w = useTripWords();
  const items = trip.plan[day] ?? [];
  const byId = new Map(items.map(i => [i.id, i]));
  // while dragging, the order lives here; it is saved when the item is let go
  const [order, setOrder] = useState<string[] | null>(null);
  const dragged = useRef<string[] | null>(null);
  const shown = (order ?? items.map(i => i.id)).filter(id => byId.has(id));
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const done = items.filter(i => i.done).length;
  const hid = `plan-h-${day}`;

  const commit = () => { if (dragged.current) setPlanOrder(trip.id, day, dragged.current); dragged.current = null; setOrder(null); };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addPlanItem(trip.id, day, text, time || undefined);
    setText(''); setTime('');
  };

  return (
    <section aria-labelledby={hid}>
      <h3 id={hid} className={cx(H3, 'mb-1.5 flex flex-wrap items-baseline gap-x-2.5')}>
        <span>{label}</span>
        <span className="font-sans text-[15px] font-normal text-[#5d5440]">{w.longDay(day)}</span>
        {isToday && <span className="-rotate-2 rounded-[3px] bg-[#e9a23b] px-1.5 font-sans text-[14px] font-bold text-[#2a2418] shadow-[0_1px_1px_#0003]">{w.tr('today')}</span>}
        {items.length > 0 && <span className="ml-auto font-sans text-[14px] font-normal text-[#5d5440] tabular-nums">{w.f('{done} of {total} done', { done, total: items.length })}</span>}
      </h3>
      {/* ruled paper with a red margin line; the grips sit in the margin */}
      <div className="relative rounded-[2px] [background:linear-gradient(90deg,#0000_39px,#e8a3a3_39px,#e8a3a3_40px,#0000_40px)] max-[640px]:[background:linear-gradient(90deg,#0000_35px,#e8a3a3_35px,#e8a3a3_36px,#0000_36px)]">
        <Reorder.Group as="ol" axis="y" values={shown} onReorder={o => { dragged.current = o; setOrder(o); }} className="m-0 list-none p-0" aria-label={w.f('Plan for {day}', { day: w.dayName(day) })}>
          {shown.map((id, idx) => (
            <PlanRow key={id} item={byId.get(id)!} index={idx} count={shown.length} tripId={trip.id} day={day} onDragEnd={commit} />
          ))}
        </Reorder.Group>
        <form onSubmit={add} className="flex min-h-12 items-center gap-2 border-b border-[#bfd0e4] pl-[48px] max-[640px]:pl-[42px]">
          <input type="time" value={time} onChange={e => setTime(e.target.value)} aria-label={w.f('Time (optional) for {day}', { day: w.dayName(day) })}
            className="min-h-11 w-[112px] flex-none rounded-lg bg-transparent px-1 text-[15px] text-[#2a2418] tabular-nums outline-none [color-scheme:light] focus-visible:ring-2 focus-visible:ring-[#2c4a78] max-[640px]:w-[96px]" />
          <input value={text} onChange={e => setText(e.target.value)} placeholder={w.tr('+ Add a plan')} enterKeyHint="done"
            aria-label={w.f('Add a plan for {day}', { day: w.dayName(day) })}
            className="min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-1 font-hand text-[19px] font-semibold text-[#1f2b4d] outline-none placeholder:text-[#8f856f] focus-visible:ring-2 focus-visible:ring-[#2c4a78]" />
          {text.trim() && <button type="submit" className={ROW_BTN} aria-label={w.tr('Add')}><Plus size={18} aria-hidden /></button>}
        </form>
      </div>
    </section>
  );
}

function PlanRow({ item, index, count, tripId, day, onDragEnd }: { item: PlanItem; index: number; count: number; tripId: string; day: string; onDragEnd: () => void }) {
  const w = useTripWords();
  const { showToast } = usePlanner();
  const controls = useDragControls();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [time, setTime] = useState(item.time ?? '');
  const openBtn = useRef<HTMLButtonElement>(null);
  const grip = useRef<HTMLButtonElement>(null);
  const guard = useDiscard(editing && (text.trim() !== item.text || time !== (item.time ?? '')));

  const move = (to: number) => {
    if (to < 0 || to >= count) return;
    movePlanItem(tripId, day, index, to);
  };
  const close = () => { setEditing(false); requestAnimationFrame(() => openBtn.current?.focus()); };
  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) return;
    updatePlanItem(tripId, day, item.id, { text: text.trim(), time: time || undefined });
    close();
  };
  const remove = () => {
    const undo = deletePlanItem(tripId, day, item.id);
    if (undo) showToast(w.f('Removed “{text}”', { text: item.text }), { label: w.tr('Undo'), run: undo });
  };

  return (
    <Reorder.Item value={item.id} dragListener={false} dragControls={controls} onDragEnd={onDragEnd} as="li"
      className="relative border-b border-[#bfd0e4] bg-[#fffdf8]/0" whileDrag={{ scale: 1.02, backgroundColor: '#fffdf8', boxShadow: '0 10px 20px -10px #0006', zIndex: 3 }}>
      {editing ? (
        <form onSubmit={save} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(close); } }} className="grid gap-2 py-2 pl-[48px] max-[640px]:pl-[42px]">
          <div className="flex flex-wrap gap-2">
            <input type="time" value={time} onChange={e => setTime(e.target.value)} aria-label={w.tr('Time (optional)')} className={cx(FIELD, 'w-[124px] tabular-nums')} />
            <input value={text} onChange={e => setText(e.target.value)} autoFocus aria-label={w.tr('Plan')} className={cx(FIELD, 'min-w-[160px] flex-1')} />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="submit" variant="primary" className="min-h-11">{w.tr('Save')}</Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={close}>{w.tr('Cancel')}</Button>
            <button type="button" className={ROW_BTN} disabled={index === 0} onClick={() => move(index - 1)} aria-label={w.tr('Move up')}><ArrowUp size={17} aria-hidden /></button>
            <button type="button" className={ROW_BTN} disabled={index === count - 1} onClick={() => move(index + 1)} aria-label={w.tr('Move down')}><ArrowDown size={17} aria-hidden /></button>
            <button type="button" className={cx(ROW_BTN, 'ml-auto text-[#b3261e]')} onClick={remove} aria-label={w.f('Remove “{text}”', { text: item.text })}><Trash2 size={17} aria-hidden /></button>
          </div>
          {guard.confirm}
        </form>
      ) : (
        <div className="flex min-h-12 items-center gap-2">
          {/* the handle: drag it, or press the up and down arrow keys on it */}
          <button ref={grip} type="button" onPointerDown={e => controls.start(e)}
            onKeyDown={e => {
              if (e.key === 'ArrowUp' && index > 0) { e.preventDefault(); move(index - 1); requestAnimationFrame(() => grip.current?.focus()); }
              if (e.key === 'ArrowDown' && index < count - 1) { e.preventDefault(); move(index + 1); requestAnimationFrame(() => grip.current?.focus()); }
            }}
            aria-label={w.f('Move “{text}”, {n} of {total}. Use the up and down arrow keys.', { text: item.text, n: index + 1, total: count })}
            className={cx(ROW_BTN, 'ml-0.5 w-9 cursor-grab touch-none text-[#a89c80] active:cursor-grabbing pointer-coarse:-ml-1 pointer-coarse:w-11')}>
            <GripVertical size={18} aria-hidden />
          </button>
          <span className="ml-1 flex-none max-[640px]:ml-0"><Check done={!!item.done} label={item.text} onToggle={() => updatePlanItem(tripId, day, item.id, { done: !item.done })} /></span>
          <button ref={openBtn} type="button" onClick={() => { setText(item.text); setTime(item.time ?? ''); setEditing(true); }}
            aria-label={w.f('Change “{text}”', { text: item.text })}
            className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-baseline gap-2.5 rounded-lg px-1 py-1.5 text-left hover:bg-[#0000000a] focus-visible:outline-2 focus-visible:outline-[#2c4a78]">
            {item.time && <span className="flex-none text-[15px] font-semibold text-[#5d5440] tabular-nums">{item.time}</span>}
            <span className={cx('min-w-0 font-hand text-[19px] leading-snug font-semibold break-words text-[#1f2b4d]', item.done && 'text-[#8f856f] line-through decoration-1')}>{item.text}</span>
          </button>
        </div>
      )}
    </Reorder.Item>
  );
}

/* ------------------------------------------------------------------ packing */

export function TripPacking({ trip }: { trip: Trip }) {
  const w = useTripWords();
  const { showToast } = usePlanner();
  const p = packingProgress(trip);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const listRef = useRef<HTMLUListElement>(null);

  const addTemplate = (k: (typeof TEMPLATE_KEYS)[number]) => {
    const name = w.tr(TEMPLATE_NAMES[k]);
    const n = applyTemplate(trip.id, TEMPLATES[k].map(w.tr));
    showToast(n ? w.f('Added {n} things from {name}', { n, name }) : w.f('Everything from {name} is already on the list', { name }));
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (!addPackItem(trip.id, text)) { setErr(w.f('“{text}” is already on the list', { text: text.trim() })); return; }
    setText(''); setErr('');
  };
  const toggle = (id: string, done: boolean, el: HTMLElement | null) => {
    togglePack(trip.id, id, done);
    if (done && p.done + 1 === p.total) {
      celebrate('confetti', { at: el });
      showToast(w.tr('All packed! Have a good trip.'));
    }
  };

  return (
    <div className="grid gap-6">
      <section aria-labelledby="pack-tpl-h">
        <h3 id="pack-tpl-h" className={cx(H3, 'mb-1')}>{w.tr('Start from a list')}</h3>
        <p className="m-0 mb-3 text-[15px] text-[#5d5440]">{w.tr('Add one or more. Things already on your list are not added twice.')}</p>
        <div className="flex flex-wrap gap-2">
          {TEMPLATE_KEYS.map(k => (
            <button key={k} type="button" onClick={() => addTemplate(k)}
              className="relative inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[6px] py-1 pr-3.5 pl-5 text-[15px] font-semibold text-[#2a2418] ring-1 ring-[#d4c7a3] [background:linear-gradient(180deg,#fffaf0,#f3ead3)] shadow-[0_1px_0_#ffffff_inset,0_1px_2px_#0000002e,0_3px_6px_-3px_#0000003a] transition-[transform,box-shadow] duration-150 hover:-translate-y-px active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a78]">
              <i aria-hidden className="absolute top-1/2 left-2 -mt-[4px] size-2 rounded-full bg-[#cbbd98] shadow-[inset_0_1px_1px_#0006]" />
              <Plus size={15} aria-hidden />{w.tr(TEMPLATE_NAMES[k])}
            </button>
          ))}
        </div>
      </section>

      <LuggageTag tone="cream" className="ml-5 max-[640px]:ml-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className={H3}>{w.tr('Packing list')}</h3>
          <p className="m-0 text-[15px] font-bold text-[#2f5a3a] tabular-nums" role="status">{p.total ? w.packed(p.done, p.total) : w.tr('Nothing on the list yet')}</p>
        </div>
        {p.total > 0 && (
          <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-[#0000001a] shadow-[inset_0_1px_2px_#0003]">
            <div className="h-full origin-left rounded-full bg-[linear-gradient(180deg,#4f9d68,#2f7a48)] transition-transform duration-300 ease-out" style={{ transform: `scaleX(${p.frac})` }} />
          </div>
        )}
        {p.total > 0 && (
          <ul ref={listRef} aria-label={w.tr('Packing list')} className="m-0 mt-3 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-x-6 p-0">
            {trip.packing.map(item => (
              <li key={item.id} className="group flex min-h-11 items-center gap-3 border-b border-dashed border-[#d6cbb0]">
                <Check done={item.done} label={item.text} onToggle={() => toggle(item.id, !item.done, listRef.current)} />
                <span className={cx('min-w-0 flex-1 text-[16px] break-words', item.done && 'text-[#8f856f] line-through decoration-1')}>{item.text}</span>
                <button type="button" className={cx(ROW_BTN, 'opacity-60 group-hover:opacity-100 focus-visible:opacity-100')}
                  aria-label={w.f('Remove “{text}”', { text: item.text })}
                  onClick={() => { const undo = deletePackItem(trip.id, item.id); if (undo) showToast(w.f('Removed “{text}”', { text: item.text }), { label: w.tr('Undo'), run: undo }); }}>
                  <X size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={add} className="mt-3 flex gap-2">
          <input value={text} onChange={e => { setText(e.target.value); setErr(''); }} placeholder={w.tr('Add something to pack')} aria-label={w.tr('Add something to pack')}
            aria-invalid={!!err || undefined} aria-describedby="pack-err" className={cx(FIELD, 'min-w-0 flex-1')} />
          <Button type="submit" variant="primary" className="min-h-11" aria-label={w.tr('Add')}><Plus size={18} aria-hidden /><span className="max-[420px]:sr-only">{w.tr('Add')}</span></Button>
        </form>
        <p id="pack-err" role="alert" className={cx(ERR, 'mt-1', !err && 'sr-only')}>{err}</p>
        {p.done > 0 && (
          <Button variant="link" className="mt-2 text-[#5d5440]" onClick={() => { unpackAll(trip.id); showToast(w.tr('Everything unticked, ready to pack for home')); }}>
            {w.tr('Untick all, to pack for home')}
          </Button>
        )}
      </LuggageTag>
    </div>
  );
}

/* ------------------------------------------------------------------ bookings */

const KIND_ICON: Record<BookingKind, typeof Plane> = { train: TrainFront, flight: Plane, bus: Bus, hotel: Hotel, cab: CarTaxiFront, other: Ticket };
const TITLE_HINT: Record<BookingKind, string> = {
  train: 'Train name and number, like Rajdhani 12951', flight: 'Airline and flight, like 6E 2135', bus: 'Bus operator, like KSRTC Airavat',
  hotel: 'Hotel name', cab: 'Cab, like airport pickup', other: 'What it is',
};
const REF_LABEL: Record<BookingKind, string> = { train: 'PNR', flight: 'PNR', bus: 'Ticket number', hotel: 'Booking number', cab: 'Booking number', other: 'Reference' };

export function TripBookings({ trip }: { trip: Trip }) {
  const w = useTripWords();
  const { showToast } = usePlanner();
  const [form, setForm] = useState<Booking | 'new' | null>(null);
  const addBtn = useRef<HTMLButtonElement>(null);
  const list = sortedBookings(trip.bookings);
  const closeForm = () => { setForm(null); requestAnimationFrame(() => addBtn.current?.focus()); };
  const when = (iso: string) => {
    const [d, t] = iso.split('T');
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return iso;
    const at = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), +(t?.slice(0, 2) ?? 0), +(t?.slice(3, 5) ?? 0));
    return new Intl.DateTimeFormat(w.locale, { weekday: 'short', day: 'numeric', month: 'short', ...(t ? { hour: 'numeric', minute: '2-digit' } : {}) }).format(at);
  };
  const copy = async (b: Booking) => {
    try {
      await navigator.clipboard.writeText(b.ref!);
      showToast(w.f('{label} {ref} copied', { label: w.tr(REF_LABEL[b.kind]), ref: b.ref! }));
    } catch {
      showToast(w.tr('Couldn’t copy. Select the number and copy it yourself.'));
    }
  };

  return (
    <div className="grid gap-5">
      {!list.length && form == null && <p className="m-0 text-[16px] text-[#5d5440]">{w.tr('Keep your train, flight, bus, hotel and cab bookings here, with the PNR ready to copy.')}</p>}
      {list.length > 0 && (
        <ul aria-label={w.tr('Bookings')} className="m-0 grid list-none gap-4 p-0">
          {list.map(b => {
            const Icon = KIND_ICON[b.kind];
            if (form !== 'new' && form?.id === b.id) return <li key={b.id}><BookingForm tripId={trip.id} booking={b} onDone={closeForm} /></li>;
            return (
              <li key={b.id}>
                <TicketStub kind={b.kind} icon={<Icon size={16} aria-hidden />}
                  band={<>{w.kind(b.kind)}{b.when && <span className="font-semibold tracking-normal normal-case opacity-90"> · {when(b.when)}</span>}</>}
                  stub={b.ref ? (
                    <>
                      <span className="grid justify-items-center gap-0.5 max-[520px]:justify-items-start">
                        <span className="text-[14px] font-bold tracking-[0.1em] uppercase opacity-80">{w.tr(REF_LABEL[b.kind])}</span>
                        <span className="font-mono text-[17px] font-bold break-all">{b.ref}</span>
                        <Barcode seed={b.ref} className="mt-1 opacity-80 max-[520px]:hidden" />
                      </span>
                      <button type="button" onClick={() => copy(b)} aria-label={w.f('Copy {label} {ref}', { label: w.tr(REF_LABEL[b.kind]), ref: b.ref })}
                        className="mt-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-[#ffffffb3] px-3 text-[14px] font-bold ring-1 ring-[#00000026] shadow-[0_1px_0_#fff_inset,0_1px_2px_#0002] transition-transform active:scale-[.96] focus-visible:outline-2 focus-visible:outline-[#2c4a78] max-[520px]:mt-0">
                        <Copy size={15} aria-hidden />{w.tr('Copy')}
                      </button>
                    </>
                  ) : undefined}
                >
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-[18px] leading-snug font-bold break-words">{b.title}</p>
                      {b.note && <p className="m-0 mt-1 text-[15px] break-words opacity-85">{b.note}</p>}
                    </div>
                    <button type="button" className={ROW_BTN} aria-label={w.f('Change {title}', { title: b.title })} onClick={() => setForm(b)}><Pencil size={16} aria-hidden /></button>
                    <button type="button" className={ROW_BTN} aria-label={w.f('Delete {title}', { title: b.title })}
                      onClick={() => { const undo = deleteBooking(trip.id, b.id); if (undo) showToast(w.f('Deleted {title}', { title: b.title }), { label: w.tr('Undo'), run: undo }); }}>
                      <Trash2 size={16} aria-hidden />
                    </button>
                  </div>
                </TicketStub>
              </li>
            );
          })}
        </ul>
      )}
      {form === 'new' ? <BookingForm tripId={trip.id} onDone={closeForm} /> : (
        <div><Button ref={addBtn} variant="primary" className="min-h-11" onClick={() => setForm('new')}><Plus size={18} aria-hidden />{w.tr('Add a booking')}</Button></div>
      )}
    </div>
  );
}

function BookingForm({ tripId, booking, onDone }: { tripId: string; booking?: Booking; onDone: () => void }) {
  const w = useTripWords();
  const [kind, setKind] = useState<BookingKind>(booking?.kind ?? 'train');
  const [title, setTitle] = useState(booking?.title ?? '');
  const [ref, setRef] = useState(booking?.ref ?? '');
  const [when, setWhen] = useState(booking?.when ?? '');
  const [note, setNote] = useState(booking?.note ?? '');
  const [err, setErr] = useState('');
  const guard = useDiscard(kind !== (booking?.kind ?? 'train') || title.trim() !== (booking?.title ?? '') || ref.trim() !== (booking?.ref ?? '') || when !== (booking?.when ?? '') || note.trim() !== (booking?.note ?? ''));
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setErr(w.tr('Give it a name, like the train or the hotel')); return; }
    saveBooking(tripId, { id: booking?.id, kind, title, ref, when, note });
    onDone();
  };
  return (
    <form onSubmit={save} noValidate onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(onDone); } }}
      aria-label={w.tr(booking ? 'Change booking' : 'New booking')}
      className="grid gap-3 rounded-[8px] bg-[#fbf7ec] p-4 ring-1 ring-[#e0d5bb] shadow-[inset_0_1px_3px_#0000001a]">
      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-[15px] font-semibold">{w.tr('What kind?')}</legend>
        <div className="flex flex-wrap gap-2">
          {BOOKING_KINDS.map(k => {
            const Icon = KIND_ICON[k];
            return (
              <label key={k} className="relative">
                <input type="radio" name={`kind-${booking?.id ?? 'new'}`} value={k} checked={kind === k} onChange={() => setKind(k)} className="peer sr-only" />
                <span className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-[#fffdf7] px-3.5 text-[15px] font-semibold text-[#4a3d26] ring-1 ring-[#d6cbaa] shadow-[0_1px_0_#fff_inset,0_1px_2px_#0001] peer-checked:bg-[#1f2b4d] peer-checked:text-[#fffaf0] peer-checked:ring-[#1f2b4d] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#2c4a78]">
                  <Icon size={16} aria-hidden />{w.tr(KIND_NAMES[k])}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Name')}
        <input value={title} onChange={e => { setTitle(e.target.value); setErr(''); }} placeholder={w.tr(TITLE_HINT[kind])} aria-invalid={!!err || undefined} aria-describedby="booking-err"
          autoFocus={!booking} className={cx(FIELD, 'font-normal')} />
      </label>
      <div className="grid gap-3 min-[560px]:grid-cols-2">
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.f('{label} (optional)', { label: w.tr(REF_LABEL[kind]) })}
          <input value={ref} onChange={e => setRef(e.target.value)} autoComplete="off" spellCheck={false} className={cx(FIELD, 'font-mono font-normal tracking-wide')} />
        </label>
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('When (optional)')}
          <input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} className={cx(FIELD, 'font-normal')} />
        </label>
      </div>
      <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Note (optional)')}
        <input value={note} onChange={e => setNote(e.target.value)} placeholder={w.tr('Seat, coach, platform, check-in time…')} className={cx(FIELD, 'font-normal')} />
      </label>
      <p id="booking-err" role="alert" className={cx(ERR, !err && 'sr-only')}>{err}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" className="min-h-11">{w.tr('Save')}</Button>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>
      </div>
      {guard.confirm}
    </form>
  );
}

/* ------------------------------------------------------------------ money */

const MONEY_INK = { none: '#1f2b4d', ok: '#2f7a48', near: '#9a5a08', over: '#b3261e' } as const;

export function TripMoneyTab({ trip, today }: { trip: Trip; today: string }) {
  const w = useTripWords();
  const m = useMoney();
  const { showToast } = usePlanner();
  const st = tripMoney(trip, m.spends);
  const spends = tripSpends(m.spends, trip.id);
  const [adding, setAdding] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budget, setBudget] = useState(trip.budget ? paiseToInput(trip.budget) : '');
  const [budgetErr, setBudgetErr] = useState('');
  const addBtn = useRef<HTMLButtonElement>(null);
  const budgetGuard = useDiscard(budgetOpen && budget.trim() !== (trip.budget ? paiseToInput(trip.budget) : ''));
  const catName = (c: string) => (DEFAULT_CATS.includes(c) ? w.tr(c) : c);
  const saveBudget = () => {
    if (!budget.trim()) { updateTrip(trip.id, { budget: null }); setBudgetOpen(false); return; }
    const p = parseRupees(budget);
    if (p == null) { setBudgetErr(w.amountErr(budget, 'Type an amount, like 25,000, or leave it empty')); return; }
    updateTrip(trip.id, { budget: p });
    setBudgetOpen(false);
  };
  const rows: [string, string, string?][] = [
    [w.tr('Spent on this trip'), formatRupees(st.spent)],
    ...(st.budget ? [
      [w.tr('Trip budget'), formatRupees(st.budget)] as [string, string],
      [st.left >= 0 ? w.tr('Left') : w.tr('Over budget'), formatRupees(Math.abs(st.left)), MONEY_INK[st.state]] as [string, string, string],
    ] : []),
  ];

  return (
    <div className="grid gap-6">
      {/* a till receipt with the trip's totals */}
      <div className="max-w-[420px] [filter:drop-shadow(0_1px_1px_#0000002a)_drop-shadow(0_5px_6px_#0000001f)]">
        <dl className="m-0 grid gap-1 rounded-t-[3px] px-4 pt-3 pb-5 font-mono text-[15px] text-[#2d2a24] [background:var(--grain),linear-gradient(180deg,#fdfcf8,#f1ede2)] [background-size:240px_240px,auto] [mask:linear-gradient(#000,#000)_top/100%_calc(100%-7px)_no-repeat,conic-gradient(from_135deg_at_50%_0,#000_90deg,#0000_0)_bottom/12px_7px_repeat-x]">
          {rows.map(([k, v, ink]) => (
            <div key={k} className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#cfc8b6] pb-1 last:border-0">
              <dt>{k}</dt><dd className="m-0 font-bold tabular-nums" style={ink ? { color: ink } : undefined}>{v}</dd>
            </div>
          ))}
          {st.budget > 0 && (
            <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#0000001a]">
              <div className="h-full origin-left rounded-full transition-transform duration-300 ease-out" style={{ transform: `scaleX(${Math.min(1, st.used)})`, background: MONEY_INK[st.state] }} />
            </div>
          )}
        </dl>
      </div>

      {budgetOpen ? (
        <div className="grid max-w-[420px] gap-2" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); budgetGuard.ask(() => setBudgetOpen(false)); } }}>
          <span className="text-[15px] font-semibold">{w.tr('Trip budget')}</span>
          <RupeeInput value={budget} onChange={v => { setBudget(v); setBudgetErr(''); }} label={w.tr('Trip budget in rupees (optional)')} onEnter={saveBudget} invalid={!!budgetErr} describedBy="trip-budget-err" />
          <p id="trip-budget-err" role="alert" className={cx(ERR, !budgetErr && 'sr-only')}>{budgetErr}</p>
          <div className="flex gap-2">
            <Button variant="primary" className="min-h-11" onClick={saveBudget}>{w.tr('Save')}</Button>
            <Button variant="ghost" className="min-h-11" onClick={() => setBudgetOpen(false)}>{w.tr('Cancel')}</Button>
          </div>
          {budgetGuard.confirm}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {adding ? null : <Button ref={addBtn} variant="primary" className="min-h-[52px] px-5 text-[17px] pointer-coarse:min-h-[52px]" onClick={() => setAdding(true)}><Plus size={20} aria-hidden />{w.tr('Add trip spending')}</Button>}
          <Button variant="ghost" className="min-h-11" onClick={() => { setBudget(trip.budget ? paiseToInput(trip.budget) : ''); setBudgetOpen(true); }}>
            {w.tr(trip.budget ? 'Change budget' : 'Set a trip budget')}
          </Button>
        </div>
      )}

      {adding && <AddTripSpend trip={trip} today={today} cats={m.cats} catName={catName} onDone={() => { setAdding(false); requestAnimationFrame(() => addBtn.current?.focus()); }} />}

      <section aria-labelledby="trip-spends-h">
        <h3 id="trip-spends-h" className={cx(H3, 'mb-2')}>{w.tr('Spent on this trip')}</h3>
        {!spends.length ? (
          <p className="m-0 text-[15px] text-[#5d5440]">{w.tr('Nothing yet. Spending you add here also shows in Money.')}</p>
        ) : (
          <ul className="m-0 grid list-none p-0">
            {spends.map(s => (
              <li key={s.id} className="flex min-h-12 items-center gap-3 border-b border-[#e3dac6] py-1">
                <span className="w-[92px] flex-none text-[15px] text-[#5d5440] tabular-nums">{w.dayName(s.day)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold">{catName(s.cat)}</span>
                  {s.note && <span className="block truncate text-[14px] text-[#5d5440]">{s.note}</span>}
                </span>
                <span className="font-hand text-[19px] font-bold text-[#1f2b4d] tabular-nums">{formatRupees(s.amt)}</span>
                <button type="button" className={ROW_BTN} aria-label={w.f('Delete {amt} {cat}', { amt: formatRupees(s.amt), cat: catName(s.cat) })}
                  onClick={() => { const undo = deleteSpend(s.id); if (undo) showToast(w.f('Deleted {amt} · {cat}', { amt: formatRupees(s.amt), cat: catName(s.cat) }), { label: w.tr('Undo'), run: undo }); }}>
                  <Trash2 size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="m-0 mt-3">
          <Link href="/money" className="inline-flex min-h-11 items-center gap-1.5 rounded-full text-[15px] font-semibold text-[#1f5a63] underline-offset-4 hover:underline">
            {w.tr('Open Money')}<ArrowRight size={16} aria-hidden />
          </Link>
        </p>
      </section>
    </div>
  );
}

function AddTripSpend({ trip, today, cats, catName, onDone }: { trip: Trip; today: string; cats: string[]; catName: (c: string) => string; onDone: () => void }) {
  const w = useTripWords();
  const { showToast } = usePlanner();
  // during or before the trip, today; once it's over, its first day
  const [day, setDay] = useState(tripStatus(trip, today) === 'past' ? trip.start : today);
  const [amt, setAmt] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  const guard = useDiscard(!!(amt.trim() || note.trim()));
  useEffect(() => { input.current?.focus(); }, []);
  const save = (cat: string) => {
    const p = parseRupees(amt);
    if (p == null) { setErr(w.amountErr(amt)); input.current?.focus(); return; }
    const s = addSpend(day || today, p, cat, note);
    updateSpend(s.id, { trip: trip.id });
    showToast(w.f('Added {amt} · {cat}', { amt: formatRupees(p), cat: catName(cat) }), { label: w.tr('Undo'), run: () => { deleteSpend(s.id); } });
    onDone();
  };
  return (
    <div role="group" aria-label={w.tr('Add trip spending')} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(onDone); } }}
      className="grid max-w-[560px] gap-3 rounded-[8px] bg-[#fbf7ec] p-4 ring-1 ring-[#e0d5bb] shadow-[inset_0_1px_3px_#0000001a]">
      <label className="grid gap-1.5">
        <span className="text-[15px] font-semibold">{w.tr('How much did you spend?')}</span>
        <RupeeInput big value={amt} onChange={v => { setAmt(v); setErr(''); }} label={w.tr('Amount in rupees')} inputRef={input} invalid={!!err} describedBy="trip-spend-err"
          onEnter={() => { if (parseRupees(amt) == null) setErr(w.amountErr(amt)); else chips.current?.querySelector('button')?.focus(); }} />
      </label>
      <p id="trip-spend-err" role="alert" className={cx(ERR, !err && 'sr-only')}>{err}</p>
      <div className="grid gap-3 min-[520px]:grid-cols-[auto_minmax(0,1fr)]">
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Date')}
          <input type="date" value={day} onChange={e => setDay(e.target.value)} className={cx(FIELD, 'font-normal')} />
        </label>
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Note (optional)')}
          <input value={note} onChange={e => setNote(e.target.value)} placeholder={w.tr('Like “auto from the station”')} className={cx(FIELD, 'font-normal')} />
        </label>
      </div>
      <div>
        <p className="m-0 mb-2 text-[15px] text-[#5d5440]">{w.tr('Then tap what it was for:')}</p>
        <div ref={chips} className="flex flex-wrap gap-2">
          {cats.map(c => (
            <button key={c} type="button" onClick={() => save(c)}
              className="relative inline-flex min-h-11 cursor-pointer items-center rounded-[6px] py-1 pr-3.5 pl-5 text-[15px] font-semibold text-[#2a2418] ring-1 ring-[#d4c7a3] [background:linear-gradient(180deg,#fffaf0,#f3ead3)] shadow-[0_1px_0_#ffffff_inset,0_1px_2px_#0000002e,0_3px_6px_-3px_#0000003a] transition-transform hover:-translate-y-px active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a78]">
              <i aria-hidden className="absolute top-1/2 left-2 -mt-[4px] size-2 rounded-full bg-[#cbbd98] shadow-[inset_0_1px_1px_#0006]" />{catName(c)}
            </button>
          ))}
        </div>
      </div>
      <div><Button variant="link" onClick={onDone}>{w.tr('Cancel')}</Button></div>
      {guard.confirm}
    </div>
  );
}

/* ------------------------------------------------------------------ notes */

export function TripNotes({ trip }: { trip: Trip }) {
  const w = useTripWords();
  const [text, setText] = useState(trip.notes ?? '');
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(text);
  // saved a moment after typing stops, and when leaving the box or the tab
  const flush = () => { clearTimeout(timer.current); if ((trip.notes ?? '') !== latest.current) updateTrip(trip.id, { notes: latest.current }); };
  useEffect(() => () => { clearTimeout(timer.current); if ((latest.current ?? '') !== (trip.notes ?? '')) updateTrip(trip.id, { notes: latest.current }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="grid gap-2">
      <span className={H3}>{w.tr('Notes')}</span>
      <span className="text-[15px] text-[#5d5440]">{w.tr('Addresses, phone numbers, what to eat, who to meet.')}</span>
      <textarea value={text} rows={12} onBlur={flush}
        onChange={e => { setText(e.target.value); latest.current = e.target.value; clearTimeout(timer.current); timer.current = window.setTimeout(flush, 600); }}
        className="min-h-[360px] w-full resize-y rounded-[2px] border-0 bg-transparent px-2 pt-[5px] font-hand text-[19px] leading-[32px] font-semibold text-[#1f2b4d] outline-none [background-attachment:local] [background-image:repeating-linear-gradient(to_bottom,transparent_0_31px,#bfd0e4_31px_32px)] focus-visible:ring-2 focus-visible:ring-[#2c4a78]" />
    </label>
  );
}

/* ------------------------------------------------------------------ weather */

type Wx = { state: 'loading' } | { state: 'none' } | { state: 'error' } | { state: 'offline' } | { state: 'ok'; place: Place; forecast: Forecast };
const wxCache = new Map<string, Promise<Wx>>();
function loadWeather(place: string, units: string): Promise<Wx> {
  const key = `${place.toLowerCase()}|${units}`;
  if (!wxCache.has(key)) {
    const run = (async (): Promise<Wx> => {
      const q = weatherQuery(place);
      const r = await fetch(`/api/place?q=${encodeURIComponent(q)}`);
      if (!r.ok) return { state: 'error' };
      const list = (await r.json()) as Place[];
      // India first, when the name is in several countries
      const p = Array.isArray(list) ? pickPlace(list, q) : undefined;
      if (!p) return { state: 'none' };
      const f = await fetch(`/api/weather?lat=${p.lat}&lon=${p.lon}&u=${units}`);
      if (!f.ok) return { state: 'error' };
      return { state: 'ok', place: p, forecast: (await f.json()) as Forecast };
    })().catch((): Wx => ({ state: 'error' }));
    // a failure is not kept, so the next visit tries again
    run.then(x => { if (x.state === 'error') wxCache.delete(key); });
    wxCache.set(key, run);
  }
  return wxCache.get(key)!;
}

export function TripWeather({ trip }: { trip: Trip }) {
  const w = useTripWords();
  const { units } = usePrefs();
  const [wx, setWx] = useState<Wx>({ state: 'loading' });
  // "Try again" bumps this to look the weather up afresh
  const [attempt, setAttempt] = useState(0);
  const past = trip.end < todayKey();
  useEffect(() => {
    if (past) return;
    let live = true;
    setWx({ state: 'loading' });
    loadWeather(trip.place, units).then(x => { if (live) setWx(x.state === 'error' && !navigator.onLine ? { state: 'offline' } : x); });
    return () => { live = false; };
  }, [trip.place, units, past, attempt]);
  // back online: try again by itself
  useEffect(() => {
    if (wx.state !== 'offline') return;
    const on = () => setAttempt(a => a + 1);
    addEventListener('online', on);
    return () => removeEventListener('online', on);
  }, [wx.state]);

  const days = wx.state === 'ok' ? wx.forecast.days.filter(d => d.day >= trip.start && d.day <= trip.end) : [];
  const where = wx.state === 'ok' ? [wx.place.name, wx.place.region].filter(Boolean).join(', ') : trip.place;
  return (
    <section aria-labelledby="trip-wx-h" className="grid gap-3">
      <h3 id="trip-wx-h" className={H3}>{w.f('Weather in {place}', { place: where })}</h3>
      {past ? <p className="m-0 text-[16px] text-[#5d5440]">{w.tr('This trip is over, so there is no forecast.')}</p>
        : wx.state === 'loading' ? <p className="m-0 text-[16px] text-[#5d5440]" role="status">{w.tr('Looking up the weather…')}</p>
          : wx.state === 'none' ? <p className="m-0 text-[16px] text-[#5d5440]">{w.f('We couldn’t find {place} on the map. Try the town’s name in Change trip.', { place: trip.place })}</p>
            : wx.state === 'error' || wx.state === 'offline' ? (
              <div className="grid justify-items-start gap-2.5 rounded-[6px] bg-[#fbf7ec] p-4 ring-1 ring-[#e0d5bb]" role="status">
                <p className="m-0 flex items-start gap-2 text-[16px] text-[#3b3122]">
                  <CloudOff size={20} aria-hidden className="mt-0.5 flex-none text-[#5d5440]" />
                  {wx.state === 'offline' ? w.tr('You’re offline, so the weather can’t load. It will try again when you’re back online.') : w.tr('The weather didn’t load just now. Check your internet and try again.')}
                </p>
                <Button variant="ghost" className="min-h-11" onClick={() => setAttempt(a => a + 1)}><RotateCw size={16} aria-hidden />{w.tr('Try again')}</Button>
              </div>
            )
              : !days.length ? <p className="m-0 text-[16px] text-[#5d5440]">{w.tr('The forecast shows here about two weeks before you go.')}</p>
                : (
                  <>
                    <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3 p-0">
                      {days.map((d, i) => {
                        const sky = wmo(d.code);
                        return (
                          // a picture postcard for each day
                          <li key={d.day} className={cx('relative grid gap-1 rounded-[4px] bg-[linear-gradient(170deg,#f5f9fc,#e6eef5)] px-3 pt-3 pb-2.5 text-[#1d2a3a] shadow-[0_1px_1px_#0003,0_6px_10px_-6px_#0005] ring-1 ring-[#c9d7e4]', i % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.6deg]')}>
                            <span className="text-[14px] font-bold">{w.dayName(d.day)}</span>
                            <sky.Icon size={30} strokeWidth={1.6} aria-hidden className="text-[#2c5d8a]" />
                            <span className="text-[15px]">{w.tr(sky.label)}</span>
                            <span className="text-[16px] font-bold tabular-nums">{d.hi}° <span className="font-normal text-[#4b5b6d]">/ {d.lo}°</span></span>
                            {d.rain > 0 && <span className="text-[14px] text-[#2c5d8a] tabular-nums">{w.f('{n}% chance of rain', { n: d.rain })}</span>}
                          </li>
                        );
                      })}
                    </ul>
                    {days.length < Math.min(16, tripDays(trip).length) && <p className="m-0 text-[15px] text-[#5d5440]">{w.tr('The rest of the trip shows as the days come closer.')}</p>}
                  </>
                )}
    </section>
  );
}
