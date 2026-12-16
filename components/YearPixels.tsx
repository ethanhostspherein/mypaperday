'use client';
import { Grid3x3 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Card, CardHeader, cx } from './ui';
import { ChevronLeft, ChevronRight } from './Icons';
import { usePlanner } from './PlannerProvider';
import { MOODS, setCheckin, useCheckins } from '@/lib/wellbeing';
import { MONTHS, pad } from '@/lib/dates';

/*
 * A year in pixels: every day a square on graph paper, coloured in with felt-tip by mood.
 * The colours come from the morning check-in; tap a past day to colour or change it.
 * Keyboard: the grid is one Tab stop; arrow keys move between days, Enter or Space colours one.
 */

export const MOOD_INK: Record<number, string> = { 1: '#5f6fa3', 2: '#8fb0d6', 3: '#f2cf62', 4: '#93cf7e', 5: '#3f9d63' };

const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function YearPixels() {
  const { today } = usePlanner();
  const checkins = useCheckins();
  const [year, setYear] = useState(() => Number(today.slice(0, 4)) || new Date().getFullYear());
  const [active, setActive] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const thisYear = Number(today.slice(0, 4));
  const coloured = useMemo(() => Object.entries(checkins).filter(([k, c]) => k.startsWith(String(year)) && c.mood).length, [checkins, year]);
  // the one day that takes Tab: the last one moved to, else today, else 1 January
  const focusKey = active?.startsWith(`${year}-`) ? active : today.startsWith(`${year}-`) ? today : `${year}-01-01`;

  const cycle = (k: string) => {
    if (k > today) return;
    const cur = checkins[k]?.mood ?? 0;
    const next = cur >= 5 ? undefined : ((cur + 1) as 1 | 2 | 3 | 4 | 5);
    setCheckin(k, { mood: next });
  };

  const onKey = (e: React.KeyboardEvent) => {
    const [y, m, d] = focusKey.split('-').map(Number);
    let to: Date;
    switch (e.key) {
      case 'ArrowRight': to = new Date(y, m - 1, d + 1); break;
      case 'ArrowLeft': to = new Date(y, m - 1, d - 1); break;
      // up and down move a month, keeping the day where the month has one
      case 'ArrowDown': to = new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate())); break;
      case 'ArrowUp': to = new Date(y, m - 2, Math.min(d, new Date(y, m - 1, 0).getDate())); break;
      case 'Home': to = new Date(y, m - 1, 1); break;
      case 'End': to = new Date(y, m, 0); break;
      default: return;
    }
    e.preventDefault();
    if (to.getFullYear() !== year) return;
    const k = keyOf(to);
    setActive(k);
    gridRef.current?.querySelector<HTMLElement>(`[data-day="${k}"]`)?.focus();
  };

  const navBtn = 'grid size-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-mute hover:bg-soft hover:text-ink pointer-coarse:size-11';

  return (
    <Card aria-labelledby="pixels-title">
      <CardHeader title="Year in pixels" id="pixels-title" icon={Grid3x3} meta={`${coloured} days`}>
        <div className="flex items-center">
          <button type="button" aria-label="Previous year" onClick={() => setYear(y => y - 1)} className={navBtn}><ChevronLeft /></button>
          <span className="text-sm font-semibold tabular-nums">{year}</span>
          <button type="button" aria-label="Next year" disabled={year >= thisYear} onClick={() => setYear(y => y + 1)} className={cx(navBtn, 'disabled:opacity-30')}><ChevronRight /></button>
        </div>
      </CardHeader>

      {/* graph paper: faint green squares with a darker line every fifth */}
      <div className="graph-paper rounded-md p-2 pl-1 ring-1 ring-[#c9d9c4]">
        <div ref={gridRef} onKeyDown={onKey} className="grid grid-cols-[34px_repeat(31,minmax(0,1fr))] gap-[2px]" role="grid" aria-label={`Moods in ${year}`}>
          {MONTHS.map((name, m) => {
            const days = new Date(year, m + 1, 0).getDate();
            return (
              <div role="row" key={name} className="contents">
                <span role="rowheader" aria-label={name} className="self-center pr-1 text-right font-hand text-sm leading-none text-[#4f6a55]">{name.slice(0, 3)}</span>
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
                      data-day={k}
                      tabIndex={k === focusKey ? 0 : -1}
                      // aria-disabled, not disabled: arrow keys still pass through days still to come
                      aria-disabled={future || undefined}
                      aria-label={label}
                      title={label}
                      onClick={() => { setActive(k); cycle(k); }}
                      className={cx(
                        'pixel aspect-square min-w-0 rounded-[2px] border-0 p-0',
                        future ? 'cursor-default' : 'cursor-pointer',
                        !mood && 'bg-transparent',
                        !mood && !future && 'hover:bg-[#00000010]',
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

      <ul className="m-0 mt-3 flex list-none flex-wrap items-center gap-x-3 gap-y-1 p-0 text-sm text-mute">
        {MOODS.map(m => (
          <li key={m.v} className="flex items-center gap-1.5">
            <span className="pixel size-3.5 rounded-[2px]" data-ink="" style={{ '--ink': MOOD_INK[m.v] } as React.CSSProperties} />{m.label}
          </li>
        ))}
        <li className="ml-auto">Tap a day to colour it</li>
      </ul>
    </Card>
  );
}
