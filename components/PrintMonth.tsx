'use client';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { usePlanner } from './PlannerProvider';
import { PrintIcon } from './Icons';
import { Button, NOTE_BG, cx } from './ui';
import { DOW, MONTHS, dateKey, dowIndex } from '@/lib/dates';
import { useMonthPhotos } from '@/lib/monthPhoto';

// paper is always light, whatever the app's appearance
const RULE = 'border-[#e4dfd6]';

/** A wall-calendar page for paper: the month's photo, a roomy grid, every note in pen. */
export function PrintMonth() {
  const q = useSearchParams();
  const { ready, notesOn, today } = usePlanner();
  const now = new Date();
  const y = Number(q.get('y')) || now.getFullYear();
  const m = Math.min(11, Math.max(0, (Number(q.get('m')) || now.getMonth() + 1) - 1));
  const photo = useMonthPhotos().get(m);
  const [loaded, setLoaded] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const printed = useRef(false);

  useEffect(() => { if (img.current?.complete) setLoaded(true); }, []);
  // print once the photo is in, so the page never comes out blank on top
  useEffect(() => {
    if (!ready || !loaded || printed.current || q.get('auto') === '0') return;
    printed.current = true;
    const t = setTimeout(() => window.print(), 300);
    return () => clearTimeout(t);
  }, [ready, loaded, q]);

  const lead = dowIndex(new Date(y, m, 1));
  const days = new Date(y, m + 1, 0).getDate();
  const weeks = Math.ceil((lead + days) / 7);

  return (
    <div className="mx-auto max-w-[1100px] px-5 pt-4 pb-10 print:max-w-none print:p-0">
      <div className="mb-3.5 flex items-center justify-between gap-3 text-sm text-mute print:hidden">
        <p className="m-0">Landscape fits best. Turn on “Background graphics” to print the photo.</p>
        <Button variant="primary" onClick={() => window.print()}><PrintIcon width={16} height={16} />Print</Button>
      </div>
      <article className="grid aspect-[297/210] grid-rows-[38%_auto_1fr] overflow-hidden rounded-[14px] bg-white text-[#23201c] shadow-card print:aspect-auto print:h-[calc(210mm-16mm)] print:w-full print:rounded-none print:shadow-none">
        <header className="relative overflow-hidden bg-[#d9d4cb] after:absolute after:inset-0 after:content-[''] after:[background:linear-gradient(to_bottom,#0000004d,#0000_55%)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={img} src={photo.src} srcSet={photo.srcSet} sizes="1600px" alt="" style={{ objectPosition: photo.pos }} onLoad={() => setLoaded(true)} onError={() => setLoaded(true)} className="absolute inset-0 size-full object-cover" />
          <div className="absolute top-[8%] left-[3%] z-[1] text-white [text-shadow:0_1px_12px_#0006]">
            <span className="text-sm font-semibold">{y}</span>
            <h1 className="m-0 text-[54px] leading-none font-extrabold tracking-[-.03em]">{MONTHS[m]}</h1>
          </div>
          {photo.by && <small className="absolute right-2.5 bottom-1.5 z-[1] text-[9px] text-[#fffc]">Photo: {photo.by} · Unsplash</small>}
        </header>
        <div className="grid grid-cols-7 px-2.5 pt-2 pb-1 text-[11px] font-bold tracking-[.08em] text-[#8a8278] uppercase">
          {DOW.map(d => <div key={d} className="pl-1.5">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 px-2.5 pb-2.5" style={{ gridTemplateRows: `repeat(${weeks}, 1fr)` }}>
          {Array.from({ length: weeks * 7 }, (_, i) => {
            const d = i - lead + 1;
            const cell = cx('min-h-0 overflow-hidden border-t border-l px-1.5 py-[5px] [&:nth-child(7n)]:border-r', RULE);
            if (d < 1 || d > days) return <div key={i} className={cx(cell, 'bg-[#f6f4f0]')} />;
            const k = dateKey(new Date(y, m, d));
            const list = ready ? notesOn(k) : [];
            return (
              <div key={i} className={cell}>
                <b className={cx('text-[13px] font-bold', k === today && 'rounded-full bg-[#1f5a63] px-1.5 text-white')}>{d}</b>
                <ul className="m-0 mt-[3px] grid list-none gap-0.5 p-0">
                  {list.slice(0, 4).map(n => (
                    <li key={n.id + k} className={cx('truncate rounded-[3px] px-1 py-px font-hand text-[13px] leading-[1.15] text-[#2a241d]', NOTE_BG[n.color], n.done && 'line-through opacity-60')}>
                      {n.time && <time className="mr-1 font-sans text-[9px] font-semibold text-[#5b5145]">{n.time}</time>}{n.text}
                    </li>
                  ))}
                  {list.length > 4 && <li className="px-1 py-px font-sans text-[10px] text-[#8a8278]">+{list.length - 4} more</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </article>
    </div>
  );
}
