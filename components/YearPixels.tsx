'use client';
import { Grid3x3 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Card, CardHeader, cx } from './ui';
import { ChevronLeft, ChevronRight } from './Icons';
import { usePlanner } from './PlannerProvider';
import { MOODS, setCheckin, useCheckins } from '@/lib/wellbeing';
import { MONTHS, pad } from '@/lib/dates';

/*
 * A year in pixels: every day a square on graph paper, coloured in with felt-tip by mood.
 * The colours come from the morning check-in; tap a past day to colour or change it.
 */

export const MOOD_INK: Record<number, string> = { 1: '#5f6fa3', 2: '#8fb0d6', 3: '#f2cf62', 4: '#93cf7e', 5: '#3f9d63' };

export function YearPixels() {
  const { today } = usePlanner();
  const checkins = useCheckins();
  const [year, setYear] = useState(() => Number(today.slice(0, 4)) || new Date().getFullYear());
  const thisYear = Number(today.slice(0, 4));
  const coloured = useMemo(() => Object.entries(checkins).filter(([k, c]) => k.startsWith(String(year)) && c.mood).length, [checkins, year]);

  const cycle = (k: string) => {
    const cur = checkins[k]?.mood ?? 0;
    const next = cur >= 5 ? undefined : ((cur + 1) as 1 | 2 | 3 | 4 | 5);
    setCheckin(k, { mood: next });
  };

  return (
    <Card aria-labelledby="pixels-title">
      <CardHeader title="Year in pixels" id="pixels-title" icon={Grid3x3} meta={`${coloured} days`}>
        <div className="flex items-center">
          <button type="button" aria-label="Previous year" onClick={() => setYear(y => y - 1)} className="grid size-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-mute hover:bg-soft hover:text-ink"><ChevronLeft /></button>
          <span className="text-[13px] font-semibold tabular-nums">{year}</span>
          <button type="button" aria-label="Next year" disabled={year >= thisYear} onClick={() => setYear(y => y + 1)} className="grid size-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-mute hover:bg-soft hover:text-ink disabled:opacity-30"><ChevronRight /></button>
        </div>
      </CardHeader>

      {/* graph paper: faint green squares with a darker line every fifth */}
      <div className="graph-paper rounded-md p-2 pl-1 ring-1 ring-[#c9d9c4]">
        <div className="grid grid-cols-[22px_repeat(31,minmax(0,1fr))] gap-[2px]" role="grid" aria-label={`Moods in ${year}`}>
          {MONTHS.map((name, m) => {
            const days = new Date(year, m + 1, 0).getDate();
            return (
              <div role="row" key={name} className="contents">
                <span role="rowheader" className="self-center pr-1 text-right font-hand text-[12px] leading-none text-[#4f6a55]">{name[0]}</span>
                {Array.from({ length: 31 }, (_, i) => {
                  const k = `${year}-${pad(m + 1)}-${pad(i + 1)}`;
                  if (i >= days) return <span key={i} role="gridcell" aria-hidden="true" />;
                  const mood = checkins[k]?.mood;
                  const future = k > today;
                  const label = `${i + 1} ${name}: ${mood ? MOODS[mood - 1].label : 'no mood'}`;
                  return (
                    <button
                      key={i}
                      type="button"
                      role="gridcell"
                      disabled={future}
                      aria-label={label}
                      title={label}
                      onClick={() => cycle(k)}
                      className={cx(
                        'pixel aspect-square min-w-0 cursor-pointer rounded-[2px] border-0 p-0 disabled:cursor-default',
                        !mood && 'bg-transparent hover:bg-[#00000010]',
                        k === today && 'outline-[1.5px] outline-offset-1 outline-[#c0392b]',
                      )}
                      style={mood ? ({ '--ink': MOOD_INK[mood] } as React.CSSProperties) : undefined}
                      data-ink={mood ? '' : undefined}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <ul className="m-0 mt-3 flex list-none flex-wrap items-center gap-x-3 gap-y-1 p-0 text-[12px] text-mute">
        {MOODS.map(m => (
          <li key={m.v} className="flex items-center gap-1.5">
            <span className="pixel size-3 rounded-[2px]" data-ink="" style={{ '--ink': MOOD_INK[m.v] } as React.CSSProperties} />{m.label}
          </li>
        ))}
        <li className="ml-auto">Tap a day to colour it</li>
      </ul>
    </Card>
  );
}
