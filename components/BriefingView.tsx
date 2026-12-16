'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, MapPin, NotebookPen } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { Button, Card, CardHeader, Check, cx } from './ui';
import { PlusIcon } from './Icons';
import { HolidayTag, JournalLine, WeatherIcon } from './DailyBits';
import { Mark, festivalKind } from './Marks';
import { useDayName, useT } from '@/lib/i18n';
import { WeatherSky, useTodaySky } from './WeatherSky';
import { MorningPaper } from './MorningPaper';
import { Countdowns } from './Countdowns';
import { CoachCard } from './CoachCard';
import { FocusMini } from './FocusMini';
import { PaperClip } from './PaperClip';
import { CarryOver, CheckInCard, DayProgress, RoutinesCard, WaterCard } from './TodayHub';
import { HabitsCard } from './HabitsCard';
import { MoneyCard, SavingsCard } from './MoneyCards';
import { MealsCard } from './MealCards';
import { NextTripCard } from './TripCards';
import { Welcome } from './Welcome';
import { ArrangeToday, CardFrame } from './ArrangeToday';
import { CARD_IDS, LEGACY_CARDS, TODAY, chosenCards, finishWelcome, useToday, type CardId } from '@/lib/today';
import { HABITS } from '@/lib/tracking';
import { MEDS } from '@/lib/meds';
import { CHECKINS, SUPPS, WATER } from '@/lib/wellbeing';
import { MedsCard } from './Meds';
import { MoveCard, ReadingCard, SleepCard } from './BodyCards';
import { Masonry } from './Masonry';
import { useForecast, useHolidays } from '@/lib/daily';
import { useMonthPhotos } from '@/lib/monthPhoto';
import { DOW, MONTHS, WEEKDAYS, dowIndex, parseKey, startOfWeek, dateKey, addDays } from '@/lib/dates';
import { wmo } from '@/lib/wmo';
import { ease, stagger, t } from '@/lib/motion';

/*
 * Today: the home page. Today's sky over this month's photo, what's left from yesterday,
 * the day's plan on an index card, the check-in, routines, water, vitamins, and the paper.
 */

const greeting = (h: number) => (h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');
const rise = { hidden: { opacity: 0, y: 10 }, shown: { opacity: 1, y: 0, transition: { duration: 0.42, ease: ease.out } } };

/** Each card Today can show, by its id in mypaperday.today.v1 (the morning paper is laid out on its own, below). */
const CARDS: Partial<Record<CardId, (day: string) => React.ReactNode>> = {
  plan: day => <TodayPlan day={day} />,
  habits: day => <HabitsCard day={day} />,
  water: day => <WaterCard day={day} />,
  meds: day => <MedsCard day={day} />,
  checkin: day => <CheckInCard day={day} />,
  sleep: day => <SleepCard day={day} />,
  steps: day => <MoveCard day={day} />,
  reading: day => <ReadingCard day={day} />,
  money: day => <MoneyCard day={day} />,
  savings: () => <SavingsCard />,
  meals: day => <MealsCard day={day} />,
  trip: day => <NextTripCard day={day} />,
  routines: day => <RoutinesCard day={day} />,
  focus: () => <FocusMini />,
  countdowns: () => <Countdowns />,
  coach: day => <CoachCard day={day} />,
};
/** cards without a title row get the menu button padded in beside them */
const PAD: Partial<Record<CardId, 'card'>> = { focus: 'card' };
const AVAILABLE = CARD_IDS.filter(id => id === 'news' || CARDS[id]);

/** Someone who already wrote notes, logged medicines or ticked habits here isn't new. */
function usedBefore(notes: { sample?: boolean }[]) {
  if (notes.some(n => !n.sample)) return true;
  if (MEDS.get().list.length || SUPPS.get().list.length) return true;
  if (Object.keys(HABITS.get().ticks).length) return true;
  try { if (localStorage.getItem('tackday.habits.v1')) return true; } catch {}
  return Object.keys(WATER.get().glasses).length > 0 || Object.keys(CHECKINS.get()).length > 0;
}

export function BriefingView() {
  const { ready, today, notes } = usePlanner();
  const choice = useToday();
  // people who used Today before it could be arranged keep every card they had, and skip the welcome
  const existing = ready && !choice.onboarded && usedBefore(notes);
  useEffect(() => {
    if (existing) finishWelcome(chosenFromSaved(TODAY.get().cards) ? undefined : LEGACY_CARDS);
  }, [existing]);
  if (!ready) return <div className="min-h-[70vh]" />;
  const welcome = !choice.onboarded && !existing;
  const cards = existing && !chosenFromSaved(choice.cards) ? LEGACY_CARDS : chosenCards(choice);
  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="shown" className="grid gap-5">
      <h1 className="sr-only">Today</h1>
      <motion.div variants={rise}><Hero day={today} /></motion.div>
      {welcome ? (
        <motion.div variants={rise}><Welcome /></motion.div>
      ) : (
        <>
          <DayProgress day={today} />
          <CarryOver day={today} />
          {/* the chosen cards, in the chosen order, packed into columns; each card keeps its column once placed */}
          <Masonry>
            {cards.filter(id => CARDS[id]).map(id => (
              <CardFrame key={id} id={id} pad={PAD[id]}>{CARDS[id]!(today)}</CardFrame>
            ))}
          </Masonry>
          {cards.includes('news') && <CardFrame id="news" pad="above"><MorningPaper day={today} /></CardFrame>}
          <ArrangeToday available={AVAILABLE} />
        </>
      )}
    </motion.div>
  );
}

/** the saved list names at least one card (an empty or unknown list means "the default set") */
const chosenFromSaved = (saved: unknown) => Array.isArray(saved) && saved.length > 0;

function Hero({ day }: { day: string }) {
  const d = parseKey(day);
  const photo = useMonthPhotos().get(d.getMonth());
  const sky = useTodaySky();
  const { forecast, place } = useForecast();
  const holidays = useHolidays([d.getFullYear()]).on(day);
  const now = forecast?.now;
  const todayW = forecast?.days.find(x => x.day === day);
  const week = forecast?.days.filter(x => x.day >= day).slice(0, 7) ?? [];
  const hour = new Date().getHours();
  const tr = useT();
  const dayName = useDayName();

  return (
    <section aria-label="Today’s weather" className="relative isolate overflow-hidden rounded-2xl bg-[#3b4a57] text-white shadow-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.src} srcSet={photo.srcSet} sizes="(max-width: 1320px) 100vw, 1320px" alt="" draggable={false}
        className="absolute inset-0 -z-10 size-full object-cover" style={{ objectPosition: photo.pos }} />
      {sky && <WeatherSky kind={sky.kind} wind={sky.wind} className="-z-10" />}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,#0b141cb3_0%,#0b141c59_45%,#0b141c26_100%),linear-gradient(#0000_50%,#0b141c66)]" />

      <div className="grid min-h-[300px] grid-cols-[minmax(0,1fr)_auto] content-between gap-6 p-7 [text-shadow:0_1px_14px_#0006] max-[760px]:min-h-0 max-[760px]:grid-cols-1 max-[640px]:p-5">
        <div>
          <p className="m-0 text-sm font-semibold opacity-85">{dayName(d)}</p>
          <h2 className="m-0 mt-1 font-serif text-[clamp(34px,5vw,56px)] leading-[1.02] font-bold">{tr(greeting(hour))}</h2>
          {holidays.length > 0 && (
            <p className="m-0 mt-3 inline-flex max-w-full items-center gap-2 rounded-full bg-[#ffffff26] px-3 py-1 text-[13px] backdrop-blur-[8px] [text-shadow:none]">
              {festivalKind(holidays[0].name) && <Mark kind={festivalKind(holidays[0].name)!} size={18} />}<HolidayTag h={holidays[0]} className="text-white!" />{holidays[0].public && <span className="opacity-75">· public holiday</span>}
            </p>
          )}
        </div>

        {/* now: big temperature, or the nudge to set a city */}
        <div className="row-span-2 self-start text-right max-[760px]:row-span-1 max-[760px]:text-left">
          {now && place ? (
            <>
              <div className="flex items-center justify-end gap-3 max-[760px]:justify-start">
                <WeatherIcon code={now.code} night={now.day === false} size={40} />
                <span className="text-[clamp(52px,7vw,84px)] leading-none font-extrabold tracking-[-.04em] tabular-nums">{now.temp}°</span>
              </div>
              <p className="m-0 mt-1 text-[15px] font-semibold">{wmo(now.code).label}</p>
              <p className="m-0 mt-0.5 text-[13px] opacity-85 tabular-nums">
                {[todayW && `H ${todayW.hi}° · L ${todayW.lo}°`, now.feels != null && now.feels !== now.temp && `feels ${now.feels}°`, todayW?.sunset && `sunset ${todayW.sunset}`].filter(Boolean).join(' · ')}
              </p>
              <p className="m-0 mt-1 inline-flex items-center gap-1 text-[12px] opacity-75"><MapPin size={12} aria-hidden />{place.name}</p>
            </>
          ) : (
            <Button variant="ghost" onClick={() => dispatchEvent(new Event('tackday:settings'))}
              className="border-[#ffffff55]! bg-[#ffffff26]! text-white! backdrop-blur-[8px] [text-shadow:none] hover:bg-[#ffffff3d]!">
              <MapPin size={15} aria-hidden />{tr('Add your city for the weather')}
            </Button>
          )}
        </div>

        {week.length > 1 && (
          <ul aria-label="The week’s weather" className="m-0 flex list-none gap-1.5 overflow-x-auto p-0 [text-shadow:none] max-[760px]:-mx-1 max-[760px]:px-1">
            {week.map(w => {
              const wd = parseKey(w.day);
              const isToday = w.day === day;
              return (
                <li key={w.day} className={cx('grid min-w-[64px] flex-none justify-items-center gap-1 rounded-xl border px-2 py-2 text-[12px] backdrop-blur-[10px] tabular-nums',
                  isToday ? 'border-[#ffffff80] bg-[#ffffff3d]' : 'border-[#ffffff2e] bg-[#ffffff1a]')}
                  aria-label={`${WEEKDAYS[dowIndex(wd)]}: ${wmo(w.code).label}, high ${w.hi}°, low ${w.lo}°${w.rain >= 30 ? `, ${w.rain}% rain` : ''}`}>
                  <span className="font-semibold">{isToday ? 'Today' : DOW[dowIndex(wd)]}</span>
                  <WeatherIcon code={w.code} size={20} />
                  <span><b className="font-semibold">{w.hi}°</b> <span className="opacity-70">{w.lo}°</span></span>
                  {w.rain >= 30 && <span className="text-[10.5px] opacity-80">{w.rain}%</span>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function TodayPlan({ day }: { day: string }) {
  const { notesOn, toggleNote, newNote, openEditor, priorityOn, notes, clearSamples } = usePlanner();
  const list = notesOn(day);
  const pri = priorityOn(day);
  const ordered = pri ? [pri, ...list.filter(n => n.id !== pri.id)] : list;
  const open = list.filter(n => !n.done).length;
  const d = parseKey(day);
  // Sunday, or Monday morning for last week: a nudge to look back
  const review = dowIndex(d) === 6 ? dateKey(startOfWeek(d)) : dowIndex(d) === 0 && new Date().getHours() < 12 ? dateKey(addDays(startOfWeek(d), -7)) : null;

  return (
    <Card aria-labelledby="plan-title" className="relative -rotate-[.4deg] pl-11! before:absolute before:inset-y-0 before:left-8 before:w-[1.5px] before:bg-[#e7a7a0] before:content-['']">
      {/* clipped on near the top right corner, left of the card menu; the count sits by the title, clear of it */}
      <PaperClip className="absolute -top-5 right-16" />
      <CardHeader title="Today’s plan" id="plan-title" icon={NotebookPen} meta={list.length ? (open ? `${open} open` : 'all done') : undefined} />
      {ordered.length ? (
        // ruled like a notepad: one 48px line per row, so every rule runs under a task, never through it
        <motion.ul variants={stagger(0.04)} initial="hidden" animate="shown" className="m-0 mt-1 grid list-none bg-[repeating-linear-gradient(transparent_0_47px,color-mix(in_srgb,var(--acc)_14%,transparent)_47px_48px)] p-0">
          {ordered.map(n => (
            <motion.li key={n.id + (n.occ ?? '')} variants={{ hidden: { opacity: 0, y: 4 }, shown: { opacity: 1, y: 0, transition: t.base } }}
              className="flex h-12 items-center gap-3">
              <Check done={!!n.done} onToggle={() => toggleNote(n.id, n.date)} label={`${n.done ? 'Undo' : 'Done'}: ${n.text}`} color={n.color} />
              <button type="button" onClick={() => openEditor(n.id)} className="min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 text-left">
                <span className={cx('block truncate font-hand text-[18px] leading-tight', n.done ? 'text-mute line-through' : n.id === pri?.id ? 'font-bold text-acc-strong' : 'text-ink')}>{n.text}</span>
                <span className="block text-[12px] text-mute tabular-nums">{n.id === pri?.id ? 'Priority · ' : ''}{n.time || 'Any time'}</span>
              </button>
            </motion.li>
          ))}
        </motion.ul>
      ) : (
        <>
          <p className="m-0 mt-1 text-[14px] text-mute">Nothing planned. A clear day.</p>
          <p className="m-0 mt-2 -rotate-[.6deg] font-hand text-[18px] leading-snug text-[var(--hand-ink,var(--ink))]">Write what you need to do today. Tap the circle when it’s done.</p>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={() => newNote(day)}><PlusIcon />Add a note</Button>
        <Link href="/month" className="ml-auto inline-flex min-h-10 items-center gap-1 text-[13px] font-semibold text-acc-strong no-underline hover:underline">Month<ArrowRight size={14} aria-hidden /></Link>
      </div>
      {notes.some(n => n.sample) && (
        <p className="mt-2 mb-0 text-xs text-mute">
          These are sample notes to show how things work.{' '}
          <button type="button" onClick={clearSamples} className="cursor-pointer border-0 bg-transparent px-0.5 text-xs font-semibold text-acc-strong underline pointer-coarse:min-h-11 pointer-coarse:px-2">Remove sample notes</button>
        </p>
      )}
      {review && (
        <Link href={`/review?w=${review}`} className="mt-3 flex min-h-10 items-center justify-between gap-2 rounded-[10px] bg-acc-strong/10 px-3 text-[13px] font-semibold text-acc-strong no-underline transition-colors duration-150 hover:bg-acc-strong/15">
          Your week in review<ArrowRight size={14} aria-hidden />
        </Link>
      )}
      <div className="mt-4 border-t border-line/70 pt-3">
        <p className="m-0 mb-1 text-[11px] font-semibold tracking-wide text-mute uppercase">One line</p>
        <JournalLine day={day} className="border-b border-line pb-1" />
      </div>
    </Card>
  );
}
