'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { usePlanner } from './PlannerProvider';
import { MonthSheet } from './MonthSheet';
import { DayCard } from './DayCard';
import { TodayPanel } from './TodayPanel';
import { FocusMini } from './FocusMini';
import { Countdowns } from './Countdowns';
import { parseKey } from '@/lib/dates';

export { Chip } from './CalendarChip';

export function CalendarView() {
  const { ready, selected } = usePlanner();
  // Seeded from the selection so arriving on /calendar never paints an empty frame first.
  const [month, setMonth] = useState<{ y: number; m: number } | null>(() =>
    selected ? { y: parseKey(selected).getFullYear(), m: parseKey(selected).getMonth() } : null,
  );
  // where the day card grows from: the clicked cell's centre, relative to the calendar
  const [dayOpen, setDayOpen] = useState<{ x: number; y: number } | null>(null);
  const main = useRef<HTMLDivElement>(null);
  const openDay = (cell: HTMLElement) => {
    const c = cell.getBoundingClientRect(), m = main.current!.getBoundingClientRect();
    setDayOpen({ x: c.left + c.width / 2 - m.left, y: c.top + c.height / 2 - m.top });
  };
  const closeDay = useCallback(() => setDayOpen(null), []);

  // Follow the selected date (search, Today button, panel arrows) to its month.
  useEffect(() => {
    if (!selected) return;
    const d = parseKey(selected);
    setMonth(cur => (cur && cur.y === d.getFullYear() && cur.m === d.getMonth() ? cur : { y: d.getFullYear(), m: d.getMonth() }));
  }, [selected]);

  if (!ready || !month) return <div className="min-h-[70vh]" />;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_330px] items-start gap-5 max-[980px]:grid-cols-[minmax(0,1fr)]">
      {/* the page title is in PageHeader */}
      <div className="relative" ref={main}>
        <div inert={!!dayOpen}>
          <MonthSheet month={month} setMonth={setMonth} onOpenDay={openDay} />
        </div>
        <AnimatePresence>
          {dayOpen && <DayCard key="day" origin={dayOpen} onClose={closeDay} />}
        </AnimatePresence>
      </div>
      <aside aria-label="Selected day" inert={!!dayOpen} className="grid gap-4 min-[981px]:pt-4">
        <TodayPanel />
        <Countdowns />
        <FocusMini />
      </aside>
    </div>
  );
}
