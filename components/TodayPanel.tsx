'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { ArrowRight, CloudSun, Pin as PinGlyph, PinOff } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { ChevronLeft, ChevronRight, PlusIcon } from './Icons';
import { Button, Card, Check, cx } from './ui';
import { HolidayTag, JournalLine, WeatherIcon } from './DailyBits';
import type { DayWeather, Forecast } from '@/lib/sources';
import { wmo } from '@/lib/wmo';
import { DOW, MONTHS, WEEKDAYS, addDays, dateKey, dowIndex, parseKey, startOfWeek } from '@/lib/dates';
import { useForecast, useHolidays } from '@/lib/daily';
import { REPEAT_LABEL } from '@/lib/repeat';
import { ease, stagger, t } from '@/lib/motion';

const flip = { initial: { opacity: 0, y: -6 }, animate: { opacity: 1, y: 0 } };
const row = {
  hidden: { opacity: 0, x: -8 },
  shown: { opacity: 1, x: 0, transition: t.base },
};

export function TodayPanel() {
  const { selected, select, today, notesOn, priorityOn, setPriority, fresh, toggleNote, openEditor, addNote, notes, clearSamples } = usePlanner();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const d = parseKey(selected);
  const all = notesOn(selected);
  const pr = priorityOn(selected);
  // the day's priority leads the agenda
  const list = pr ? [pr, ...all.filter(n => n.id !== pr.id)] : all;
  const done = list.filter(n => n.done).length;
  const isToday = selected === today;
  const { forecast, place, on: weatherOn } = useForecast();
  const w = weatherOn(selected);
  const { on: holidaysOn } = useHolidays([d.getFullYear()]);
  const hols = holidaysOn(selected);
  const review = reviewWeek();

  return (
    <Card>
      {/* one header row: numeral | weekday + date | day arrows */}
      <div className="flex items-center gap-3">
        <motion.span
          key={`n-${selected}`}
          {...flip}
          transition={{ duration: 0.22, ease: ease.out }}
          aria-hidden="true"
          className="flex-none text-[44px] leading-none font-extrabold tracking-[-.03em] text-acc-strong tabular-nums"
        >
          {d.getDate()}
        </motion.span>
        <motion.div key={`t-${selected}`} {...flip} transition={{ duration: 0.22, delay: 0.03, ease: ease.out }} className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="m-0 truncate text-[15px] leading-5 font-semibold">{WEEKDAYS[dowIndex(d)]}</h2>
            {isToday && <span className="flex-none rounded-full bg-acc-strong/12 px-2 text-[11px] leading-5 font-semibold text-acc-strong">Today</span>}
          </div>
          <p className="m-0 truncate text-[13px] leading-[18px] text-mute tabular-nums">{d.getDate()} {MONTHS[d.getMonth()]} {d.getFullYear()}</p>
          {hols.length > 0 && (
            <p className="m-0 flex min-w-0 text-[12px] leading-[18px]">
              <HolidayTag h={hols[0]} className="min-w-0" />
              {hols.length > 1 && <span className="flex-none pl-1 text-mute tabular-nums" title={hols.slice(1).map(h => h.name).join(', ')}>+{hols.length - 1}</span>}
            </p>
          )}
          {!isToday && (
            <button type="button" className="border-0 bg-transparent p-0 text-[13px] leading-[18px] font-semibold text-acc-strong underline underline-offset-[3px] pointer-coarse:min-h-11" onClick={() => select(today)}>
              Back to today
            </button>
          )}
        </motion.div>
        <div className="flex flex-none items-center gap-1">
          <Button variant="icon-sm" aria-label="Previous day" onClick={() => select(dateKey(addDays(d, -1)))}><ChevronLeft /></Button>
          <Button variant="icon-sm" aria-label="Next day" onClick={() => select(dateKey(addDays(d, 1)))}><ChevronRight /></Button>
        </div>
      </div>
      {w ? (
        <WeatherNow w={w} now={isToday ? forecast?.now : undefined} days={forecast?.days ?? []} selected={selected} onPick={select} />
      ) : !place && (
        <button
          type="button"
          onClick={() => dispatchEvent(new Event('tackday:settings'))}
          className="mt-2 inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0 py-1 text-[13px] text-mute underline-offset-[3px] hover:text-ink hover:underline pointer-coarse:min-h-10"
        >
          <CloudSun aria-hidden size={14} />Add your city for weather
        </button>
      )}
      {review && (
        <Link
          href={`/review?w=${review}`}
          className="mt-3 flex min-h-10 items-center justify-between gap-2 rounded-[10px] bg-acc-strong/10 px-3 text-[13px] font-semibold text-acc-strong no-underline transition-colors duration-150 hover:bg-acc-strong/15"
        >
          Your week in review
          <ArrowRight aria-hidden size={15} />
        </Link>
      )}
      {list.length > 0 && (
        <div className="mt-4 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-[3px] bg-soft">
            <motion.i
              className="block size-full origin-left rounded-[3px] bg-acc"
              initial={false}
              animate={{ scaleX: done / list.length }}
              transition={{ duration: 0.4, ease: ease.out }}
            />
          </div>
          <small className="text-xs whitespace-nowrap text-mute tabular-nums">{done} of {list.length} done</small>
        </div>
      )}
      {list.length ? (
        <motion.ul key={selected} className="m-0 mt-2 grid list-none p-0" variants={stagger(0.035)} initial="hidden" animate="shown">
          {list.map(n => {
            const isPr = n.id === pr?.id;
            return (
              <motion.li
                key={n.id}
                layout="position"
                transition={{ layout: t.layout }}
                variants={row}
                {...(fresh.has(n.id) ? { initial: { opacity: 0, y: -6 }, animate: { opacity: 1, y: 0, transition: t.base } } : {})}
                className="group/row flex min-h-12 items-center gap-3 border-b border-line py-2 last:border-b-0"
              >
                <Check done={n.done} onToggle={() => toggleNote(n.id, n.date)} label={`Done: ${n.text}`} color={n.color} />
                <button type="button" className="grid min-w-0 flex-1 gap-0.5 border-0 bg-transparent p-0 text-left leading-5" onClick={() => openEditor(n.id)}>
                  {isPr && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wide text-acc-strong uppercase">
                      <PinGlyph aria-hidden size={11} strokeWidth={2.5} />Priority
                    </span>
                  )}
                  <span className={cx(
                    'justify-self-start bg-[linear-gradient(currentColor_0_0)] bg-no-repeat font-medium transition-[background-size,color] duration-[220ms] ease-[cubic-bezier(.4,0,.2,1)]',
                    n.done ? 'text-mute [background-position:left_55%] [background-size:100%_1.5px]' : '[background-position:right_55%] [background-size:0_1.5px]',
                  )}>
                    {n.text}
                  </span>
                  <small className="truncate text-xs leading-4 text-mute tabular-nums">{n.time || 'Any time'}{n.repeat ? ` · ${REPEAT_LABEL[n.repeat]}` : ''}{n.remind && n.time ? ' · reminder' : ''}</small>
                </button>
                {!n.repeat && (
                  <Button
                    variant="icon-sm"
                    aria-label={isPr ? `Unpin priority: ${n.text}` : `Pin as priority: ${n.text}`}
                    title={isPr ? 'Unpin priority' : 'Pin as priority'}
                    onClick={() => setPriority(n.id, !isPr)}
                    className={cx(
                      'border-transparent! bg-transparent! text-mute hover:text-ink pointer-coarse:size-11',
                      isPr ? 'text-acc-strong!' : 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100',
                    )}
                  >
                    {isPr ? <PinOff aria-hidden size={14} /> : <PinGlyph aria-hidden size={14} />}
                  </Button>
                )}
              </motion.li>
            );
          })}
        </motion.ul>
      ) : (
        <div className="mt-2 py-6 text-center">
          <p className="m-0 font-hand text-[28px] leading-8 font-bold text-mute">Open day</p>
          <small className="mt-1 block text-[13px] text-mute">Nothing pinned to this date.</small>
        </div>
      )}
      {adding ? (
        <motion.form
          className="mt-4 flex gap-2"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: ease.out }}
          onSubmit={e => { e.preventDefault(); if (text.trim()) addNote({ text: text.trim(), date: selected }); setText(''); }}
        >
          <input
            autoFocus
            className="min-h-11 flex-1 rounded-[10px] border border-line bg-soft px-3 text-base"
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Pin a note to this day"
            aria-label="New note"
            onBlur={() => !text && setAdding(false)}
          />
          <Button variant="primary" type="submit">Add</Button>
        </motion.form>
      ) : (
        <button
          type="button"
          className="mt-4 flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-[1.5px] border-dashed border-line bg-transparent font-medium text-mute transition-[transform,color,border-color] duration-150 ease-out hover:border-mute hover:text-ink active:scale-[.96] active:duration-[60ms] motion-reduce:active:scale-100"
          onClick={() => setAdding(true)}
        >
          <PlusIcon width={14} height={14} />Add a note
        </button>
      )}
      {notes.some(n => n.sample) && (
        <p className="mt-3 mb-0 text-xs text-mute">
          These are sample notes.{' '}
          <button type="button" className="border-0 bg-transparent px-0.5 text-xs font-semibold text-acc-strong underline pointer-coarse:min-h-11 pointer-coarse:px-2" onClick={clearSamples}>Clear them</button>
        </p>
      )}
      {selected <= today && (
        <div className="mt-4 border-t border-line pt-3">
          <h3 className="m-0 text-xs font-semibold text-mute">One line</h3>
          <div className="mt-1 border-b border-line pb-0.5">
            <JournalLine key={selected} day={selected} placeholder={isToday ? 'How did today go?' : 'How did the day go?'} />
          </div>
        </div>
      )}
    </Card>
  );
}

/** The Monday of the week to review: this week on Sunday, last week on Monday morning. */
function reviewWeek(): string | null {
  const now = new Date();
  if (now.getDay() === 0) return dateKey(startOfWeek(now));
  if (now.getDay() === 1 && now.getHours() < 12) return dateKey(startOfWeek(addDays(now, -1)));
  return null;
}

/** The selected day's weather, then a week strip you can tap to move the day. */
function WeatherNow({ w, now, days, selected, onPick }: {
  w: DayWeather; now?: Forecast['now']; days: DayWeather[]; selected: string; onPick: (k: string) => void;
}) {
  const strip = days.slice(0, 7);
  return (
    <div className="mt-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-soft text-ink">
          <WeatherIcon code={now ? now.code : w.code} night={now?.day === false} size={22} />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="m-0 truncate text-[14px] font-semibold text-ink tabular-nums">
            {now ? <>{now.temp}° <span className="font-medium text-mute">now</span></> : <>{w.hi}° <span className="font-medium text-mute">/ {w.lo}°</span></>}
            <span className="font-medium text-mute"> · {wmo(now ? now.code : w.code).label}</span>
          </p>
          <p className="m-0 mt-0.5 truncate text-[12px] text-mute tabular-nums">
            {[
              now && `High ${w.hi}° · low ${w.lo}°`,
              now?.feels != null && now.feels !== now.temp && `feels ${now.feels}°`,
              w.rain >= 20 && `${w.rain}% rain`,
              !now && w.sunrise && `sun ${w.sunrise}–${w.sunset}`,
              now && w.sunset && `sunset ${w.sunset}`,
            ].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
      {strip.length > 1 && (
        <div role="group" aria-label="Next 7 days" className="mt-3 grid grid-cols-7 gap-0.5">
          {strip.map(d => {
            const on = d.day === selected;
            const dt = parseKey(d.day);
            return (
              <button key={d.day} type="button" onClick={() => onPick(d.day)} aria-pressed={on}
                aria-label={`${WEEKDAYS[dowIndex(dt)]}: ${wmo(d.code).label}, ${d.hi}° / ${d.lo}°`}
                className={cx('grid min-h-[68px] cursor-pointer justify-items-center gap-1 rounded-[10px] border-0 px-0 py-1.5 text-[11px] tabular-nums transition-colors duration-150',
                  on ? 'bg-ink text-panel' : 'bg-transparent text-mute hover:bg-soft hover:text-ink')}>
                <span className="font-semibold">{DOW[dowIndex(dt)].slice(0, 2)}</span>
                <WeatherIcon code={d.code} size={15} className={on ? '' : 'text-ink'} />
                <span className={cx('font-semibold', on ? '' : 'text-ink')}>{d.hi}°</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
