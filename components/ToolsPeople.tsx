'use client';

import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarPlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { CatTag } from './MoneyCards';
import { useDiscard } from './MoneyArt';
import { AddressCard, DeskObject, EmptyState, FIELD, ToolShell } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import { useUpcomingLine } from './ToolsHub';
import { todayKey } from '@/lib/dates';
import {
  addPerson, addPersonDate, DATE_KINDS, nextDay, PEOPLE, PERSON_NAME_MAX, peopleList, removePerson, removePersonDate, renamePerson,
  restoreAt, upcomingDates, type DateKind, type Person,
} from '@/lib/tools';

/*
 * People (/tools/people): an address-book card for each person you keep dates for: birthdays,
 * anniversaries, other yearly days and one-off plans. "Coming up" counts the days to each. Everything
 * is typed here; nothing is read from the phone's contacts. A 29 February date shows on 28 February
 * in other years (the countdowns' nextYearly). Saved in mypaperday.people.v1.
 */

const KIND_NAME: Record<DateKind, string> = { birthday: 'Birthday', anniversary: 'Anniversary', yearly: 'Every year', plan: 'Plan' };

export function PeopleView() {
  const w = useToolsWords();
  const { ready, today: t } = usePlanner();
  const today = t || todayKey();
  const saved = PEOPLE.use();
  const people = peopleList(saved);
  const upcoming = useMemo(() => upcomingDates(saved, today), [saved, today]);
  const upLine = useUpcomingLine();
  const [adding, setAdding] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const soon = upcoming.filter(u => u.days <= 60).slice(0, 8);
  return (
    <ToolShell title="People" tip="people" count={ready && people.length ? people.length : undefined}
      actions={ready && people.length > 0 && !adding ? <Button ref={opener} variant="primary" className="min-h-11" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{w.tr('Add a person')}</Button> : undefined}>
      {!ready ? <div className="min-h-[50vh]" /> : (
        <>
          {(adding || !people.length) && (people.length ? (
            <NewPerson onDone={() => { setAdding(false); requestAnimationFrame(() => opener.current?.focus()); }} />
          ) : (
            <EmptyState art={<DeskObject kind="people" />} title={w.tr('No one here yet')} body={w.tr('Add the people whose birthdays, anniversaries and plans you want to remember. You type them in; nothing is taken from your contacts.')}>
              <NewPerson first />
            </EmptyState>
          ))}
          {people.length > 0 && (
            <section aria-labelledby="ppl-soon-h" className="mb-8">
              <h2 id="ppl-soon-h" className="m-0 mb-3 font-serif text-[1.25rem] font-semibold text-ink">{w.tr('Coming up')}</h2>
              {soon.length ? (
                <ol className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-3 p-0">
                  {soon.map(u => (
                    // a tear-off calendar leaf: the days to go big, the line under it
                    <li key={`${u.person.id}-${u.date.id}`} className="flex items-stretch overflow-hidden rounded-[6px] bg-[#fffdf8] text-[#2a2418] shadow-[0_1px_1px_#0003,0_8px_14px_-10px_#0008] ring-1 ring-[#e3dccb]">
                      <span className={cx('grid w-[72px] flex-none place-items-center px-1 py-2 text-center', u.days <= 3 ? 'bg-[#c0392b] text-[#fff6ee]' : 'bg-[#2c4a78] text-[#f1f5fb]')}>
                        <span className="grid leading-none">
                          {u.days <= 0
                            ? <span className="font-serif text-[19px] font-bold">{w.tr('Today')}</span>
                            : <>
                              <span className="font-serif text-[28px] font-bold tabular-nums">{u.days}</span>
                              <span className="mt-1 text-[12px] font-semibold">{u.days === 1 ? w.tr('day to go') : w.tr('days to go')}</span>
                            </>}
                        </span>
                      </span>
                      <span className="grid min-w-0 content-center gap-0.5 px-3 py-2">
                        <span className="text-[16px] leading-snug font-semibold break-words">{upLine(u)}</span>
                        <span className="text-[14px] text-[#6b6150] tabular-nums">{w.dayName(u.day)}{u.date.time ? ` · ${u.date.time}` : ''}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : <p className="m-0 text-[16px] text-mute">{w.tr('Nothing in the next two months. Add a date to someone’s card.')}</p>}
            </section>
          )}
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,330px),1fr))] items-start gap-x-6 gap-y-7 p-0">
            <AnimatePresence initial={false}>
              {people.map((p, i) => (
                <motion.li key={p.id} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                  <PersonCard person={p} index={i} today={today} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}
    </ToolShell>
  );
}

function NewPerson({ first, onDone }: { first?: boolean; onDone?: () => void }) {
  const w = useToolsWords();
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const guard = useDiscard(!first && !!name.trim());
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setErr(w.tr('Type their name.')); return; }
    PEOPLE.set(s => addPerson(s, name, Date.now()));
    setName('');
    onDone?.();
  };
  return (
    <form onSubmit={save} noValidate onKeyDown={e => { if (e.key === 'Escape' && onDone) { e.stopPropagation(); guard.ask(onDone); } }}
      className={cx('mb-8 flex flex-wrap items-end gap-2 text-left', first ? 'mx-auto w-full max-w-[28rem]' : 'max-w-[40rem]')}>
      <label className="grid min-w-0 flex-1 basis-[14rem] gap-1.5 text-[15px] font-semibold text-ink">{w.tr('Name')}
        <input autoFocus={!first} value={name} maxLength={PERSON_NAME_MAX} onChange={e => { setName(e.target.value); setErr(''); }} autoComplete="off"
          placeholder={w.tr('Asha, Ravi bhaiya, Dadi…')} aria-invalid={!!err || undefined} aria-describedby="ppl-new-err" className={cx(FIELD, 'font-normal')} />
      </label>
      <Button type="submit" variant="primary" className="min-h-11 px-5 text-[16px]">{w.tr('Add a person')}</Button>
      {onDone && <Button type="button" variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>}
      <p id="ppl-new-err" role="alert" className={cx('m-0 w-full text-[15px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]', !err && 'sr-only')}>{err}</p>
      <div className="w-full">{guard.confirm}</div>
    </form>
  );
}

function PersonCard({ person: p, index, today }: { person: Person; index: number; today: string }) {
  const w = useToolsWords();
  const { showToast } = usePlanner();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(p.name);
  const [addingDate, setAddingDate] = useState(false);
  const addBtn = useRef<HTMLButtonElement>(null);
  const rows = p.dates.map(d => ({ d, next: nextDay(d, today) })).sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999'));

  const del = () => {
    const all = PEOPLE.get() as unknown[];
    const i = all.findIndex(x => (x as { id?: string })?.id === p.id);
    const gone = all[i];
    PEOPLE.set(s => removePerson(s, p.id));
    showToast(w.f('Removed “{name}”', { name: p.name }), { label: w.tr('Undo'), run: () => PEOPLE.set(s => restoreAt(s, gone, i)) });
  };
  const delDate = (id: string) => {
    const before = (PEOPLE.get() as unknown[]).find(x => (x as { id?: string })?.id === p.id);
    PEOPLE.set(s => removePersonDate(s, p.id, id));
    showToast(w.tr('Date removed'), { label: w.tr('Undo'), run: () => PEOPLE.set(s => (s as unknown[]).map(x => ((x as { id?: string })?.id === p.id ? before : x))) });
  };
  return (
    <AddressCard tilt={index % 2 ? 0.6 : -0.5}>
      <div className="flex min-h-[40px] items-start gap-2">
        {renaming ? (
          <form className="flex min-w-0 flex-1 gap-2" onSubmit={e => { e.preventDefault(); if (name.trim()) PEOPLE.set(s => renamePerson(s, p.id, name)); setRenaming(false); }}
            onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setRenaming(false); } }}>
            <input autoFocus value={name} maxLength={PERSON_NAME_MAX} onChange={e => setName(e.target.value)} aria-label={w.tr('Name')} className={cx(FIELD, 'min-w-0 flex-1 font-bold')} />
            <Button type="submit" variant="primary" className="min-h-11">{w.tr('Save')}</Button>
          </form>
        ) : (
          <>
            <h2 className="m-0 min-w-0 flex-1 font-hand text-[27px] leading-[1.15] font-bold break-words text-[#1f2b4d]">{p.name}</h2>
            <Button variant="icon-sm" className="mt-1 flex-none" aria-label={w.f('Rename “{name}”', { name: p.name })} title={w.tr('Rename')} onClick={() => { setName(p.name); setRenaming(true); }}><Pencil size={15} aria-hidden /></Button>
            <Button variant="icon-sm" className="mt-1 flex-none" aria-label={w.f('Remove “{name}”', { name: p.name })} title={w.tr('Remove')} onClick={del}><Trash2 size={15} aria-hidden /></Button>
          </>
        )}
      </div>
      <ul className="m-0 mt-4 grid list-none p-0">
        {rows.map(({ d, next }) => (
          <li key={d.id} className="flex min-h-[44px] items-center gap-3 py-1">
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] leading-snug font-semibold">{d.label && d.kind !== 'birthday' && d.kind !== 'anniversary' ? d.label : w.tr(KIND_NAME[d.kind])}</span>
              <span className="block text-[14px] text-[#6b6150] tabular-nums">
                {next ? `${w.dayName(next)}${d.time ? ` · ${d.time}` : ''} · ${w.until(nextDayDays(today, next))}` : `${w.dayName(d.date)} · ${w.tr('passed')}`}
                {d.yearly && d.kind !== 'birthday' && d.kind !== 'anniversary' ? ` · ${w.tr('every year')}` : ''}
              </span>
            </span>
            <Button variant="icon-sm" className="flex-none" aria-label={w.f('Remove {what}', { what: d.label || w.tr(KIND_NAME[d.kind]) })} onClick={() => delDate(d.id)}><X size={14} aria-hidden /></Button>
          </li>
        ))}
      </ul>
      {!rows.length && !addingDate && <p className="m-0 mt-3 text-[15px] text-[#6b6150]">{w.tr('No dates yet.')}</p>}
      {addingDate ? (
        <NewDate personId={p.id} today={today} onDone={() => { setAddingDate(false); requestAnimationFrame(() => addBtn.current?.focus()); }} />
      ) : (
        <Button ref={addBtn} variant="ghost" className="mt-3 min-h-11" onClick={() => setAddingDate(true)}><CalendarPlus size={16} aria-hidden />{w.tr('Add a date')}</Button>
      )}
    </AddressCard>
  );
}
const nextDayDays = (today: string, day: string) => Math.round((Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) - Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))) / 864e5);

function NewDate({ personId, today, onDone }: { personId: string; today: string; onDone: () => void }) {
  const w = useToolsWords();
  const [kind, setKind] = useState<DateKind>('birthday');
  const [date, setDate] = useState('');
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('');
  const [err, setErr] = useState('');
  const guard = useDiscard(!!(date || label.trim()));
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setErr(w.tr('Pick the date.')); return; }
    if (kind === 'plan' && date < today) { setErr(w.tr('A plan needs today or a day ahead.')); return; }
    PEOPLE.set(s => addPersonDate(s, personId, { kind, date, label, time: kind === 'plan' ? time : '' }));
    onDone();
  };
  const needsLabel = kind === 'yearly' || kind === 'plan';
  return (
    <form onSubmit={save} noValidate className="mt-3 grid gap-3 rounded-[4px] bg-[#fffaf0] p-3 ring-1 ring-[#e3dccb]" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(onDone); } }}>
      <div className="flex flex-wrap gap-2" role="group" aria-label={w.tr('What kind of date')}>
        {DATE_KINDS.map(k => <CatTag key={k} selected={kind === k} onClick={() => { setKind(k); setErr(''); }}>{w.tr(KIND_NAME[k])}</CatTag>)}
      </div>
      <div className="grid grid-cols-2 gap-2 max-[420px]:grid-cols-1">
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr(kind === 'plan' ? 'Day' : 'Date')}
          <input type="date" value={date} min={kind === 'plan' ? today : '1900-01-01'} onChange={e => { setDate(e.target.value); setErr(''); }} aria-invalid={!!err || undefined} className={cx(FIELD, 'font-normal')} />
        </label>
        {kind === 'plan' && (
          <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Time (optional)')}
            <input type="time" value={time} onChange={e => setTime(e.target.value)} className={cx(FIELD, 'font-normal')} />
          </label>
        )}
      </div>
      {needsLabel && (
        <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr(kind === 'plan' ? 'What is the plan?' : 'What is it?')}
          <input value={label} maxLength={60} onChange={e => setLabel(e.target.value)} placeholder={w.tr(kind === 'plan' ? 'Lunch, a call, send a card…' : 'Rakhi, Work anniversary…')} className={cx(FIELD, 'font-normal')} />
        </label>
      )}
      {kind !== 'plan' && <p className="m-0 text-[14px] text-[#6b6150]">{w.tr('Comes round every year. If you don’t know the year, any year will do.')}</p>}
      <p role="alert" className={cx('m-0 text-[15px] font-semibold text-[#b3261e]', !err && 'sr-only')}>{err}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" className="min-h-11 px-5">{w.tr('Add date')}</Button>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>
      </div>
      {guard.confirm}
    </form>
  );
}
