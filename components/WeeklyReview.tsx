'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform, type Variants } from 'motion/react';
import { usePlanner, type Note } from './PlannerProvider';
import { ChevronLeft, ChevronRight, PrintIcon } from './Icons';
import { HolidayTag } from './DailyBits';
import { DIARY_VARS, fmtMin, isoWeek } from './WeekDiary';
import { useWeekPage } from './WeekGoals';
import { Button, cx } from './ui';
import { useHolidays } from '@/lib/daily';
import { daysBetween, streak, ticked, useCountdowns, useHabits, useJournal } from '@/lib/tracking';
import { DOW, MONTHS, WEEKDAYS, addDays, dateKey, parseKey, shortDate, startOfWeek, todayKey } from '@/lib/dates';
import { ease, stagger, t } from '@/lib/motion';

const SERIF = '[font-family:ui-serif,Georgia,serif]';
const SMALLCAPS = 'text-[11px] font-semibold tracking-[0.16em] text-[var(--print)] uppercase';
const HAIR = 'border-[color-mix(in_srgb,var(--print)_45%,transparent)]';
const FAINT = 'border-[color-mix(in_srgb,var(--print)_22%,transparent)]';
const HAND = 'font-hand font-semibold text-[var(--hand-ink)]';
const KIND = 'm-0 font-hand text-[19px] leading-snug font-semibold text-mute';
const isKey = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseKey(s).getTime());

/** sections arrive one after another, once */
const rise: Variants = {
  hidden: { opacity: 0, y: 10 },
  shown: { opacity: 1, y: 0, transition: t.slow },
};

/** "7–13 December 2026", "30 November – 6 December 2026", "29 December 2026 – 4 January 2027" */
function rangeLabel(a: Date, b: Date) {
  if (a.getFullYear() !== b.getFullYear()) return `${a.getDate()} ${MONTHS[a.getMonth()]} ${a.getFullYear()} – ${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
  if (a.getMonth() !== b.getMonth()) return `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
  return `${a.getDate()}–${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
}

/**
 * A printed report of one week (`/review?w=YYYY-MM-DD`, snapped to its Monday): the figures, the week
 * day by day, what got done, what slipped (with ways to reschedule), habits, the week's goals and a look ahead.
 */
export function WeeklyReview() {
  const q = useSearchParams();
  const router = useRouter();
  const { ready, today, notesOn, sessions, updateNote, showToast, select } = usePlanner();
  const raw = q.get('w');
  const monday = startOfWeek(parseKey(isKey(raw) ? raw : today || todayKey()));
  const weekKey = dateKey(monday);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const keys = days.map(dateKey);
  const nextDays = Array.from({ length: 7 }, (_, i) => addDays(monday, 7 + i));

  const habits = useHabits();
  const journal = useJournal();
  const countdowns = useCountdowns();
  const goals = useWeekPage(weekKey).goals;
  const holidays = useHolidays([monday.getFullYear(), days[6].getFullYear(), nextDays[6].getFullYear()]);
  const slipList = useRef<HTMLUListElement>(null);
  const slipHead = useRef<HTMLHeadingElement>(null);

  // any other date in the address becomes its week's Monday
  useEffect(() => {
    if (isKey(raw) && raw !== weekKey) router.replace(`/review?w=${weekKey}`, { scroll: false });
  }, [raw, weekKey, router]);

  if (!ready) return <div className="min-h-[70vh]" />;

  const week = isoWeek(monday);
  const range = rangeLabel(days[0], days[6]);
  const future = keys[0] > today;
  const current = keys[0] <= today && today <= keys[6];

  /* ---------- the figures ---------- */
  const perDay = keys.map(k => notesOn(k));
  const all = perDay.flat();
  const doneCount = all.filter(n => n.done).length;
  const doneByDay = perDay.map(l => l.filter(n => n.done).length);
  const maxTotal = Math.max(1, ...perDay.map(l => l.length));
  const best = doneByDay.reduce((b, n, i) => (n > doneByDay[b] ? i : b), 0);
  const hasBest = doneByDay[best] > 0;

  const t0 = monday.getTime(), t1 = addDays(monday, 7).getTime();
  const focusByDay: Record<string, number> = {};
  let focusMin = 0;
  for (const s of sessions) {
    if (s.at < t0 || s.at >= t1) continue;
    focusMin += s.minutes;
    const k = dateKey(new Date(s.at));
    focusByDay[k] = (focusByDay[k] || 0) + s.minutes;
  }

  const lived = keys.filter(k => k <= today);
  const possible = habits.list.length * lived.length;
  const got = habits.list.reduce((sum, h) => sum + lived.filter(k => ticked(habits, k, h.id)).length, 0);
  const habitPct = possible ? Math.round((got / possible) * 100) : null;
  const upto = keys[6] < today ? keys[6] : today;

  const quiet = !all.length && !focusMin && !got && !goals.length && !lived.some(k => journal[k]);

  /* ---------- lists ---------- */
  const finished = perDay.flatMap((l, i) => l.filter(n => n.done).map(n => ({ n, k: keys[i] })));
  const slipped = perDay.flatMap((l, i) => l.filter(n => !n.done && !n.repeat && keys[i] < today).map(n => ({ n, k: keys[i] })));
  const tomorrow = dateKey(addDays(parseKey(today), 1));
  const nextMonday = dateKey(addDays(startOfWeek(parseKey(today)), 7));

  const ahead = nextDays.flatMap(d => notesOn(dateKey(d)).filter(n => !n.done).map(n => ({ n, k: dateKey(d) })));
  const aheadHolidays = nextDays.flatMap(d => holidays.on(dateKey(d)).filter(h => h.public));
  const windowEnd = dateKey(addDays(monday, 7 + 13));
  const soon = countdowns.filter(c => c.date >= dateKey(nextDays[0]) && c.date <= windowEnd && c.date >= today);

  const reschedule = (n: Note, to: string, idx: number) => {
    const from = n.date;
    const priority = n.priority;
    // landing on a day that already has a pinned priority, it arrives unpinned
    updateNote(n.id, { date: to, priority: undefined });
    showToast(to ? `Moved “${n.text}” to ${shortDate(to)}` : `“${n.text}” has no date now: it's on the pinboard`, {
      label: 'Undo',
      run: () => updateNote(n.id, { date: from, priority }),
    });
    // keep the keyboard in the list: the next slipped note, else the heading
    const next = slipped[idx + 1] ?? slipped[idx - 1];
    requestAnimationFrame(() => {
      const el = next && slipList.current?.querySelector<HTMLElement>(`[data-slip="${next.n.id}"]`);
      (el || slipHead.current)?.focus();
    });
  };

  const prev = dateKey(addDays(monday, -7)), nextW = dateKey(addDays(monday, 7));

  return (
    <div className={cx(DIARY_VARS, 'mx-auto max-w-[1040px] print:max-w-none')}>
      {/* a report reads best upright on paper */}
      <style>{'@media print{@page{size:A4 portrait;margin:12mm}}'}</style>

      <nav aria-label="Review" className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/diary" onClick={() => select(keys[0] <= today && today <= keys[6] ? today : weekKey)}
          className="mr-auto inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-2 text-sm font-medium text-mute no-underline transition-colors hover:text-ink">
          <ChevronLeft width={16} height={16} />Back to the week
        </Link>
        <div className="flex gap-0.5 rounded-[11px] bg-soft p-[3px]">
          <NavArrow href={`/review?w=${prev}`} label={`Previous week, week ${isoWeek(parseKey(prev))}`}><ChevronLeft /></NavArrow>
          <NavArrow href={`/review?w=${nextW}`} label={`Next week, week ${isoWeek(parseKey(nextW))}`}><ChevronRight /></NavArrow>
        </div>
        <Button variant="ghost" onClick={() => window.print()}><PrintIcon width={15} height={15} />Print</Button>
      </nav>

      {/* not keyed by week: the sections arrive once; turning to another week only re-counts the figures */}
      <motion.article
        variants={stagger(0.06, 0.04)}
        initial="hidden"
        animate="shown"
        aria-labelledby="review-title"
        className={cx(
          'relative rounded-[6px] bg-paper px-12 pt-9 pb-12 text-ink max-[900px]:px-8 max-[640px]:px-4 max-[640px]:pt-6',
          '[background-image:radial-gradient(#0000000b_0.6px,transparent_0.9px)] [background-size:4px_4px]',
          'shadow-[0_1px_0_var(--edge),0_2px_0_var(--paper),0_3px_0_var(--edge),0_24px_48px_-26px_#0008]',
          'print:rounded-none print:bg-white print:px-0 print:pt-0 print:pb-0 print:shadow-none print:[background-image:none]',
        )}
      >
        {/* the coral margin line, as in the diary */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-7 w-px bg-[var(--margin)] max-[900px]:left-4 max-[640px]:hidden print:hidden" />

        <motion.header variants={rise} className="border-b-2 border-[var(--print)] pb-3">
          <p className={cx(SMALLCAPS, 'm-0')}>Weekly review</p>
          <h1 id="review-title" className={cx(SERIF, 'm-0 mt-1 text-[clamp(30px,4.4vw,44px)] leading-[1.05] font-black tracking-[-0.01em]')}>
            Week {week} in review
          </h1>
          <p className={cx(SERIF, 'm-0 mt-1.5 text-[17px] text-mute tabular-nums')}>
            {range}
            {current && <span className="ml-2 font-hand text-[19px] font-semibold text-acc-strong">this week, so far</span>}
          </p>
        </motion.header>

        {quiet && (
          <motion.p variants={rise} className={cx(KIND, 'mt-5 text-[21px]')}>
            {future
              ? 'This week is still ahead: a clean page. Its review fills in as the days go by.'
              : 'A quiet week: nothing was written down here. Rest counts too.'}
          </motion.p>
        )}

        {/* ---------- headline figures ---------- */}
        <motion.section variants={rise} aria-label="The week in figures"
          className={cx('mt-6 grid grid-cols-4 border-b pb-5 max-[700px]:grid-cols-2 max-[700px]:gap-y-5', FAINT)}>
          <Figure label="done of planned" sr={all.length ? `${doneCount} of ${all.length} done` : 'Nothing planned'}>
            {all.length ? <><CountUp to={doneCount} /><span className="text-mute"> / </span><CountUp to={all.length} /></> : <span className="text-mute">–</span>}
          </Figure>
          <Figure label="focus" sr={`${fmtMin(focusMin)} of focus`}>
            <CountUp to={focusMin} format={fmtMin} />
          </Figure>
          <Figure label={hasBest ? `best day · ${doneByDay[best]} done` : 'best day'} sr={hasBest ? `Best day ${WEEKDAYS[best]}, ${doneByDay[best]} done` : 'No best day yet'}>
            {hasBest ? DOW[best] : <span className="text-mute">–</span>}
          </Figure>
          <Figure label="habits kept" sr={habitPct === null ? 'No habits to count yet' : `${habitPct}% of habits kept`}>
            {habitPct === null ? <span className="text-mute">–</span> : <><CountUp to={habitPct} />%</>}
          </Figure>
        </motion.section>

        {/* ---------- day by day ---------- */}
        <motion.section variants={rise} aria-labelledby="rv-days" className="mt-7">
          <Heading id="rv-days">The week, day by day</Heading>
          <ol className="m-0 grid list-none grid-cols-7 p-0 max-[900px]:grid-cols-1">
            {days.map((d, i) => {
              const k = keys[i];
              const l = perDay[i];
              const done = doneByDay[i];
              const open = l.length - done;
              const hol = holidays.on(k)[0];
              const isToday = k === today;
              return (
                <li key={k} className={cx(
                  'flex min-w-0 flex-col gap-1.5 px-2.5 py-3 min-[900px]:border-l min-[900px]:first:border-l-0 max-[900px]:grid max-[900px]:grid-cols-[64px_minmax(0,1fr)_auto] max-[900px]:items-baseline max-[900px]:gap-x-3 max-[900px]:border-b max-[900px]:px-0',
                  FAINT,
                )}>
                  <div className="flex items-baseline gap-1.5 max-[900px]:row-span-3">
                    <span className={cx(SMALLCAPS, 'text-[10.5px]', isToday && 'text-acc-strong!')}>{DOW[i]}</span>
                    <b className={cx(SERIF, 'text-[22px] leading-none font-black tabular-nums', isToday ? 'text-acc-strong' : 'text-ink')}>{d.getDate()}</b>
                  </div>
                  <span className="min-h-[14px] truncate text-[10.5px] leading-[14px] tracking-[0.1em] uppercase max-[900px]:col-start-2 max-[900px]:row-start-1">
                    {hol ? <HolidayTag h={hol} /> : <span aria-hidden="true">&nbsp;</span>}
                  </span>
                  <p className="m-0 text-[12.5px] text-mute tabular-nums max-[900px]:col-start-2">
                    {l.length ? <><b className="font-semibold text-ink">{done}</b> done · {open} open</> : k > today ? 'nothing yet' : 'nothing planned'}
                  </p>
                  <span aria-hidden="true" className="block h-1.5 max-[900px]:col-start-2">
                    {l.length > 0 && (
                      <span className="relative block h-full overflow-hidden rounded-full bg-[var(--rule)]" style={{ width: `${Math.max(18, (l.length / maxTotal) * 100)}%` }}>
                        <motion.span className="absolute inset-0 origin-left rounded-full bg-ring"
                          initial={{ scaleX: 0 }} animate={{ scaleX: done / l.length }} transition={{ duration: 0.6, delay: 0.25 + i * 0.04, ease: ease.out }} />
                      </span>
                    )}
                  </span>
                  <p className="m-0 text-[12px] text-mute tabular-nums max-[900px]:col-start-3 max-[900px]:row-start-1 max-[900px]:text-right">
                    {focusByDay[k] ? `${fmtMin(focusByDay[k])} focus` : <span className="opacity-60">no focus</span>}
                  </p>
                  <p className={cx(HAND, 'm-0 mt-0.5 text-[18px] leading-[1.15] [overflow-wrap:anywhere] max-[900px]:col-span-2 max-[900px]:col-start-2')}>
                    {journal[k] ? <><span className="sr-only">Journal: </span>{journal[k]}</> : <span className="text-mute opacity-50">{k > today ? '' : '—'}</span>}
                  </p>
                </li>
              );
            })}
          </ol>
        </motion.section>

        <div className="mt-2 grid grid-cols-2 gap-x-12 max-[900px]:grid-cols-1">
          {/* ---------- finished ---------- */}
          <motion.section variants={rise} aria-labelledby="rv-done" className="mt-7 min-w-0">
            <Heading id="rv-done" meta={finished.length ? `${finished.length}` : undefined}>Finished</Heading>
            {finished.length ? (
              <ul className="m-0 list-none p-0">
                {finished.map(({ n, k }) => (
                  <li key={`${n.id}-${k}`} className={cx('flex min-h-[30px] items-baseline gap-3 border-b py-1', FAINT)}>
                    <span aria-hidden="true" className={cx(HAND, 'w-4 flex-none text-[18px] text-ring')}>✓</span>
                    <span className={cx(HAND, 'min-w-0 flex-1 text-[19px] leading-[1.2] [overflow-wrap:anywhere]')}>{n.text}</span>
                    <small className="flex-none text-[11.5px] text-mute tabular-nums">{shortDate(k).replace(/ \w+$/, '')}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={cx(KIND, 'pt-2')}>
                {all.length ? 'Nothing ticked off yet. Some weeks are like that.' : future ? 'Nothing to tick off yet.' : 'Nothing was planned, so nothing was owed.'}
              </p>
            )}
          </motion.section>

          {/* ---------- slipped ---------- */}
          <motion.section variants={rise} aria-labelledby="rv-slip" className="mt-7 min-w-0">
            <Heading id="rv-slip" ref={slipHead} meta={slipped.length ? `${slipped.length}` : undefined}>Slipped</Heading>
            {slipped.length ? (
              <ul ref={slipList} className="m-0 list-none p-0">
                <AnimatePresence initial={false}>
                  {slipped.map(({ n, k }, idx) => (
                    <motion.li key={n.id} layout="position"
                      exit={{ opacity: 0, transition: t.exit }} transition={{ layout: t.layout }}
                      className={cx('border-b py-1.5', FAINT)}>
                      <div className="flex items-baseline gap-3">
                        <span aria-hidden="true" className="w-4 flex-none text-center text-[13px] text-acc-strong">○</span>
                        <span className={cx(HAND, 'min-w-0 flex-1 text-[19px] leading-[1.2] [overflow-wrap:anywhere]')}>{n.text}</span>
                        <small className="flex-none text-[11.5px] text-mute tabular-nums">was {shortDate(k).replace(/ \w+$/, '')}</small>
                      </div>
                      <div role="group" aria-label={`Reschedule “${n.text}”`} className="mt-1 flex flex-wrap gap-1.5 pl-7 print:hidden">
                        <SlipBtn data-slip={n.id} onClick={() => reschedule(n, tomorrow, idx)}>Tomorrow</SlipBtn>
                        <SlipBtn onClick={() => reschedule(n, nextMonday, idx)}>Next Monday</SlipBtn>
                        <SlipBtn onClick={() => reschedule(n, '', idx)}>Drop date</SlipBtn>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            ) : (
              <p className={cx(KIND, 'pt-2')}>
                {future || (current && keys[0] === today) ? 'Nothing can slip from days that haven’t come yet.' : 'Nothing slipped. Every day’s notes were seen to.'}
              </p>
            )}
          </motion.section>

          {/* ---------- habits ---------- */}
          <motion.section variants={rise} aria-labelledby="rv-habits" className="mt-7 min-w-0">
            <Heading id="rv-habits" meta={habitPct === null ? undefined : `${got} of ${possible}`}>Habits</Heading>
            {habits.list.length ? (
              <ul className="m-0 list-none p-0">
                {habits.list.map(h => {
                  const n = lived.filter(k => ticked(habits, k, h.id)).length;
                  const run = streak(habits, h.id, upto);
                  return (
                    <li key={h.id} className={cx('grid min-h-[34px] grid-cols-[minmax(0,1fr)_auto_64px] items-center gap-3 border-b', FAINT)}>
                      <span className={cx(HAND, 'truncate text-[19px]')}>{h.name}</span>
                      <span className="sr-only">: done {n} of {lived.length} days{run ? `, ${run} day streak` : ''}</span>
                      <span aria-hidden="true" className="flex gap-[7px]">
                        {keys.map((k, i) => {
                          const on = ticked(habits, k, h.id);
                          return (
                            <i key={k} title={`${WEEKDAYS[i]}: ${k > today ? 'not yet' : on ? 'done' : 'missed'}`}
                              className={cx('block size-[11px] rounded-full border-[1.5px]',
                                on ? 'border-[var(--hand-ink)] bg-[var(--hand-ink)]'
                                  : k > today ? 'border-dashed border-[color-mix(in_srgb,var(--print)_35%,transparent)]'
                                    : 'border-[color-mix(in_srgb,var(--print)_55%,transparent)]')} />
                          );
                        })}
                      </span>
                      <small aria-hidden="true" className="text-right text-[11.5px] text-mute tabular-nums">{run ? `${run} ${run === 1 ? 'day' : 'days'}` : '–'}</small>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className={cx(KIND, 'pt-2')}>No habits tracked yet. You can add one in the diary’s tracker.</p>
            )}
          </motion.section>

          {/* ---------- goals ---------- */}
          <motion.section variants={rise} aria-labelledby="rv-goals" className="mt-7 min-w-0">
            <Heading id="rv-goals" meta={goals.length ? `${goals.filter(g => g.done).length}/${goals.length}` : undefined}>Goals for the week</Heading>
            {goals.length ? (
              <ul className="m-0 list-none p-0">
                {goals.map(g => (
                  <li key={g.id} className={cx('flex min-h-[30px] items-baseline gap-3 border-b py-1', FAINT)}>
                    <span aria-hidden="true" className={cx(HAND, 'w-4 flex-none text-center text-[18px]', g.done ? 'text-ring' : 'text-mute')}>{g.done ? '✓' : '○'}</span>
                    <span className={cx(HAND, 'min-w-0 flex-1 text-[19px] leading-[1.2] [overflow-wrap:anywhere]', g.done && 'line-through decoration-[1.5px]')}>{g.text}</span>
                    <span className="sr-only">{g.done ? ', done' : ', not done'}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={cx(KIND, 'pt-2')}>No goals were set for this week. That’s allowed.</p>
            )}
          </motion.section>
        </div>

        {/* ---------- next week ---------- */}
        <motion.section variants={rise} aria-labelledby="rv-next" className="mt-9">
          <Heading id="rv-next">Next week</Heading>
          {ahead.length || aheadHolidays.length || soon.length ? (
            <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-x-12 max-[900px]:grid-cols-1">
              <div className="min-w-0">
                {ahead.length ? (
                  <ul className="m-0 list-none p-0">
                    {ahead.slice(0, 10).map(({ n, k }) => (
                      <li key={`${n.id}-${k}`} className={cx('flex min-h-[30px] items-baseline gap-3 border-b py-1', FAINT)}>
                        <small className="w-[52px] flex-none text-[11.5px] text-mute tabular-nums">{shortDate(k).replace(/ \w+$/, '')}</small>
                        <span className={cx(HAND, 'min-w-0 flex-1 text-[19px] leading-[1.2] [overflow-wrap:anywhere]')}>{n.text}</span>
                        {n.time && <small className="flex-none text-[11.5px] text-mute tabular-nums">{n.time}</small>}
                      </li>
                    ))}
                    {ahead.length > 10 && <li className="pt-1.5 text-[12.5px] text-mute">and {ahead.length - 10} more</li>}
                  </ul>
                ) : <p className={cx(KIND, 'pt-2')}>Nothing written in for next week yet.</p>}
              </div>
              <div className="min-w-0 max-[900px]:mt-4">
                {aheadHolidays.length > 0 && (
                  <>
                    <h3 className={cx(SMALLCAPS, 'm-0 mt-2 text-[10.5px]')}>Holidays</h3>
                    <ul className="m-0 mt-1 list-none p-0">
                      {aheadHolidays.map(h => (
                        <li key={h.day + h.name} className="flex items-baseline gap-2 py-0.5 text-[13px]">
                          <small className="w-[52px] flex-none text-[11.5px] text-mute tabular-nums">{shortDate(h.day).replace(/ \w+$/, '')}</small>
                          <HolidayTag h={h} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {soon.length > 0 && (
                  <>
                    <h3 className={cx(SMALLCAPS, 'm-0 mt-3 text-[10.5px]')}>Counting down</h3>
                    <ul className="m-0 mt-1 list-none p-0">
                      {soon.map(c => {
                        const n = daysBetween(today, c.date);
                        return (
                          <li key={c.id} className="flex items-baseline gap-2 py-0.5">
                            <b className={cx(SERIF, 'w-[52px] flex-none text-[18px] font-black text-acc-strong tabular-nums')}>{n}<small className="ml-0.5 font-sans text-[10.5px] font-semibold text-mute">{n === 1 ? 'day' : 'days'}</small></b>
                            <span className={cx(HAND, 'min-w-0 text-[18px] leading-[1.2]')}>{c.title}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
            </div>
          ) : (
            <p className={cx(KIND, 'pt-2')}>Next week is a clean page so far.</p>
          )}
        </motion.section>

        <motion.p variants={rise} className="m-0 mt-10 text-center text-[10.5px] tracking-[0.16em] text-mute uppercase">
          MyPaperDay · week {week} · {range}
        </motion.p>
      </motion.article>
    </div>
  );
}

/** printed small-caps section heading with a rule under it; focusable so the keyboard can land on it */
function Heading({ id, children, meta, ref }: { id: string; children: React.ReactNode; meta?: string; ref?: React.Ref<HTMLHeadingElement> }) {
  return (
    <div className={cx('flex items-baseline gap-2 border-b pb-1', HAIR)}>
      <h2 id={id} ref={ref} tabIndex={ref ? -1 : undefined} className={cx(SMALLCAPS, 'm-0 tracking-[0.16em] outline-none focus-visible:outline-[3px] focus-visible:outline-acc focus-visible:outline-solid')}>{children}</h2>
      {meta && <small className="ml-auto text-[11px] text-mute tabular-nums">{meta}</small>}
    </div>
  );
}

/** a headline figure: a big serif number that counts up, a printed label under it */
function Figure({ label, sr, children }: { label: string; sr: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 border-l pr-2 pl-4 first:border-l-0 first:pl-0 max-[700px]:[&:nth-child(3)]:border-l-0 max-[700px]:[&:nth-child(3)]:pl-0 border-[color-mix(in_srgb,var(--print)_22%,transparent)]">
      <p className="sr-only">{sr}</p>
      <p aria-hidden="true" className={cx(SERIF, 'm-0 truncate text-[clamp(28px,3.6vw,38px)] leading-none font-black tabular-nums')}>{children}</p>
      <p aria-hidden="true" className={cx(SMALLCAPS, 'm-0 mt-2 truncate text-[10.5px]')}>{label}</p>
    </div>
  );
}

/** counts up from zero to its value (and between values when the week changes); jumps straight there with reduced motion */
function CountUp({ to, format = String }: { to: number; format?: (n: number) => string }) {
  const reduce = useReducedMotion();
  const v = useMotionValue(reduce ? to : 0);
  const text = useTransform(v, x => format(Math.round(x)));
  useEffect(() => {
    if (reduce) { v.set(to); return; }
    const c = animate(v, to, { duration: 0.9, ease: ease.out });
    return () => c.stop();
  }, [to, reduce, v]);
  return <motion.span>{text}</motion.span>;
}

function NavArrow({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <Link href={href} aria-label={label} scroll={false}
      className="grid min-h-[38px] min-w-[38px] place-items-center rounded-lg text-mute no-underline transition-[background-color,color,transform] duration-150 hover:bg-panel hover:text-ink active:scale-[.96] active:duration-[60ms] motion-reduce:active:scale-100">
      {children}
    </Link>
  );
}

function SlipBtn(p: React.ButtonHTMLAttributes<HTMLButtonElement> & { 'data-slip'?: string }) {
  return (
    <button type="button" {...p}
      className="min-h-8 cursor-pointer rounded-full border border-line bg-panel px-3 text-[12.5px] font-medium text-ink transition-[background-color,transform] duration-150 hover:bg-soft active:scale-[.96] active:duration-[60ms] motion-reduce:active:scale-100 [@media(pointer:coarse)]:min-h-10" />
  );
}
